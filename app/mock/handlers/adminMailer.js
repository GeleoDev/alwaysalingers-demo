/*
 * Mailing del panel y herramientas de Pruebas (UserControllers: mailer y tester).
 * Usa las mismas plantillas de correo del servidor; los envíos quedan en la bandeja simulada de la demo.
 */
import { table, findById, sendDemoMail } from '../db.js';
import { create } from '../orm.js';
import { requireUser, requirePerm, hasPermName, status, P } from './util.js';
import { TESTER_MAIL_TEMPLATES, isTesterTemplateId, buildTesterMail } from '../mailTemplates/testerMailSamples.js';
import { buildPurchaseConfirmationHtml, buildPurchaseConfirmationText } from '../mailTemplates/purchaseConfirmation.js';

const int = (v) => Number.parseInt(String(v ?? ''), 10);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const EMAIL_ICONS = ['academic-cap.svg', 'arrow-trending-up.svg', 'book-open.svg', 'building-storefront.svg', 'calendar-days.svg', 'chat-bubble-left-right.svg', 'check-circle.svg', 'credit-card.svg', 'cube.svg', 'document-text.svg', 'shield-check.svg', 'shopping-bag.svg', 'squares-2x2.svg', 'ticket.svg', 'users.svg', 'wallet.svg'];
// Base para los enlaces de los correos: las rutas de la demo van después de "#" (p. ej. .../#/my-courses).
const siteBase = () => `${window.location.href.split('#')[0].replace(/\/(index\.html)?$/, '')}/#`;
const htmlToText = (h) => String(h || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();

function namedPerm(name) {
  const u = requireUser();
  return hasPermName(u, name) ? null : status(403, { error: `Sin permiso: ${name}` });
}
/* resolveMailingRecipients: un destinatario puntual, o el segmento por tipo de compra, actividad y email. */
function inSegment(u, f) {
  const has = (t) => table(t).some((x) => x.userId === u.id);
  const paid = table('orders').filter((o) => o.userId === u.id && ['paid', 'completed'].includes(o.status));
  if (f.type === 'course' && !has('user_courses')) return false;
  if (f.type === 'event' && !has('user_events')) return false;
  if (f.type === 'item' && !paid.some((o) => table('order_items').some((i) => i.orderId === o.id && i.productId && (findById('products', i.productId) || {}).type === 'item'))) return false;
  if (f.activity === 'withPurchases' || f.activity === 'noPurchases') {
    const bought = has('user_courses') || has('user_events') || paid.length > 0;
    if (bought !== (f.activity === 'withPurchases')) return false;
  }
  const needle = String(f.email || '').trim().toLowerCase();
  return !needle || String(u.email || '').toLowerCase().includes(needle);
}
function recipients(filter) {
  const row = (u) => pick(u, ['id', 'email', 'nombre', 'apellido']);
  const uid = int(filter.recipientUserId);
  if (Number.isFinite(uid) && uid > 0) {
    const u = findById('users', uid);
    return u ? [row(u)] : [];
  }
  return table('users').filter((u) => inSegment(u, filter)).map(row);
}
function logMail(userId, filter, subject, html, to) {
  create('mail_logs', { user_id: userId, filter, subject, html, recipients: to, sent_count: to.length, error: null });
}

export default [
  ['POST', '/api/user/mailer/segment', ({ body }) => {
    const { filter, subject, html } = body;
    if (!subject || !html) return status(400, { error: 'subject y html son requeridos' });
    const denied = namedPerm('EnviarMails');
    if (denied) return denied;
    const safe = filter && typeof filter === 'object' ? filter : {};
    const users = recipients(safe);
    users.forEach((u) => sendDemoMail({ to: u.email, subject, text: htmlToText(html) }));
    logMail(requireUser().id, safe, subject, html, users.map((u) => u.email));
    return { message: 'Mails procesados', count: users.length, total: users.length, error: null };
  }],
  ['POST', '/api/user/mailer/segment-preview', ({ body }) => {
    const denied = namedPerm('VerDatosUsuariosMails');
    if (denied) return denied;
    const users = recipients(body.filter && typeof body.filter === 'object' ? body.filter : {});
    return { recipients: users, count: users.length };
  }],
  ['GET', '/api/user/mailer/logs', () => {
    const denied = namedPerm('VerMails');
    if (denied) return denied;
    return { logs: table('mail_logs').slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id).map((m) => { const o = { ...m }; delete o.html; return o; }) };
  }],
  ['GET', '/api/user/mailer/logs/:logId', ({ params }) => {
    const denied = namedPerm('VerMails');
    if (denied) return denied;
    const id = int(params.logId);
    if (!Number.isFinite(id) || id < 1) return status(400, { error: 'ID inválido' });
    const m = findById('mail_logs', id);
    return m ? { ...m } : status(404, { error: 'No encontrado' });
  }],
  ['GET', '/api/user/mailer/recipient-search', ({ query }) => {
    const denied = namedPerm('VerDatosUsuariosMails');
    if (denied) return denied;
    const q = String(query.q || '').trim().toLowerCase();
    if (q.length < 2) return { users: [] };
    const users = table('users').filter((u) => [u.email, u.nombre, u.apellido].some((v) => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => String(a.email).localeCompare(String(b.email))).slice(0, 30).map((u) => pick(u, ['id', 'email', 'nombre', 'apellido']));
    return { users };
  }],
  ['GET', '/api/user/mailer/email-icons', () => {
    const denied = namedPerm('EnviarMails');
    if (denied) return denied;
    return { icons: EMAIL_ICONS };
  }],
  ['POST', '/api/user/mailer/test', ({ body }) => {
    const { to, subject, html } = body;
    if (!to || !subject || !html) return status(400, { error: 'to, subject y html requeridos' });
    const denied = namedPerm('EnviarMails');
    if (denied) return denied;
    sendDemoMail({ to, subject, text: htmlToText(html) });
    logMail(requireUser().id, { test: true }, subject, html, [to]);
    return { ok: true, messageId: `<demo-${Date.now()}@demo.local>` };
  }],

  /* ---------- Pruebas (permiso Tester) ---------- */
  ['GET', '/api/user/tester/mailing/templates', () => {
    requirePerm(P.TESTER);
    return { templates: TESTER_MAIL_TEMPLATES };
  }],
  ['GET', '/api/user/tester/mailing/user', ({ query }) => {
    requirePerm(P.TESTER);
    const email = String(query.email || '').trim();
    if (!email || !email.includes('@')) return status(400, { error: 'Parámetro email inválido' });
    const u = table('users').find((x) => x.email === email);
    return u ? pick(u, ['id', 'nombre', 'apellido', 'email']) : status(404, { error: 'Usuario no encontrado' });
  }],
  ['POST', '/api/user/tester/mailing/send-sample', ({ body }) => {
    const me = requirePerm(P.TESTER);
    const userId = int(body.userId);
    if (!userId) return status(400, { error: 'userId inválido' });
    if (!isTesterTemplateId(body.templateId)) return status(400, { error: 'templateId no válido', allowed: TESTER_MAIL_TEMPLATES.map((t) => t.id) });
    const r = findById('users', userId);
    if (!r || !r.email) return status(404, { error: 'Usuario destino no encontrado' });
    const { subject, html, text } = buildTesterMail(body.templateId, pick(r, ['id', 'nombre', 'apellido', 'email']), siteBase());
    sendDemoMail({ to: r.email, subject, text });
    logMail(me.id, { testerSample: true, templateId: body.templateId, targetUserId: r.id }, subject, html, [r.email]);
    return { ok: true, messageId: `<demo-${Date.now()}@demo.local>`, to: r.email, templateId: body.templateId };
  }],
  ['GET', '/api/user/tester/grant/courses', () => {
    requirePerm(P.TESTER);
    return { courses: table('courses').slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))).map((c) => pick(c, ['id', 'nombre', 'estado', 'archivado'])) };
  }],
  ['POST', '/api/user/tester/grant/course', ({ body }) => {
    const me = requirePerm(P.TESTER);
    const userId = int(body.userId);
    const courseId = int(body.courseId);
    if (!userId) return status(400, { error: 'userId inválido' });
    if (!courseId) return status(400, { error: 'courseId inválido' });
    const t = findById('users', userId);
    if (!t || !t.email) return status(404, { error: 'Usuario no encontrado o sin email' });
    const c = findById('courses', courseId);
    if (!c) return status(404, { error: 'Curso no encontrado' });
    if (table('user_courses').some((uc) => uc.userId === userId && uc.courseId === courseId)) {
      return status(409, { error: 'El usuario ya tiene este curso', alreadyHad: true, userId, courseId, courseName: c.nombre });
    }
    create('user_courses', { userId, courseId, acquiredAt: new Date().toISOString() });
    const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const prod = table('products').filter((p) => p.type === 'course' && p.referenceId === courseId).sort((a, b) => a.id - b.id)[0];
    const unit = prod ? Number(prod.price) : 0;
    const payload = {
      firstName: t.nombre || 'Cliente', orderNumber, totalAmount: Number.isFinite(unit) && unit >= 0 ? unit : 0, currency: ((prod && prod.currency) || 'ARS').toUpperCase(),
      lines: [{ title: String(c.nombre || 'Curso'), quantity: 1, unitPrice: Number.isFinite(unit) && unit >= 0 ? unit : 0, productType: 'course' }],
      paymentId: `${Date.now()}${Math.floor(Math.random() * 1e9).toString().padStart(9, '0')}`.slice(0, 18), paymentMethodId: 'account_money', installments: 1,
      approvedAt: new Date().toISOString(), siteBaseUrl: siteBase(),
    };
    const subject = `Confirmación de compra — ${orderNumber}`;
    const html = buildPurchaseConfirmationHtml(payload);
    sendDemoMail({ to: t.email, subject, text: buildPurchaseConfirmationText(payload), link: '#/my-courses', linkLabel: 'Ir a mis cursos' });
    logMail(me.id, { testerGrantPurchaseMail: true, targetUserId: userId, courseId, orderNumber }, subject, html, [t.email]);
    return { ok: true, message: 'Curso asignado', userId, courseId, courseName: c.nombre, orderNumber, emailSent: true, to: t.email, messageId: `<demo-${Date.now()}@demo.local>` };
  }],
];

