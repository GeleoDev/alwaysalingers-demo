/*
 * Mini "ORM" sobre las tablas de la demo, con las mismas asociaciones que los modelos Sequelize del servidor.
 * Permite armar respuestas con la forma exacta de la API (include, attributes, order).
 */
import { SCHEMA } from './schema.js';
import { cleanRichText, RICH_TEXT_FIELDS } from './richText.js';
import { table, save } from './db.js';

export const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, '.000Z');

/* Atributos virtuales (getters) de los modelos originales */
const VIRTUALS = {
  events: (r) => ({
    tituloevento: r.nombre, descripcionbreve: r.descripcionBreve, descripcioncompleta: r.descripcionExtendida, imagenevento: r.imagen,
    videopromocional: r.videoPromocional, cuposdisponibles: r.cupos, linkvirtual: r.linkVirtual, linkpresencial: r.linkPresencial,
    // columna JSON en MariaDB: mysql2 la devuelve como texto
    diaseventos: r.diaseventos == null || typeof r.diaseventos === 'string' ? r.diaseventos : JSON.stringify(r.diaseventos),
  }),
  products: (r) => ({ productType: r.type }),
};

const same = (a, b) => a != null && b != null && String(a) === String(b);

export function matches(row, where) {
  if (!where) return true;
  if (typeof where === 'function') return where(row);
  return Object.entries(where).every(([k, v]) => {
    if (Array.isArray(v)) return v.some((x) => same(row[k], x));
    if (v === null) return row[k] == null;
    if (typeof v === 'boolean') return Boolean(row[k]) === v;
    return same(row[k], v);
  });
}

export const all = (model, where) => table(model).filter((r) => matches(r, where));
export const one = (model, where) => table(model).find((r) => matches(r, where)) || null;
export const byPk = (model, id) => (id == null ? null : table(model).find((r) => same(r.id, id)) || null);
export const count = (model, where) => all(model, where).length;

/* Filas relacionadas por alias de asociación (como include: [{ as }]) */
export function related(model, row, as) {
  const a = SCHEMA[model] && SCHEMA[model].assoc[as];
  if (!a) throw new Error(`Asociación desconocida ${model}.${as}`);
  const [type, target, fk, key, through, otherKey] = a;
  if (type === 'BelongsTo') return table(target).find((t) => same(t[key || 'id'], row[fk])) || null;
  if (type === 'HasMany') return table(target).filter((t) => same(t[fk], row[key || 'id']));
  if (type === 'HasOne') return table(target).find((t) => same(t[fk], row[key || 'id'])) || null;
  if (type === 'BelongsToMany') {
    const ids = table(through).filter((t) => same(t[fk], row.id)).map((t) => t[otherKey]);
    return table(target).filter((t) => ids.some((id) => same(id, t.id)));
  }
  return null;
}

function sortRows(rows, order) {
  if (!order || !order.length) return rows;
  return rows.slice().sort((x, y) => {
    for (const [k, dir] of order) {
      const a = x[k]; const b = y[k];
      if (a === b) continue;
      const cmp = a == null ? -1 : b == null ? 1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'es', { numeric: true });
      if (cmp !== 0) return String(dir).toUpperCase() === 'DESC' ? -cmp : cmp;
    }
    return 0;
  });
}

/*
 * Copia plana de una fila con virtuales e includes.
 * spec: { attributes: [...], exclude: [...], include: [ 'alias' | { as, attributes, exclude, include, where, order, required } ] }
 */
export function toJSON(model, row, spec = {}) {
  if (!row) return null;
  let o = { ...row };
  if (VIRTUALS[model]) o = { ...o, ...VIRTUALS[model](row) };
  if (spec.attributes) o = Object.fromEntries(spec.attributes.filter((k) => k in o).map((k) => [k, o[k]]));
  if (spec.exclude) spec.exclude.forEach((k) => delete o[k]);
  for (const inc of spec.include || []) {
    const s = typeof inc === 'string' ? { as: inc } : inc;
    const a = SCHEMA[model].assoc[s.as];
    const target = a[1];
    let rel = related(model, row, s.as);
    if (Array.isArray(rel)) {
      if (s.where) rel = rel.filter((r) => matches(r, s.where));
      rel = sortRows(rel, s.order);
      o[s.as] = rel.map((r) => toJSON(target, r, s));
    } else {
      if (rel && s.where && !matches(rel, s.where)) rel = null;
      o[s.as] = rel ? toJSON(target, rel, s) : null;
    }
  }
  return o;
}

/* findAll con include "required" (filtra filas sin asociación) */
export function findAll(model, { where, include, order, attributes, exclude, limit } = {}) {
  let rows = all(model, where);
  rows = sortRows(rows, order);
  let out = rows.map((r) => toJSON(model, r, { include, attributes, exclude }));
  for (const inc of include || []) {
    if (typeof inc === 'object' && inc.required) out = out.filter((r) => (Array.isArray(r[inc.as]) ? r[inc.as].length : r[inc.as]));
  }
  return limit ? out.slice(0, limit) : out;
}

/* ---------------- escritura ---------------- */
function nextId(model) {
  return table(model).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
}

function coerce(model, data) {
  const types = (SCHEMA[model] && SCHEMA[model].types) || {};
  const o = { ...data };
  for (const [k, v] of Object.entries(o)) {
    if (types[k] === 'BOOLEAN' && v != null) o[k] = v === true || v === 1 || v === '1' || v === 'true';
    else if (types[k] === 'INTEGER' && v != null && v !== '' && !Number.isNaN(Number(v))) o[k] = Number(v);
    // mysql2 devuelve los DECIMAL como texto con dos decimales
    else if (types[k] === 'DECIMAL' && v != null && v !== '' && Number.isFinite(Number(v))) o[k] = Number(v).toFixed(2);
  }
  // campos con texto enriquecido: se limpian al guardar, como el hook beforeSave del original
  for (const f of RICH_TEXT_FIELDS[model] || []) if (typeof o[f] === 'string') o[f] = cleanRichText(o[f]);
  return o;
}

export function create(model, data) {
  const sc = SCHEMA[model];
  const row = { id: nextId(model), ...coerce(model, { ...(sc ? sc.defaults : {}), ...data }) };
  if (sc && sc.ts) {
    if (sc.ts[0]) row[sc.ts[0]] = row[sc.ts[0]] || nowIso();
    if (sc.ts[1]) row[sc.ts[1]] = row[sc.ts[1]] || nowIso();
  }
  table(model).push(row);
  save();
  return row;
}

export function update(model, rowOrId, patch) {
  const row = typeof rowOrId === 'object' ? rowOrId : byPk(model, rowOrId);
  if (!row) return null;
  Object.assign(row, coerce(model, patch));
  const sc = SCHEMA[model];
  if (sc && sc.ts && sc.ts[1]) row[sc.ts[1]] = nowIso();
  save();
  return row;
}

export function destroy(model, where) {
  const t = table(model);
  let n = 0;
  for (let i = t.length - 1; i >= 0; i -= 1) {
    if (matches(t[i], where)) { t.splice(i, 1); n += 1; }
  }
  save();
  return n;
}
