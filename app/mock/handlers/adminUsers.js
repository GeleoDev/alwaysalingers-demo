/*
 * Usuarios, roles y permisos; pedidos del panel; dashboard; reportes; actividad de un usuario.
 * (UserControllers, RoleControllers, PermissionControllers, OrderControllers, DashboardController,
 *  ReportsController, AdminUserActivityController). Los correos van a la bandeja simulada.
 */
import { table, findById, sendDemoMail } from '../db.js';
import { toJSON, create, update, destroy } from '../orm.js';
import { requireUser, requirePerm, hasPermName, status, sanitize, P, NEXT } from './util.js';
import { statusLabel, statusColor } from './learning.js';
import { onlineStats } from './misc.js';

const int = (v) => Number.parseInt(v, 10);
const pick = (o, keys) => (o ? Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]])) : null);
const byCreatedDesc = (a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id;
const PHYSICAL = ['item', 'items', 'physical'];
const isPhysical = (t) => PHYSICAL.includes(String(t || '').toLowerCase());

/* ---------- usuarios ---------- */
const canManageUsers = (u) => hasPermName(u, 'VerUsuarios', 'EditarUsuario', 'EliminarUsuario', 'PanelUsers', 'PanelAdmin');
const canEditUsers = (u) => hasPermName(u, 'EditarUsuario', 'PanelUsers', 'PanelAdmin');
const canDeleteUsers = (u) => hasPermName(u, 'EliminarUsuario', 'PanelAdmin');
function userOut(u) {
  const o = { ...u, role: pick(u.rolId ? findById('roles', u.rolId) : null, ['id', 'nombre', 'descripcion']) };
  delete o.password;
  return o;
}

/* ---------- roles ---------- */
const rolePerms = (roleId) => table('roles_permisos').filter((rp) => rp.roleId === roleId)
  .map((rp) => findById('permissions', rp.permissionId)).filter(Boolean)
  .sort((a, b) => a.id - b.id).map((p) => pick(p, ['id', 'nombre', 'descripcion']));
function normalizePerms(permisos) {
  if (!Array.isArray(permisos)) return [];
  const ids = [];
  permisos.forEach((p) => {
    if (typeof p === 'number' || (typeof p === 'string' && /^\d+$/.test(p))) ids.push(int(p));
    else if (typeof p === 'string') { const f = table('permissions').find((x) => x.nombre === p); if (f) ids.push(f.id); }
  });
  return [...new Set(ids)];
}
function setRolePerms(roleId, ids) {
  destroy('roles_permisos', { roleId });
  const now = new Date().toISOString();
  ids.filter((id) => findById('permissions', id)).forEach((permissionId) => create('roles_permisos', { roleId, permissionId, assignedAt: now }));
}
const readUsersPerm = () => requirePerm(P.VER_USUARIOS, P.PANEL_USERS, P.PANEL_ADMIN);

/* ---------- pedidos ---------- */
function enrichItem(item) {
  const p = item.productId ? findById('products', item.productId) : null;
  if (!p) return { ...item, productType: 'unknown', productName: 'Producto no encontrado', productDetails: null, productImage: null };
  const product = pick(toJSON('products', p), ['id', 'name', 'description', 'type', 'referenceId', 'sku']);
  const type = p.type || 'unknown';
  let name = p.name || 'Producto sin nombre';
  let details = null;
  let image = null;
  if (type === 'course' && p.referenceId) {
    const c = findById('courses', p.referenceId);
    if (c) { details = pick(c, ['id', 'nombre', 'imagen', 'descripcionBreve']); name = c.nombre; image = c.imagen; }
  } else if (type === 'event' && p.referenceId) {
    const e = findById('events', p.referenceId);
    if (e) { details = pick(e, ['id', 'nombre', 'imagen', 'descripcionBreve']); name = e.nombre; image = e.imagen; }
  } else if (isPhysical(type) && p.referenceId) {
    const it = findById('items', p.referenceId);
    if (it) {
      const images = table('item_images').filter((i) => i.item_id === it.id).sort((a, b) => (a.position || 0) - (b.position || 0)).map((i) => pick(i, ['id', 'image_url', 'position']));
      details = { ...it, images };
      if (images.length) image = images[0].image_url;
    }
  }
  return { ...item, product, productType: type, productName: name, productDetails: details, productImage: image, fulfillmentStatus: item.fulfillmentStatus || (isPhysical(type) ? 'Tomando Pedido' : null), trackingNumber: item.trackingNumber || null };
}
function periodStart(period, series = false) {
  const d = new Date();
  if (period === 'day') { if (series) d.setHours(d.getHours() - 24); else d.setDate(d.getDate() - 1); } else if (period === 'week') d.setDate(d.getDate() - 7);
  else if (period === 'year') d.setFullYear(d.getFullYear() - 1);
  else if (series) d.setDate(d.getDate() - 30);
  else d.setMonth(d.getMonth() - 1);
  return d;
}
function topSelling(period, limit, typeFilter) {
  const start = periodStart(period).toISOString();
  const agg = new Map();
  table('order_items').forEach((oi) => {
    const o = findById('orders', oi.orderId);
    const p = findById('products', oi.productId);
    if (!o || !p || o.status !== 'paid' || String(o.created_at) < start || !typeFilter(p.type)) return;
    const a = agg.get(p.id) || { productId: p.id, totalQty: 0, totalRevenue: 0, name: p.name };
    a.totalQty += Number(oi.quantity) || 0;
    a.totalRevenue += parseFloat(oi.totalPrice) || 0;
    agg.set(p.id, a);
  });
  return [...agg.values()].sort((a, b) => b.totalQty - a.totalQty || a.productId - b.productId).slice(0, int(limit) || 10)
    .map((a) => ({ ...a, totalRevenue: Math.round(a.totalRevenue * 100) / 100 }));
}
const fulfillmentPerm = () => requirePerm(P.GESTIONAR_PEDIDOS, P.ACTUALIZAR_ESTADO_PEDIDO);
const ALLOWED_FULFILLMENT = ['Tomando Pedido', 'Despachado', 'En Camino', 'Entregado'];
const NOTIFY = ['Despachado', 'En Camino', 'Entregado'];
const recentSends = new Map();
/* Aviso de envío al comprador, simulado en la bandeja de la demo. */
function fulfillmentMail(orderId, st, tracking, previous) {
  const r = { configured: true, buyerSent: false, staffSent: false, staffRecipients: [], skipped: false, errors: [] };
  const key = `${orderId}:${st}`;
  if (!NOTIFY.includes(st) || previous === st || (recentSends.get(key) && Date.now() - recentSends.get(key) < 90000)) { r.skipped = true; return r; }
  recentSends.set(key, Date.now());
  const o = findById('orders', orderId);
  const u = o && findById('users', o.userId);
  if (!u || !String(u.email || '').includes('@')) { r.errors.push('Comprador sin email válido'); return r; }
  const lines = table('order_items').filter((i) => i.orderId === orderId).map((i) => ({ i, p: findById('products', i.productId) })).filter(({ p }) => p && isPhysical(p.type))
    .map(({ i, p }) => { const it = p.referenceId && findById('items', p.referenceId); const v = i.itemVariantId && findById('item_variantes', i.itemVariantId); return `• ${(it && it.NombreItem) || p.name}${v ? ` (${v.nombre_variante})` : ''} x${i.quantity || 1}`; });
  sendDemoMail({ to: u.email, subject: `Tu pedido ${o.orderNumber} — ${st}`, text: `Hola ${u.nombre || 'Cliente'}, el estado de tu pedido ${o.orderNumber} ahora es: ${st}.${tracking ? `\nNúmero de seguimiento: ${tracking}` : ''}\n\n${lines.join('\n')}`, link: '#/my-purchases', linkLabel: 'Ver mis compras' });
  r.buyerSent = true;
  return r;
}

export default [
  /* ===== usuarios ===== */
  ['GET', '/api/user', () => {
    const u = requireUser();
    if (!canManageUsers(u)) return status(403, { error: 'No tienes permisos para ver usuarios' });
    return { users: table('users').slice().sort(byCreatedDesc).map((x) => ({ ...userOut(x), status: x.activo ? 'active' : 'inactive' })) };
  }],
  ['GET', '/api/user/list', () => {
    requirePerm(P.VER_USUARIOS, P.PANEL_ADMIN, P.VER_PANEL_DASHBOARD);
    const users = table('users').slice().sort(byCreatedDesc).map((x) => {
      const orders = table('orders').filter((o) => o.userId === x.id && ['paid', 'completed'].includes(o.status)).sort((a, b) => a.id - b.id).map((o) => pick(o, ['id', 'status', 'totalAmount', 'created_at']));
      return { ...pick(x, ['id', 'nombre', 'apellido', 'email', 'activo', 'created_at']), orders, compras: orders.map((o) => ({ id: o.id, total: o.totalAmount, fecha: o.created_at, estado: o.status })), hasPurchases: orders.length > 0, totalOrders: orders.length };
    });
    return { users };
  }],
  ['PATCH', '/api/user/bulk-status', ({ body }) => {
    const u = requireUser();
    if (!canEditUsers(u)) return status(403, { error: 'No tienes permisos para cambiar el estado de usuarios' });
    const { userIds, status: st } = body;
    if (!Array.isArray(userIds) || !userIds.length) return status(400, { error: 'userIds debe ser un array no vacío' });
    if (!['active', 'inactive'].includes(st)) return status(400, { error: 'Estado debe ser "active" o "inactive"' });
    let n = 0;
    // MySQL cuenta las filas encontradas, aunque el valor no cambie
    userIds.forEach((id) => { const x = findById('users', int(id)); if (x) { update('users', x, { activo: st === 'active' }); n += 1; } });
    return { message: `${n} usuarios marcados como ${st}`, successCount: n, status: st };
  }],
  ['GET', '/api/user/:id', ({ params }) => {
    if (!/^\d+$/.test(params.id)) return NEXT;
    const u = requireUser();
    if (String(u.id) !== params.id && !canManageUsers(u)) return status(403, { error: 'No tienes permisos para ver este usuario' });
    const x = findById('users', int(params.id));
    if (!x) return status(404, { error: 'Usuario no encontrado' });
    return userOut(x);
  }],
  ['PUT', '/api/user/:id', ({ params, body }) => {
    const u = requireUser();
    const editor = canEditUsers(u);
    if (String(u.id) !== String(params.id) && !editor) return status(403, { error: 'No tienes permisos para editar este usuario' });
    const x = findById('users', int(params.id));
    if (!x) return status(404, { error: 'Usuario no encontrado' });
    const d = {};
    if (body.nombre) d.nombre = sanitize(body.nombre);
    if (body.apellido) d.apellido = sanitize(body.apellido);
    if (body.avatar !== undefined) d.avatar = body.avatar;
    if (editor && body.email) d.email = sanitize(body.email);
    update('users', x, d);
    return { message: 'Usuario actualizado correctamente' };
  }],
  ['DELETE', '/api/user/:id', ({ params }) => {
    const u = requireUser();
    if (!canDeleteUsers(u)) return status(403, { error: 'No tienes permisos para eliminar usuarios' });
    const id = int(params.id);
    if (!findById('users', id)) return status(404, { error: 'Usuario no encontrado' });
    destroy('users_roles', { userId: id });
    destroy('users', { id });
    return { message: 'Usuario eliminado correctamente' };
  }],
  ['PATCH', '/api/user/:id/role', ({ params, body }) => {
    const u = requireUser();
    if (!canEditUsers(u)) return status(403, { error: 'No tienes permisos para cambiar roles' });
    const id = int(params.id);
    const x = findById('users', id);
    if (!x) return status(404, { error: 'Usuario no encontrado' });
    const { rolId, roles } = body;
    if (Array.isArray(roles)) {
      destroy('users_roles', { userId: id });
      const ids = roles.map((r) => (typeof r === 'number' ? r : int(r))).filter((n) => !Number.isNaN(n));
      const now = new Date().toISOString();
      ids.forEach((roleId) => { if (!table('users_roles').some((r) => r.userId === id && r.roleId === roleId)) create('users_roles', { userId: id, roleId, assignedAt: now }); });
      if (roles.length) update('users', x, { rolId: ids[0] });
      return { message: 'Roles del usuario actualizados correctamente' };
    }
    if (rolId !== undefined) {
      const roleId = int(rolId);
      if (!findById('roles', roleId)) return status(500, { error: 'Error al actualizar rol del usuario' });
      update('users', x, { rolId: roleId });
      destroy('users_roles', { userId: id });
      create('users_roles', { userId: id, roleId, assignedAt: new Date().toISOString() });
      return { message: 'Rol del usuario actualizado correctamente' };
    }
    return status(400, { error: 'rolId o roles es requerido' });
  }],
  ['PATCH', '/api/user/:id/status', ({ params, body }) => {
    const u = requireUser();
    if (!canEditUsers(u)) return status(403, { error: 'No tienes permisos para cambiar el estado de usuarios' });
    let st = body.status;
    if (!st && typeof body.activo === 'boolean') st = body.activo ? 'active' : 'inactive';
    if (!['active', 'inactive'].includes(st)) return status(400, { error: 'Estado debe ser "active" o "inactive"' });
    const x = findById('users', int(params.id));
    if (!x) return status(404, { error: 'Usuario no encontrado' });
    update('users', x, { activo: st === 'active' });
    return { message: `Usuario marcado como ${st}`, userId: params.id, status: st, activo: st === 'active' };
  }],

  /* ===== roles y permisos ===== */
  ['GET', '/api/roles', () => {
    readUsersPerm();
    const roles = table('roles').slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
    return { roles: roles.map((r) => { const permissions = rolePerms(r.id); return { ...r, permissions, usuariosCount: table('users_roles').filter((ur) => ur.roleId === r.id).length, permisos: permissions }; }) };
  }],
  ['GET', '/api/roles/:id/users-count', ({ params }) => {
    readUsersPerm();
    const id = int(params.id);
    return { roleId: id, usersCount: table('users_roles').filter((ur) => ur.roleId === id).length };
  }],
  ['GET', '/api/roles/:id', ({ params }) => {
    readUsersPerm();
    const r = findById('roles', int(params.id));
    if (!r) return status(404, { error: 'Rol no encontrado' });
    return { ...r, permissions: rolePerms(r.id) };
  }],
  ['POST', '/api/roles', ({ body }) => {
    requirePerm(P.PANEL_ADMIN);
    if (!body.nombre || !body.descripcion) return status(400, { error: 'Nombre y descripción son requeridos' });
    if (table('roles').some((r) => r.nombre === body.nombre)) return status(400, { error: 'Ya existe un rol con ese nombre' });
    const r = create('roles', { nombre: body.nombre, descripcion: body.descripcion });
    const ids = normalizePerms(body.permisos || []);
    if (ids.length) setRolePerms(r.id, ids);
    return status(201, { message: 'Rol creado exitosamente', roleId: r.id });
  }],
  ['PUT', '/api/roles/:id/permissions', ({ params, body }) => {
    requirePerm(P.PANEL_ADMIN);
    if (!Array.isArray(body.permisos)) return status(400, { error: 'permisos debe ser un array' });
    const r = findById('roles', int(params.id));
    if (!r) return status(404, { error: 'Rol no encontrado' });
    setRolePerms(r.id, normalizePerms(body.permisos));
    return { message: 'Permisos actualizados exitosamente' };
  }],
  ['PUT', '/api/roles/:id', ({ params, body }) => {
    requirePerm(P.PANEL_ADMIN);
    if (!body.nombre || !body.descripcion) return status(400, { error: 'Nombre y descripción son requeridos' });
    const r = findById('roles', int(params.id));
    if (!r) return status(404, { error: 'Rol no encontrado' });
    if (table('roles').some((x) => x.nombre === body.nombre && x.id !== r.id)) return status(400, { error: 'Ya existe un rol con ese nombre' });
    update('roles', r, { nombre: body.nombre, descripcion: body.descripcion });
    if (body.permisos !== undefined) setRolePerms(r.id, normalizePerms(body.permisos));
    return { message: 'Rol actualizado exitosamente' };
  }],
  ['DELETE', '/api/roles/:id', ({ params }) => {
    requirePerm(P.PANEL_ADMIN);
    const id = int(params.id);
    if (!findById('roles', id)) return status(404, { error: 'Rol no encontrado' });
    const withRole = table('users_roles').filter((ur) => ur.roleId === id);
    if (withRole.length) {
      const basic = table('roles').find((r) => r.nombre === 'UsuarioBasico');
      if (!basic) return status(500, { error: 'No se puede eliminar el rol porque no existe el rol UsuarioBasico para reasignar usuarios', usersCount: withRole.length });
      const now = new Date().toISOString();
      withRole.forEach((ur) => {
        destroy('users_roles', { id: ur.id });
        if (!table('users_roles').some((x) => x.userId === ur.userId && x.roleId === basic.id)) create('users_roles', { userId: ur.userId, roleId: basic.id, assignedAt: now });
      });
    }
    destroy('roles_permisos', { roleId: id });
    destroy('roles', { id });
    return { message: withRole.length ? `Rol eliminado exitosamente. ${withRole.length} usuario(s) reasignado(s) al rol UsuarioBasico.` : 'Rol eliminado exitosamente', usersReassigned: withRole.length };
  }],
  ['GET', '/api/permissions', () => {
    readUsersPerm();
    return table('permissions').slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))).map((p) => ({ ...p }));
  }],
  ['GET', '/api/permissions/name/:name', ({ params }) => {
    readUsersPerm();
    const p = table('permissions').find((x) => x.nombre === params.name);
    return p ? { ...p } : status(404, { error: 'Permiso no encontrado' });
  }],
  ['GET', '/api/permissions/:id', ({ params }) => {
    readUsersPerm();
    const p = findById('permissions', int(params.id));
    return p ? { ...p } : status(404, { error: 'Permiso no encontrado' });
  }],
  ['POST', '/api/permissions', ({ body }) => {
    requirePerm(P.PANEL_ADMIN);
    if (!body.nombre || !body.descripcion) return status(400, { error: 'Nombre y descripción son requeridos' });
    if (table('permissions').some((p) => p.nombre === body.nombre)) return status(400, { error: 'Ya existe un permiso con ese nombre' });
    const p = create('permissions', { nombre: body.nombre, descripcion: body.descripcion });
    return status(201, { message: 'Permiso creado exitosamente', permissionId: p.id });
  }],
  ['PUT', '/api/permissions/:id', ({ params, body }) => {
    requirePerm(P.PANEL_ADMIN);
    if (!body.nombre || !body.descripcion) return status(400, { error: 'Nombre y descripción son requeridos' });
    const p = findById('permissions', int(params.id));
    if (!p) return status(404, { error: 'Permiso no encontrado' });
    if (table('permissions').some((x) => x.nombre === body.nombre && x.id !== p.id)) return status(400, { error: 'Ya existe un permiso con ese nombre' });
    update('permissions', p, { nombre: body.nombre, descripcion: body.descripcion });
    return { message: 'Permiso actualizado exitosamente' };
  }],
  ['DELETE', '/api/permissions/:id', ({ params }) => {
    requirePerm(P.PANEL_ADMIN);
    const id = int(params.id);
    if (!findById('permissions', id)) return status(404, { error: 'Permiso no encontrado' });
    const using = table('roles').filter((r) => table('roles_permisos').some((rp) => rp.roleId === r.id && rp.permissionId === id));
    if (using.length) return status(400, { error: 'No se puede eliminar el permiso porque está siendo usado por roles', rolesCount: using.length, roles: using.map((r) => r.nombre) });
    destroy('permissions', { id });
    return { message: 'Permiso eliminado exitosamente' };
  }],

  /* ===== pedidos (panel) ===== */
  ['GET', '/api/orders/admin/list', () => {
    requirePerm(P.VER_PEDIDOS, P.GESTIONAR_PEDIDOS, P.PANEL_VENTAS, P.VER_TRANSACCIONES);
    const orders = table('orders').slice().sort(byCreatedDesc).map((o) => {
      const items = table('order_items').filter((i) => i.orderId === o.id).sort((a, b) => a.id - b.id).map(enrichItem);
      return {
        ...toJSON('orders', o), items, user: pick(findById('users', o.userId), ['id', 'nombre', 'apellido', 'email']), itemCount: items.length,
        physicalItemsCount: items.filter((i) => isPhysical(i.productType)).length,
        hasPendingPhysicalItems: items.some((i) => isPhysical(i.productType) && i.fulfillmentStatus && !['Entregado', 'entregado', 'Delivered', 'delivered'].includes(i.fulfillmentStatus)),
        statusLabel: statusLabel(o.status), statusColor: statusColor(o.status), primaryShipment: null,
      };
    });
    return { orders };
  }],
  ['PUT', '/api/orders/:id/fulfillment', ({ params, body }) => {
    fulfillmentPerm();
    const id = int(params.id);
    const { status: st, trackingNumber } = body;
    if (!st || !ALLOWED_FULFILLMENT.includes(st)) return status(400, { error: 'Estado inválido', allowed: ALLOWED_FULFILLMENT });
    if (!findById('orders', id)) return status(404, { error: 'Orden no encontrada' });
    const phys = table('order_items').filter((i) => i.orderId === id && isPhysical((findById('products', i.productId) || {}).type));
    if (!phys.length) return status(400, { error: 'La orden no tiene productos físicos para actualizar' });
    const previous = phys[0].fulfillmentStatus || null;
    phys.forEach((i) => update('order_items', i, { fulfillmentStatus: st, trackingNumber: trackingNumber || null }));
    const emailStatus = NOTIFY.includes(st) ? fulfillmentMail(id, st, trackingNumber, previous) : { skipped: true };
    return { message: 'Estado de envío actualizado', updatedCount: phys.length, status: st, emailStatus };
  }],
  ['PUT', '/api/orders/item/:orderItemId/fulfillment', ({ params, body }) => {
    fulfillmentPerm();
    const { status: st, trackingNumber } = body;
    if (!st || !ALLOWED_FULFILLMENT.includes(st)) return status(400, { error: 'Estado inválido', allowed: ALLOWED_FULFILLMENT });
    const it = findById('order_items', int(params.orderItemId));
    if (!it) return status(404, { error: 'Item de orden no encontrado' });
    const previous = it.fulfillmentStatus || null;
    update('order_items', it, { fulfillmentStatus: st, trackingNumber: trackingNumber || null });
    const phys = isPhysical((findById('products', it.productId) || {}).type);
    const emailStatus = phys && NOTIFY.includes(st) ? fulfillmentMail(it.orderId, st, trackingNumber, previous) : { skipped: true };
    return { message: 'Estado actualizado', result: { ...it }, emailStatus };
  }],

  /* ===== dashboard ===== */
  ['GET', '/api/dashboard/stats/top-items', ({ query }) => {
    requirePerm(P.PANEL_VENTAS, P.VER_TRANSACCIONES, P.PANEL_ADMIN);
    return { items: topSelling(query.period || 'month', query.limit || 10, isPhysical).map((a) => ({ productId: a.productId, name: a.name || 'Producto desconocido', totalQty: a.totalQty, totalRevenue: a.totalRevenue })) };
  }],
  ['GET', '/api/dashboard/stats/top-courses', ({ query }) => {
    requirePerm(P.PANEL_VENTAS, P.VER_TRANSACCIONES, P.PANEL_ADMIN);
    return { courses: topSelling(query.period || 'month', query.limit || 10, (t) => t === 'course').map((a) => ({ productId: a.productId, name: a.name || 'Curso desconocido', totalQty: a.totalQty, totalRevenue: a.totalRevenue })) };
  }],
  ['GET', '/api/dashboard/stats/recent-item-orders', ({ query }) => {
    requirePerm(P.PANEL_VENTAS, P.VER_TRANSACCIONES, P.PANEL_ADMIN);
    const rows = table('order_items').map((oi) => ({ oi, p: findById('products', oi.productId), o: findById('orders', oi.orderId) }))
      .filter(({ p, o }) => p && o && isPhysical(p.type) && o.status === 'paid')
      .sort((a, b) => byCreatedDesc(a.oi, b.oi)).slice(0, int(query.limit) || 8);
    return {
      orders: rows.map(({ oi, p, o }) => {
        const it = p.referenceId ? findById('items', p.referenceId) : null;
        const u = findById('users', o.userId);
        return { orderId: oi.orderId, orderItemId: oi.id, itemName: (it && it.NombreItem) || p.name, quantity: oi.quantity, unitPrice: parseFloat(oi.unitPrice) || 0, totalPrice: parseFloat(oi.totalPrice) || 0, createdAt: oi.created_at, ImagenesItems: it ? it.ImagenesItems : null, user: u ? pick(u, ['id', 'nombre', 'apellido', 'email']) : null };
      }),
    };
  }],
  ['GET', '/api/dashboard/stats', () => {
    requirePerm(P.PANEL_ADMIN, P.PANEL_VENTAS);
    const buyers = new Set(table('orders').filter((o) => ['paid', 'completed'].includes(o.status)).map((o) => o.userId).filter((id) => findById('users', id)));
    return { totalUsers: table('users').length, buyers: buyers.size };
  }],

  /* ===== reportes ===== */
  ['GET', '/api/admin/reports/overview', ({ query }) => {
    requirePerm(P.PANEL_REPORTES, P.VER_REPORTES, P.PANEL_ADMIN);
    const period = ['day', 'week', 'month', 'year'].includes(query.period) ? query.period : 'month';
    const limit = Math.min(int(query.limit) || 8, 25);
    const orders = table('orders');
    const sStart = periodStart(period, true).toISOString();
    const buckets = new Map();
    orders.filter((o) => ['paid', 'completed'].includes(o.status) && String(o.created_at) >= sStart).forEach((o) => {
      const k = String(o.created_at).slice(0, period === 'year' ? 7 : 10);
      const b = buckets.get(k) || { label: k, revenue: 0, orderCount: 0 };
      b.revenue += parseFloat(o.totalAmount) || 0;
      b.orderCount += 1;
      buckets.set(k, b);
    });
    const pStart = periodStart(period).toISOString();
    const mix = new Map();
    orders.filter((o) => String(o.created_at) >= pStart).forEach((o) => mix.set(o.status, (mix.get(o.status) || 0) + 1));
    const tx = table('transactions');
    const done = tx.filter((t) => t.status === 'completed');
    const monthAgo = new Date(); monthAgo.setMonth(monthAgo.getMonth() - 1);
    const monthly = done.filter((t) => String(t.created_at) >= monthAgo.toISOString());
    const sum = (rows) => rows.reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
    const ns = table('newsletters');
    const buyers = new Set(orders.filter((o) => ['paid', 'completed'].includes(o.status)).map((o) => o.userId).filter((id) => findById('users', id)));
    const { success, totalOnline, pageStats, timestamp } = onlineStats();
    return {
      period, generatedAt: new Date().toISOString(),
      topItems: topSelling(period, limit, isPhysical).map((a) => ({ productId: a.productId, name: a.name || 'Producto', totalQty: a.totalQty, totalRevenue: a.totalRevenue })),
      topCourses: topSelling(period, limit, (t) => t === 'course').map((a) => ({ productId: a.productId, name: a.name || 'Curso', totalQty: a.totalQty, totalRevenue: a.totalRevenue })),
      salesSeries: [...buckets.values()].sort((a, b) => a.label.localeCompare(b.label)).map((b) => ({ ...b, revenue: Math.round(b.revenue * 100) / 100 })),
      orderStatusMix: [...mix].map(([s, count]) => ({ status: s, count })),
      users: { totalUsers: table('users').length, buyers: buyers.size },
      paymentStats: { total: tx.length, completed: done.length, totalRevenue: sum(done) || 0, monthly: { transactions: monthly.length, revenue: sum(monthly) || 0 } },
      newsletter: { total: ns.length, active: ns.filter((n) => n.status === 'active').length, archived: ns.filter((n) => n.status === 'archived').length, draft: ns.filter((n) => n.status === 'draft').length, subscribers: table('newsletter_subscribers').length, views: table('newsletter_views').length },
      online: { success, totalOnline, pageStats, timestamp },
    };
  }],

  /* ===== actividad de un usuario (panel de usuarios) ===== */
  ['GET', '/api/admin/users/:userId/activity', ({ params }) => {
    const me = requireUser();
    if (!hasPermName(me, 'VerUsuarios', 'EditarUsuario', 'PanelUsers', 'PanelAdmin')) return status(403, { error: 'No tienes permisos para ver esta información' });
    const uid = int(params.userId);
    if (!Number.isFinite(uid) || uid < 1) return status(400, { error: 'ID de usuario inválido' });
    const x = findById('users', uid);
    if (!x) return status(404, { error: 'Usuario no encontrado' });
    const user = { ...userOut(x), status: x.activo ? 'active' : 'inactive' };
    const orders = table('orders').filter((o) => o.userId === uid).sort((a, b) => b.id - a.id);
    const txs = table('transactions').filter((t) => t.user_id === uid).sort((a, b) => b.id - a.id).slice(0, 80);
    const txByOrder = new Map();
    txs.forEach((t) => { if (t.order_id && !txByOrder.has(t.order_id)) txByOrder.set(t.order_id, t); });
    const purchases = orders.map((o0) => {
      const o = toJSON('orders', o0);
      const items = table('order_items').filter((i) => i.orderId === o.id).sort((a, b) => a.id - b.id).map((it) => {
        const p = it.productId ? findById('products', it.productId) : null;
        const b = it.bundleId ? findById('product_bundles', it.bundleId) : null;
        return { id: it.id, itemType: it.itemType, quantity: it.quantity, unitPrice: it.unitPrice, totalPrice: it.totalPrice, fulfillmentStatus: it.fulfillmentStatus, trackingNumber: it.trackingNumber, product: p ? { id: p.id, name: p.name, type: p.type, referenceId: p.referenceId, sku: p.sku } : null, bundle: b ? { id: b.id, nombre: b.nombre, price: b.price } : null };
      });
      const t = txByOrder.get(o.orderNumber);
      return {
        id: o.id, orderNumber: o.orderNumber, fecha: o.created_at, subtotal: o.subtotal, discount: o.discount, tax: o.tax, total: o.totalAmount, currency: o.currency, estado: o.status,
        paymentMethod: o.paymentMethod, paymentId: o.paymentId, paymentStatus: o.paymentStatus, paymentStatusDetail: o.paymentStatusDetail, completedAt: o.completedAt, items,
        transaction: t ? { id: t.id, transaction_id: t.transaction_id, status: t.status, payment_method: t.payment_method, amount: t.amount, currency: t.currency, created_at: t.created_at } : null,
      };
    });
    const courses = table('user_courses').filter((uc) => uc.userId === uid).sort((a, b) => String(b.acquiredAt).localeCompare(String(a.acquiredAt))).map((uc) => {
      const c = findById('courses', uc.courseId);
      return { courseId: uc.courseId, titulo: (c && c.nombre) || null, descripcionBreve: (c && c.descripcionBreve) || null, imagen: (c && c.imagen) || null, estadoCurso: c ? c.estado : null, acquiredAt: uc.acquiredAt };
    });
    const eventRegistrations = table('user_events').filter((ue) => ue.userId === uid).sort((a, b) => String(b.acquiredAt).localeCompare(String(a.acquiredAt))).map((ue) => {
      const e = findById('events', ue.eventId);
      if (!e) return null;
      const codigos = table('event_codes').filter((c) => c.assignedTo === uid && c.eventId === e.id && ['assigned', 'used'].includes(c.status)).sort((a, b) => String(b.assignedAt).localeCompare(String(a.assignedAt)))
        .map((c) => ({ id: c.id, code: c.code, status: c.status, assignedAt: c.assignedAt, usedAt: c.usedAt }));
      return { eventId: ue.eventId, titulo: e.nombre, formato: e.formato, activo: e.activo, direccion: e.direccion, acquiredAt: ue.acquiredAt, codigos };
    }).filter(Boolean);
    const eventTickets = table('evento_tickets').filter((t) => t.usuarioId === uid).sort((a, b) => b.id - a.id).slice(0, 50).map((t) => {
      const e = findById('events', t.eventoId);
      return { id: t.id, codigo: t.codigo, estado: t.estado, fechaCompra: t.fechaCompra, fechaUso: t.fechaUso, evento: e ? { id: e.id, nombre: e.nombre, formato: e.formato, activo: e.activo } : null };
    });
    const asesorias = table('asesoria').filter((a) => a.usuario_id === uid).sort((a, b) => String(b.start_time).localeCompare(String(a.start_time))).slice(0, 40).map((a) => {
      const pr = findById('profesores', a.profesor_id);
      return { id: a.id, start_time: a.start_time, end_time: a.end_time, Precio: a.Precio, disponible: a.disponible, text: a.text, tieneVideollamada: Boolean(a.Zoom), profesor: pr ? { id: pr.id, nombre: pr.Nombre, apellido: pr.apellido, especialidad: pr.Especialidad } : null };
    });
    const transactions = txs.map((t) => ({ ...t }));
    return { user, purchases, transactions, courses, eventRegistrations, eventTickets, asesorias, meta: { counts: { orders: purchases.length, transactions: transactions.length, courses: courses.length, events: eventRegistrations.length, tickets: eventTickets.length, asesorias: asesorias.length } } };
  }],
  ['POST', '/api/admin/users/:userId/orders/:orderId/resend-purchase-confirmation', ({ params }) => {
    const me = requireUser();
    if (!hasPermName(me, 'VerUsuarios', 'EditarUsuario', 'PanelUsers', 'PanelAdmin')) return status(403, { error: 'No tienes permisos para esta acción' });
    const uid = int(params.userId);
    const oid = int(params.orderId);
    if (!(uid >= 1) || !(oid >= 1)) return status(400, { error: 'Parámetros inválidos' });
    const o = table('orders').find((x) => x.id === oid && x.userId === uid);
    if (!o) return status(404, { error: 'Orden no encontrada para este usuario' });
    if (!['paid', 'completed'].includes(o.status)) return status(400, { error: 'Solo se puede reenviar el correo en órdenes con estado pagado o completado.' });
    const u = findById('users', uid);
    if (!u || !u.email) return status(404, { error: 'Usuario sin email válido' });
    const lines = table('order_items').filter((i) => i.orderId === oid).map((i) => {
      const p = i.productId && findById('products', i.productId);
      const b = i.bundleId && findById('product_bundles', i.bundleId);
      return `• ${(p && p.name) || (b && b.nombre) || 'Producto'} x${i.quantity || 1} — $ ${Number(i.unitPrice).toLocaleString('es-AR')}`;
    });
    sendDemoMail({ to: u.email, subject: `Confirmación de compra — ${o.orderNumber}`, text: `Hola ${u.nombre || 'Cliente'}, este es el detalle de tu compra ${o.orderNumber}:\n\n${lines.join('\n') || `• Pedido ${o.orderNumber}`}\n\nTotal: $ ${Number(o.totalAmount).toLocaleString('es-AR')} ${o.currency || 'ARS'}`, link: '#/my-purchases', linkLabel: 'Ver mis compras' });
    return { ok: true, message: 'Correo de confirmación reenviado' };
  }],
];
