/*
 * Servidor simulado: atiende en el navegador las llamadas a ./api/... que hacen las pantallas.
 * Responde con la misma forma que la API real. No sale nada a internet.
 */
import { fixtures } from './db.js';
import { routes } from './routes.js';
import { NEXT } from './handlers/util.js';

const LATENCY = [80, 220];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const latency = () => sleep(LATENCY[0] + Math.random() * (LATENCY[1] - LATENCY[0]));

export function apiPathOf(url) {
  let u;
  try {
    u = new URL(url, window.location.href);
  } catch {
    return null;
  }
  if (u.origin !== window.location.origin && !window.__AA_MOCK_ANY_ORIGIN) return null;
  const i = u.pathname.indexOf('/api/');
  if (i < 0) return null;
  return { path: u.pathname.slice(i), search: u.search, query: queryObject(u.searchParams) };
}

/* Como req.query de Express (query.x), sin perder get/has/getAll de URLSearchParams. */
function queryObject(sp) {
  const q = {};
  for (const k of new Set(sp.keys())) { const all = sp.getAll(k); q[k] = all.length > 1 ? all : all[0]; }
  for (const m of ['get', 'has', 'getAll', 'toString']) Object.defineProperty(q, m, { value: sp[m].bind(sp), enumerable: false });
  return q;
}

function compile(pattern) {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (m, k) => { keys.push(k); return '([^/]+)'; })}/?$`);
  return { re, keys };
}
const compiled = routes.map((r) => ({ ...r, ...compile(r.path) }));

async function parseBody(body) {
  if (body == null) return {};
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { return { __raw: body }; }
  }
  if (body instanceof FormData) {
    const out = { __form: true, __files: {} };
    for (const [k, v] of body.entries()) {
      if (v instanceof File) {
        (out.__files[k] = out.__files[k] || []).push(v);
      } else if (out[k] !== undefined) {
        out[k] = [].concat(out[k], v);
      } else out[k] = v;
    }
    return out;
  }
  if (body instanceof URLSearchParams) return Object.fromEntries(body.entries());
  if (body instanceof Blob) {
    try { return JSON.parse(await body.text()); } catch { return {}; }
  }
  return body;
}

export async function handleApi(method, url, rawBody, headers = {}) {
  const info = apiPathOf(url);
  const m = String(method || 'GET').toUpperCase();
  const body = await parseBody(rawBody);
  for (const r of compiled) {
    if (r.method !== m && !(r.method === 'GET' && m === 'HEAD')) continue;
    const match = info.path.match(r.re);
    if (!match) continue;
    const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(match[i + 1]); });
    try {
      const out = await r.handler({ params, query: info.query, body, method: m, path: info.path, url, headers: new Headers(headers || {}) });
      if (out === NEXT) continue;
      if (out && out.__response) return out;
      if (out && out.__status) return { status: out.__status, body: out.body };
      return { status: 200, body: out };
    } catch (err) {
      if (err && err.status) return { status: err.status, body: { error: err.message, message: err.message, code: err.code } };
      console.error('[demo api]', m, info.path, err);
      return { status: 500, body: { error: 'Error interno (demo)' } };
    }
  }
  if (m === 'GET') {
    const key = info.path + info.search;
    if (fixtures[key] !== undefined) return { status: 200, body: structuredClone(fixtures[key]) };
    if (fixtures[info.path] !== undefined) return { status: 200, body: structuredClone(fixtures[info.path]) };
  }
  console.warn('[demo api] sin simular:', m, info.path + info.search);
  return { status: 404, body: { error: 'Esta acción no está disponible en la demo', message: 'Esta acción no está disponible en la demo' } };
}

/* Atiende una llamada fetch dirigida a la API simulada y devuelve un Response. */
export async function mockFetch(input, init = {}) {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
  const method = init.method || (input instanceof Request ? input.method : 'GET');
  let body = init.body;
  if (body == null && input instanceof Request && method !== 'GET') body = await input.clone().text();
  // keepalive: el pedido tiene que completarse aunque la página se recargue enseguida (p. ej. cerrar sesión)
  if (!init.keepalive) await latency();
  const res = await handleApi(method, url, body, init.headers || (input instanceof Request ? input.headers : undefined));
  if (res.__response) return res.__response;
  const isBlob = res.body instanceof Blob;
  return new Response(isBlob ? res.body : JSON.stringify(res.body ?? {}), {
    status: res.status,
    headers: { 'Content-Type': isBlob ? res.body.type : 'application/json' },
  });
}

const urlOf = (input) => (typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url);

export function installMockServer() {
  if (window.__aaMockInstalled) return;
  window.__aaMockInstalled = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = urlOf(input);
    return url && apiPathOf(url) ? mockFetch(input, init) : originalFetch(input, init);
  };
  installMockXhr();
}

export function installMockXhr() {
  // XMLHttpRequest (subidas con barra de progreso)
  if (window.__aaMockXhr) return;
  window.__aaMockXhr = true;
  const NativeXHR = window.XMLHttpRequest;
  window.XMLHttpRequest = function DemoXHR() {
    const xhr = new NativeXHR();
    let mockUrl = null;
    let mockMethod = 'GET';
    const open = xhr.open.bind(xhr);
    const send = xhr.send.bind(xhr);
    xhr.open = (method, url, ...rest) => {
      if (apiPathOf(url)) { mockUrl = url; mockMethod = method; return undefined; }
      return open(method, url, ...rest);
    };
    xhr.setRequestHeader = ((orig) => (...a) => (mockUrl ? undefined : orig(...a)))(xhr.setRequestHeader.bind(xhr));
    xhr.send = (body) => {
      if (!mockUrl) return send(body);
      (async () => {
        if (xhr.upload && typeof xhr.upload.onprogress === 'function') {
          for (let p = 1; p <= 4; p += 1) {
            await sleep(120);
            xhr.upload.onprogress({ lengthComputable: true, loaded: p, total: 4 });
          }
        }
        const res = await handleApi(mockMethod, mockUrl, body);
        const text = JSON.stringify(res.body ?? {});
        Object.defineProperty(xhr, 'readyState', { value: 4, configurable: true });
        Object.defineProperty(xhr, 'status', { value: res.status, configurable: true });
        Object.defineProperty(xhr, 'responseText', { value: text, configurable: true });
        Object.defineProperty(xhr, 'response', { value: text, configurable: true });
        if (typeof xhr.onreadystatechange === 'function') xhr.onreadystatechange();
        if (typeof xhr.onload === 'function') xhr.onload();
        xhr.dispatchEvent(new Event('load'));
      })();
      return undefined;
    };
    return xhr;
  };
}
