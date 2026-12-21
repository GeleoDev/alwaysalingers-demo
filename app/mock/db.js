/*
 * "Base de datos" de la demo: tablas en memoria, guardadas en localStorage.
 * La primera vez se cargan desde seed.json (catálogo y personas de muestra; el kit de higiene es el producto real).
 * Todo lo que se crea o edita queda solo en este navegador.
 */
const STORE_KEY = 'aa_demo_db_v1';
const SESSION_KEY = 'aa_demo_session_v1';
const CART_KEYS = ['cart', 'aa_cart', 'cartItems'];

export const DEMO_PASSWORD = 'demo1234';
export const DEMO_ACCOUNTS = [
  { id: 6, rol: 'Paciente / alumna', email: 'paciente@demo.com', password: DEMO_PASSWORD },
  { id: 8, rol: 'Administración', email: 'admin@demo.com', password: DEMO_PASSWORD },
  { id: 5, rol: 'Doctora', email: 'doctora@demo.com', password: DEMO_PASSWORD },
];

let seed = null;
export let db = null;
export let fixtures = {};

export async function loadDemoData() {
  const res = await fetch(new URL('./seed.json', import.meta.url));
  seed = await res.json();
  fixtures = seed.fixtures || {};
  let saved = null;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  const fresh = !(saved && saved.version === seed.version && saved.builtAt === seed.builtAt);
  db = fresh ? structuredClone(seed.db) : saved.db;
  if (fresh) shiftSaludDates(db, seed.builtAt);
  // Si la demo se actualizó, el carrito guardado puede tener productos con nombres o imágenes que ya no existen.
  if (fresh && saved) CART_KEYS.forEach((k) => window.localStorage.removeItem(k));
  db.__fixtures = saved && saved.fixtures ? saved.fixtures : {};
  Object.assign(fixtures, db.__fixtures);
}

/* Mantiene la agenda de salud "al día": corre las fechas por semanas completas desde que se armaron los datos. */
function shiftSaludDates(data, builtAt) {
  const week = 7 * 864e5;
  const weeks = Math.floor((Date.now() - new Date(builtAt).getTime()) / week);
  if (weeks <= 0) return;
  const ms = weeks * week;
  const re = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
  for (const t of Object.keys(data)) {
    if (!t.startsWith('salud_')) continue;
    data[t].forEach((r) => {
      for (const k of Object.keys(r)) {
        if (typeof r[k] === 'string' && re.test(r[k])) r[k] = new Date(new Date(r[k]).getTime() + ms).toISOString().replace(/\.\d{3}Z$/, '.000Z');
      }
    });
  }
}

let saveTimer = null;
function writeNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify({ version: seed.version, builtAt: seed.builtAt, db, fixtures: db.__fixtures }));
  } catch (e) {
    // localStorage lleno (por ejemplo, imágenes grandes): la demo sigue funcionando en memoria.
    console.warn('[demo] no se pudo guardar en localStorage', e);
  }
}
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 50);
}
/* Si la página se recarga (navegación "dura", cierre de pestaña) antes del guardado diferido, se guarda ya. */
export function flushSave() {
  if (saveTimer) writeNow();
}
window.addEventListener('pagehide', flushSave);
window.addEventListener('beforeunload', flushSave);

/* Reemplaza una respuesta grabada (catálogo público) para reflejar cambios hechos en la demo. */
export function setFixture(url, body) {
  fixtures[url] = body;
  db.__fixtures[url] = body;
  save();
}

export function resetDemoData() {
  clearTimeout(saveTimer);
  saveTimer = null;
  window.removeEventListener('pagehide', flushSave);
  window.removeEventListener('beforeunload', flushSave);
  window.localStorage.removeItem(STORE_KEY);
  window.localStorage.removeItem(SESSION_KEY);
  CART_KEYS.forEach((k) => window.localStorage.removeItem(k));
  window.sessionStorage.clear();
  window.location.hash = '#/';
  window.location.reload();
}

/* ---------------- sesión ("cookie") ---------------- */
export function getSessionUserId() {
  const v = Number(window.localStorage.getItem(SESSION_KEY));
  return Number.isFinite(v) && v > 0 ? v : null;
}
export function setSessionUserId(id) {
  if (id) window.localStorage.setItem(SESSION_KEY, String(id));
  else window.localStorage.removeItem(SESSION_KEY);
}
export function demoLogin(id) {
  setSessionUserId(id);
  window.sessionStorage.removeItem('aa_has_session');
  window.sessionStorage.removeItem('user');
}
export function demoLogout() {
  setSessionUserId(null);
  window.sessionStorage.clear();
}

/* ---------------- utilidades de tablas ---------------- */
export const table = (name) => {
  if (!db[name]) db[name] = [];
  return db[name];
};
export const findById = (name, id) => table(name).find((r) => String(r.id) === String(id)) || null;
export function nextId(name) {
  return table(name).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
}
export const nowSql = () => new Date().toISOString().replace(/\.\d{3}Z$/, '.000Z');
export function insert(name, row) {
  const rec = { id: nextId(name), created_at: nowSql(), updated_at: nowSql(), ...row };
  table(name).push(rec);
  save();
  return rec;
}
export function update(name, id, patch) {
  const rec = findById(name, id);
  if (!rec) return null;
  Object.assign(rec, patch, { updated_at: nowSql() });
  save();
  return rec;
}
export function remove(name, id) {
  const t = table(name);
  const i = t.findIndex((r) => String(r.id) === String(id));
  if (i >= 0) t.splice(i, 1);
  save();
}

/* ---------------- correos simulados ---------------- */
/* Lo que el sitio real mandaría por email queda en una bandeja visible desde el botón DEMO. */
export function sendDemoMail({ to, subject, text, link = null, linkLabel = null }) {
  const rec = insert('demo_mailbox', { to, subject, text, link, linkLabel, leido: 0 });
  window.dispatchEvent(new CustomEvent('aa-demo-mail', { detail: rec }));
  return rec;
}
