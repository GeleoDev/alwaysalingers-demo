/*
 * Equivalente de utils/richText.js del servidor (sanitize-html con lista de etiquetas permitidas).
 * El original limpia estos campos al guardar y al leer; acá se limpian al guardar.
 * Diferencia a propósito: las imágenes aceptan data: y blob:, porque en la demo los archivos subidos quedan en el navegador.
 */
const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'a', 'img', 'blockquote']);
const SELF_CLOSING = new Set(['img', 'br', 'hr', 'area', 'base', 'basefont', 'input', 'link', 'meta']);
const NON_TEXT = new Set(['script', 'style', 'textarea', 'option']);
/* Como htmlparser2: abrir estas etiquetas cierra un <p> abierto; un <li> cierra el <li> anterior. */
const CLOSES_P = new Set(['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'blockquote', 'div', 'table', 'form', 'pre', 'hr', 'h4', 'h5', 'h6']);

export const RICH_TEXT_FIELDS = {
  classes: ['descripcionCompleta'],
  courses: ['descripcionExtendida'],
  clases_eventos: ['descripcionCompleta'],
  events: ['descripcionExtendida'],
  modulos_eventos: ['descripcionCompleta'],
  newsletters: ['contentHtml'],
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) ? String.fromCodePoint(n) : m;
  }
  return ENTITIES[e.toLowerCase()] ?? m;
});
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');

function schemeOk(url, schemes) {
  const u = String(url).replace(/[\u0000-\u0020]/g, '');
  if (u.startsWith('//')) return false;
  const m = u.match(/^([a-z][a-z0-9+.-]*):/i);
  return !m || schemes.includes(m[1].toLowerCase());
}

function parseAttrs(src) {
  const out = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(src))) out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5] ?? '');
  return out;
}

export function cleanRichText(value) {
  if (typeof value !== 'string' || value.length === 0) return value;
  let out = '';
  const stack = [];
  let skipping = null;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let last = 0;
  let m;
  const text = (t) => { if (!skipping && t) out += escText(decode(t)); };
  while ((m = re.exec(value))) {
    text(value.slice(last, m.index));
    last = re.lastIndex;
    if (m[0].startsWith('<!--')) continue;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (skipping) { if (closing && tag === skipping) skipping = null; continue; }
    if (NON_TEXT.has(tag)) { if (!closing && !m[4]) skipping = tag; continue; }
    if (!closing && stack.length) {
      const top = stack[stack.length - 1];
      if ((top === 'p' && CLOSES_P.has(tag)) || (top === 'li' && tag === 'li')) out += `</${stack.pop()}>`;
    }
    if (!ALLOWED.has(tag)) continue;
    if (closing) {
      const i = stack.lastIndexOf(tag);
      if (i === -1) continue;
      while (stack.length > i) out += `</${stack.pop()}>`;
      continue;
    }
    const a = parseAttrs(m[3] || '');
    let attrs = '';
    if (tag === 'a') {
      const href = a.href !== undefined && schemeOk(a.href, ['http', 'https', 'mailto']) ? a.href : undefined;
      if (href !== undefined) attrs += ` href="${escAttr(href)}"`;
      attrs += ' target="_blank" rel="noopener noreferrer"';
    } else if (tag === 'img') {
      if (a.src !== undefined && (schemeOk(a.src, ['http', 'https']) || /^(data:image\/|blob:)/i.test(a.src))) attrs += ` src="${escAttr(a.src)}"`;
      if (a.alt !== undefined) attrs += ` alt="${escAttr(a.alt)}"`;
    }
    if (SELF_CLOSING.has(tag)) { out += `<${tag}${attrs} />`; continue; }
    out += `<${tag}${attrs}>`;
    stack.push(tag);
  }
  text(value.slice(last));
  while (stack.length) out += `</${stack.pop()}>`;
  return out;
}
