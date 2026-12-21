/* Legal (aceptación y arrepentimiento), usuarios en línea, ajustes de tienda y banners públicos. */
import { table, insert, save } from '../db.js';
import { findAll, nowIso } from '../orm.js';
import { requireUser, requireAdmin, status } from './util.js';

const LEGAL_VERSION = '2026-12';
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const online = new Map();

const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5))).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

export function onlineStats() {
  const limit = Date.now() - 5 * 60e3;
  const pageStats = {};
  let totalOnline = 0;
  for (const u of online.values()) {
    if (new Date(u.lastActivity).getTime() > limit) { totalOnline += 1; pageStats[u.page || 'unknown'] = (pageStats[u.page || 'unknown'] || 0) + 1; }
  }
  return { success: true, totalOnline, pageStats, timestamp: new Date().toISOString() };
}

const listOnline = () => {
  const limit = Date.now() - 5 * 60e3;
  const activeUsers = [...online.values()].filter((u) => new Date(u.lastActivity).getTime() > limit)
    .map(({ id, nombre, email, lastActivity, page, status: st }) => ({ id, nombre, email, lastActivity, page, status: st }));
  return { success: true, onlineUsers: activeUsers, totalOnline: activeUsers.length, timestamp: new Date().toISOString() };
};

export default [
  // --- legal ---
  ['GET', '/api/legal/estado', () => {
    const u = requireUser();
    return { version: LEGAL_VERSION, aceptada: table('legal_aceptaciones').some((r) => r.user_id === u.id && r.version === LEGAL_VERSION) };
  }],
  ['POST', '/api/legal/aceptar', ({ body }) => {
    const u = requireUser();
    if (body.version !== LEGAL_VERSION) return status(409, { error: 'Los términos cambiaron. Actualizá la página para ver la versión vigente.', code: 'LEGAL_VERSION' });
    if (!table('legal_aceptaciones').some((r) => r.user_id === u.id && r.version === LEGAL_VERSION)) insert('legal_aceptaciones', { user_id: u.id, version: LEGAL_VERSION, ip: '127.0.0.1', aceptado_at: nowIso() });
    return { version: LEGAL_VERSION, aceptada: true };
  }],
  ['POST', '/api/legal/arrepentimiento', ({ body }) => {
    const clean = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);
    const nombre = clean(body.nombre, 150);
    const email = clean(body.email, 255);
    const compra = clean(body.compra, 200);
    if (!nombre || !compra) return status(400, { error: 'Completá tu nombre y qué compraste.' });
    if (!email || !EMAIL_RE.test(email)) return status(400, { error: 'Ingresá un email válido.' });
    const s = insert('solicitudes_arrepentimiento', {
      codigo: `ARR-${randomCode()}`, nombre, email, compra, telefono: clean(body.telefono, 40), detalle: clean(body.detalle, 1000),
      estado: 'pendiente', resuelta_por: null, resuelta_at: null, created_at: nowIso(), updated_at: nowIso(),
    });
    return status(201, { codigo: s.codigo, fecha: s.created_at });
  }],
  ['GET', '/api/legal/admin/arrepentimientos', () => {
    requireAdmin();
    const solicitudes = table('solicitudes_arrepentimiento').slice()
      .sort((a, b) => String(a.estado).localeCompare(String(b.estado)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 200);
    return { solicitudes };
  }],
  ['POST', '/api/legal/admin/arrepentimientos/:id/resolver', ({ params }) => {
    const u = requireAdmin();
    const s = table('solicitudes_arrepentimiento').find((r) => String(r.id) === String(params.id));
    if (!s) return status(404, { error: 'Solicitud no encontrada' });
    if (s.estado === 'pendiente') Object.assign(s, { estado: 'resuelta', resuelta_por: u.id, resuelta_at: nowIso(), updated_at: nowIso() });
    save();
    return { solicitud: s };
  }],

  // --- usuarios en línea ---
  ['POST', '/api/online/heartbeat', ({ body }) => {
    const u = requireUser();
    if (!body.userId || !body.lastActivity) return status(400, { error: 'Datos de heartbeat incompletos' });
    online.set(body.userId, { id: body.userId, nombre: u.nombre || u.email, email: u.email, lastActivity: body.lastActivity, page: body.page || 'unknown', status: body.status || 'online', timestamp: Date.now() });
    return { success: true, message: 'Heartbeat registrado', onlineUsers: online.size };
  }],
  ['GET', '/api/online', () => { requireUser(); return listOnline(); }],
  ['GET', '/api/online/online', () => { requireUser(); return listOnline(); }],
  ['GET', '/api/online/stats', () => { requireUser(); return onlineStats(); }],
  ['DELETE', '/api/online/offline', ({ body }) => {
    const u = requireUser();
    online.delete(body.userId || u.id);
    return { success: true, message: 'Usuario marcado como offline', onlineUsers: online.size };
  }],

  // --- ajustes de tienda ---
  ['GET', '/api/store-settings', () => {
    const row = table('store_settings')[0] || {};
    const t = row.free_shipping_threshold == null || row.free_shipping_threshold === '' ? null : Number(row.free_shipping_threshold);
    return { success: true, settings: { freeShippingThreshold: Number.isFinite(t) && t > 0 ? t : null, whatsappPhone: (row.whatsapp_phone && String(row.whatsapp_phone).trim()) || null } };
  }],

  // --- banners públicos ---
  ['GET', '/api/heroes/public', () => {
    const heroes = findAll('heroes', { order: [['created_at', 'DESC']] });
    return { message: 'Heroes obtenidos exitosamente', heroes, count: heroes.length };
  }],
];

