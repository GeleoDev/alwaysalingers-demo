/* Utilidades comunes de los manejadores del servidor simulado. */
import { table, findById, getSessionUserId } from '../db.js';

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const NEXT = Symbol('next');
export const isNum = (v) => /^\d+$/.test(String(v));
export const fail = (status, message, code) => { throw new HttpError(status, message, code); };
export const status = (code, body) => ({ __status: code, body });

export function currentUser() {
  const id = getSessionUserId();
  if (!id) return null;
  const u = findById('users', id);
  return u && u.activo !== 0 && u.activo !== false ? u : null;
}
export function requireUser() {
  const u = currentUser();
  if (!u) fail(401, 'Token requerido');
  return u;
}

export function rolesOf(user) {
  const ur = table('users_roles').filter((r) => Number(r.userId) === Number(user.id)).map((r) => findById('roles', r.roleId)).filter(Boolean);
  if (ur.length) return ur;
  const fallback = findById('roles', user.rolId);
  return fallback ? [fallback] : [];
}
export function permissionsOf(user) {
  const map = new Map();
  rolesOf(user).forEach((role) => {
    table('roles_permisos').filter((rp) => Number(rp.rolId ?? rp.roleId ?? rp.role_id) === Number(role.id)).forEach((rp) => {
      const p = findById('permissions', rp.permisoId ?? rp.permissionId ?? rp.permission_id);
      if (p && !map.has(p.id)) map.set(p.id, p);
    });
  });
  return [...map.values()];
}
export function hasPerm(user, id) {
  return permissionsOf(user).some((p) => Number(p.id) === Number(id));
}
export function isAdmin(user) {
  return rolesOf(user).some((r) => r.nombre === 'Admin');
}
export function requireAdmin() {
  const u = requireUser();
  if (!isAdmin(u) && !rolesOf(u).some((r) => r.nombre === 'Doctora')) fail(403, 'Acceso denegado');
  return u;
}

export function sessionPayload(user) {
  const roles = rolesOf(user);
  let primary = null;
  roles.forEach((r) => { if (!primary || r.id === user.rolId) primary = r; });
  const perms = permissionsOf(user);
  return {
    id: user.id,
    email: user.email,
    rolId: primary ? primary.id : user.rolId,
    nombre: user.nombre,
    apellido: user.apellido,
    rol: primary ? primary.nombre : 'UsuarioBasico',
    permisos: perms.map((p) => p.nombre),
    permisosIds: perms.map((p) => p.id),
    roles: roles.map((r) => ({ id: r.id, nombre: r.nombre })),
  };
}

export const num = (v) => (v == null || v === '' ? 0 : Number(v));
export const bool = (v) => v === true || v === 1 || v === '1' || v === 'true';
export const csrf = () => 'demo-csrf-token';
export function paginate(list, query, defLimit = 20) {
  const page = Math.max(1, Number(query.get('page')) || 1);
  const limit = Math.max(1, Number(query.get('limit')) || defLimit);
  const total = list.length;
  return { rows: list.slice((page - 1) * limit, page * limit), page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
export async function fileToDataUrl(file) {
  if (!file) return null;
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => resolve(null);
    r.readAsDataURL(file);
  });
}
/* Guarda una imagen subida en la demo: data URL (persistente) si es chica; si no, URL temporal. */
export async function storeUpload(file) {
  if (!file) return null;
  if (file.size <= 900 * 1024) return fileToDataUrl(file);
  return URL.createObjectURL(file);
}

/* Igual que requirePermission/requireAnyPermission del server: el rol Admin pasa siempre. */
export function requirePerm(...ids) {
  const u = requireUser();
  const wanted = ids.flat();
  if (isAdmin(u) || wanted.some((id) => hasPerm(u, id))) return u;
  fail(403, 'Acceso denegado', 'INSUFFICIENT_PERMISSIONS');
  return u;
}
export function hasPermName(user, ...names) {
  if (isAdmin(user)) return true;
  const set = new Set(permissionsOf(user).map((p) => p.nombre));
  return names.flat().some((n) => set.has(n));
}
/* sanitizeInput de utils/security.js */
export const sanitize = (s) => (typeof s === 'string' ? s.replace(/[<>"'%;()&+]/g, '') : s);
/* Quita las claves undefined (Sequelize las ignora en update). */
export const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
/* Archivos subidos en un FormData (todas las claves o una en particular). */
export const filesOf = (body, field) => {
  const f = (body && body.__files) || {};
  return field ? (f[field] || []) : Object.values(f).flat();
};
export async function uploadedFile(file, folder = 'uploads') {
  if (!file) return null;
  const publicUrl = await storeUpload(file);
  return { publicUrl, originalName: file.name, mimetype: file.type, size: file.size, filename: `${folder}-${Date.now()}-${file.name}` };
}
export const P = {
  VER_BOTON_PANEL: 526318, VER_PANEL_DASHBOARD: 986321, VER_PANEL_CURSOS: 723458, VER_CURSOS: 458965, VER_CONTENIDO_CURSOS: 877885,
  EDITAR_CONTENIDO_CURSOS: 125414, EDITAR_EXAMENES_CURSOS: 254784, ACTIVAR_CURSOS: 784512, ARCHIVAR_CURSO: 142598, VER_USUARIOS: 325147,
  EDITAR_USUARIO: 698741, ELIMINAR_USUARIO: 147852, VER_ESTADISTICAS: 963258, VER_TRANSACCIONES: 741369, VER_PEDIDOS: 852741,
  GESTIONAR_PEDIDOS: 963900, ACTUALIZAR_ESTADO_PEDIDO: 321456, VER_DETALLES_PEDIDO: 258741, GESTIONAR_NEWSLETTER: 852147,
  CREAR_NEWSLETTER: 369258, EDITAR_NEWSLETTER: 357924, ARCHIVAR_NEWSLETTER: 147963, PUBLICAR_NEWSLETTER: 741852, VER_NEWSLETTER_ADMIN: 963147,
  VER_TODOS_NEWSLETTER_ADMIN: 852369, VER_NEWSLETTERS_ARCHIVADOS: 345678, ESTADISTICAS_NEWSLETTER: 135792, GESTIONAR_EVENTOS: 369741,
  VER_EVENTOS: 147258, VER_EVENTOS_ARCHIVADOS: 852963, CREAR_EVENTOS: 741147, EDITAR_EVENTOS: 963852, ACTIVAR_EVENTOS: 258369,
  ARCHIVAR_EVENTOS: 147741, ELIMINAR_EVENTOS: 852258, GESTIONAR_TIENDA: 369147, VER_PRODUCTOS: 159753, CREAR_PRODUCTOS: 357159,
  EDITAR_PRODUCTOS: 753951, ELIMINAR_PRODUCTOS: 951357, ACTIVAR_PRODUCTOS: 159357, VER_BUNDLES: 456789, CREAR_BUNDLES: 789123,
  EDITAR_BUNDLES: 321654, ELIMINAR_BUNDLES: 654987, GESTIONAR_BUNDLES: 987321, PANEL_ADMIN: 741258, PANEL_USERS: 963741, PANEL_PRODUCTOS: 258852,
  PANEL_CURSOS: 147369, PANEL_EVENTOS: 852700, PANEL_ASESORIAS: 369852, PANEL_MAILING: 741963, PANEL_VENTAS: 258147, PANEL_ITEMS: 456258,
  PANEL_NEWSLETTER: 789147, PANEL_LOGISTICA: 579246, CREAR_ITEMS: 369963, VER_TODOS_ITEMS: 456123, VER_ITEMS: 789456, EDITAR_ITEMS: 123789,
  ACTIVAR_ITEMS: 654321, ARCHIVAR_ITEMS: 468357, VER_ITEMS_ARCHIVADOS: 987654, CREAR_CATEGORIA: 258963, EDITAR_CATEGORIA: 468246,
  ARCHIVAR_CATEGORIA: 357135, VER_PROFESORES: 582147, CREAR_PROFESORES: 693258, EDITAR_PROFESORES: 714369, ELIMINAR_PROFESORES: 825147,
  VER_ASESORIAS: 936741, CREAR_ASESORIAS: 147970, EDITAR_ASESORIAS: 258750, ELIMINAR_ASESORIAS: 369901, VER_ESTADISTICAS_ASESORIAS: 123654,
  EDITOR_PRINCIPAL: 111222, TESTER: 864200, PANEL_REPORTES: 951852, VER_REPORTES: 159486,
};
