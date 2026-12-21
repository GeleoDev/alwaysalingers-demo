/* /api/auth/* y registro de usuarios */
import { table, insert, setSessionUserId, DEMO_PASSWORD, sendDemoMail } from '../db.js';
import { create, update, nowIso } from '../orm.js';
import { fail, status, currentUser, requireUser, sessionPayload, csrf } from './util.js';

const passwordOk = (user, password) => password === (user.__pwd || DEMO_PASSWORD);

export default [
  ['POST', '/api/auth/login', ({ body }) => {
    const { email, password } = body;
    if (!email || !password) return status(400, { error: 'Email y contraseña requeridos' });
    const user = table('users').find((u) => String(u.email).toLowerCase() === String(email).trim().toLowerCase());
    if (!user || user.activo === 0 || user.activo === false || !passwordOk(user, password)) {
      return status(401, { error: 'Usuario o contraseña incorrectos' });
    }
    setSessionUserId(user.id);
    return { user: sessionPayload(user), csrfToken: csrf() };
  }],
  ['GET', '/api/auth/verify', () => {
    const user = currentUser();
    if (!user) return status(401, { error: 'Token requerido', csrfToken: null });
    return { user: sessionPayload(user), csrfToken: csrf() };
  }],
  ['POST', '/api/auth/refresh', () => {
    const user = currentUser();
    if (!user) return status(401, { error: 'Token requerido' });
    return { user: sessionPayload(user), csrfToken: csrf() };
  }],
  ['POST', '/api/auth/logout', () => {
    setSessionUserId(null);
    return { ok: true };
  }],
  ['POST', '/api/auth/forgot-password', ({ body }) => {
    if (!body.email) return status(400, { error: 'Email requerido' });
    const user = table('users').find((u) => String(u.email).toLowerCase() === String(body.email).trim().toLowerCase());
    if (user) {
      const token = `demo-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      create('password_resets', { user_id: user.id, token, used: false, expires_at: new Date(Date.now() + 3600e3).toISOString() });
      sendDemoMail({
        to: user.email,
        subject: 'Recuperá tu contraseña - Always Aligners',
        text: `Hola ${user.nombre}, recibimos un pedido para restablecer tu contraseña. El enlace vence en 1 hora.`,
        link: `#/reset-password?token=${token}`,
        linkLabel: 'Restablecer contraseña',
      });
    }
    return { message: 'Si el email existe, recibirás un correo con instrucciones para recuperar tu contraseña.' };
  }],
  ['GET', '/api/auth/verify-reset-token', ({ query }) => {
    const token = query.get('token');
    if (!token) return status(400, { error: 'Token requerido' });
    const rec = table('password_resets').find((r) => r.token === token);
    if (!rec) return status(404, { valid: false, error: 'Token no encontrado o inválido' });
    if (rec.used) return status(400, { valid: false, error: 'Este token ya fue utilizado' });
    if (new Date(rec.expires_at) < new Date()) return status(400, { valid: false, error: 'Este token ha expirado' });
    const u = table('users').find((x) => x.id === rec.user_id);
    return { valid: true, user: { id: u.id, email: u.email, nombre: u.nombre, apellido: u.apellido } };
  }],
  ['POST', '/api/auth/reset-password', ({ body }) => {
    const { token, newPassword, confirmPassword } = body;
    if (!token || !newPassword || !confirmPassword) return status(400, { error: 'Token, nueva contraseña y confirmación son requeridos' });
    if (newPassword !== confirmPassword) return status(400, { error: 'Las contraseñas no coinciden' });
    if (String(newPassword).length < 8) return status(400, { error: 'La contraseña debe tener al menos 8 caracteres' });
    const rec = table('password_resets').find((r) => r.token === token);
    if (!rec) return status(404, { error: 'Token no encontrado o inválido' });
    if (rec.used) return status(400, { error: 'Este token ya fue utilizado' });
    if (new Date(rec.expires_at) < new Date()) return status(400, { error: 'Este token ha expirado. Por favor, solicita uno nuevo.' });
    update('users', rec.user_id, { __pwd: newPassword });
    update('password_resets', rec.id, { used: true });
    return { message: 'Contraseña actualizada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.' };
  }],
  ['POST', '/api/auth/change-password', ({ body }) => {
    const user = requireUser();
    const current = body.currentPassword ?? body.oldPassword ?? body.passwordActual;
    const next = body.newPassword ?? body.passwordNueva;
    const confirm = body.confirmPassword ?? body.confirmNewPassword ?? next;
    if (!current || !next) return status(400, { error: 'Completá la contraseña actual y la nueva.' });
    if (next !== confirm) return status(400, { error: 'Las contraseñas nuevas no coinciden' });
    if (!passwordOk(user, current)) return status(401, { error: 'La contraseña actual no es correcta' });
    update('users', user.id, { __pwd: next });
    return { message: 'Contraseña actualizada correctamente' };
  }],
  ['POST', '/api/user', ({ body }) => {
    const { nombre, apellido, email, password, aceptoTerminos, suscritoNewsletter } = body;
    if (!nombre || !apellido || !email || !password || !aceptoTerminos) return status(400, { error: 'Faltan campos obligatorios' });
    const errs = [];
    if (String(password).length < 8) errs.push('La contraseña debe tener al menos 8 caracteres.');
    if (!/[A-Z]/.test(password)) errs.push('Debe incluir al menos una mayúscula.');
    if (!/[a-z]/.test(password)) errs.push('Debe incluir al menos una minúscula.');
    if (!/\d/.test(password)) errs.push('Debe incluir al menos un número.');
    if (errs.length) return status(400, { error: errs.join(' ') });
    if (table('users').some((u) => String(u.email).toLowerCase() === String(email).toLowerCase())) {
      return status(400, { error: 'El email ya está registrado' });
    }
    const u = create('users', {
      nombre, apellido, email, __pwd: password, rolId: 1, aceptoTerminos: true, suscritoNewsletter: Boolean(suscritoNewsletter),
      fechaRegistro: nowIso(), activo: true, avatar: null,
    });
    create('users_roles', { userId: u.id, roleId: 1, assignedAt: nowIso() });
    insert('legal_aceptaciones', { user_id: u.id, version: '2026-12', ip: '127.0.0.1', aceptado_at: nowIso() });
    return status(201, { message: 'Usuario creado correctamente', userId: u.id });
  }],
];
