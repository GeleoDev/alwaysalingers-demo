/*
 * Router por hash (#/ruta) para que la demo funcione en GitHub Pages sin configurar el servidor.
 * Expone la misma forma de uso que tenían las pantallas: useNavigate, useLocation, useParams,
 * useSearchParams, Link y Navigate.
 */
import {
  html, h, attr, on, createContext, useContext, useEffect, useMemo, scheduleRender, fixHref, propsToAttrs,
} from './runtime.js';

let keySeq = 0;

function parse() {
  const raw = window.location.hash.startsWith('#/') ? window.location.hash.slice(1) : '/';
  const qi = raw.indexOf('?');
  const pathname = decodeURI(qi >= 0 ? raw.slice(0, qi) : raw) || '/';
  const search = qi >= 0 ? raw.slice(qi) : '';
  const st = window.history.state || {};
  return { pathname, search, hash: '', state: st.usr ?? null, key: st.key || 'default' };
}

let current = parse();
const listeners = new Set();

export function getLocation() {
  return current;
}

function emit(prev) {
  current = parse();
  if (prev.pathname !== current.pathname) window.scrollTo(0, 0);
  listeners.forEach((fn) => fn(current));
  scheduleRender();
}

window.addEventListener('popstate', () => emit(current));
window.addEventListener('hashchange', () => {
  // Un ancla interna (#seccion) no es una ruta: se restaura la ruta y se hace scroll.
  if (!window.location.hash.startsWith('#/')) {
    const id = decodeURIComponent(window.location.hash.slice(1));
    window.history.replaceState(window.history.state, '', `#${current.pathname}${current.search}`);
    const el = id && document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  emit(current);
});

function resolveTo(to) {
  if (to == null) return `${current.pathname}${current.search}`;
  if (typeof to === 'object') {
    const p = to.pathname != null ? resolveTo(to.pathname) : current.pathname;
    return `${p}${to.search || ''}`;
  }
  let s = String(to);
  if (s.startsWith('#/')) s = s.slice(1);
  if (s.startsWith('/')) return s;
  if (s.startsWith('?')) return `${current.pathname}${s}`;
  // relativo a la ruta actual
  const parts = current.pathname.split('/').filter(Boolean);
  s.split('/').forEach((seg) => {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  });
  return `/${parts.join('/')}`;
}

export function navigate(to, opts = {}) {
  if (typeof to === 'number') {
    window.history.go(to);
    return;
  }
  const target = resolveTo(to);
  keySeq += 1;
  const st = { usr: opts.state ?? null, key: `k${Date.now().toString(36)}${keySeq}` };
  const prev = current;
  if (opts.replace) window.history.replaceState(st, '', `#${target}`);
  else window.history.pushState(st, '', `#${target}`);
  emit(prev);
}

/* Navegación "dura" (antes window.location.assign / href = ...): recarga la app en la ruta pedida. */
export function hardNavigate(url) {
  const s = String(url || '/');
  if (/^(https?:|mailto:|tel:|whatsapp:)/i.test(s) && !s.startsWith(window.location.origin)) {
    window.location.href = s;
    return;
  }
  let route = s.startsWith(window.location.origin) ? s.slice(window.location.origin.length) : s;
  if (route.startsWith('#')) route = route.slice(1);
  if (!route.startsWith('/')) route = `/${route}`;
  window.location.hash = `#${route}`;
  window.location.reload();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---------------- hooks ---------------- */

export const useNavigate = () => navigate;
export const useLocation = () => current;

export const ParamsContext = createContext({});
export const useParams = () => useContext(ParamsContext) || {};

export function useSearchParams() {
  const params = useMemo(() => new URLSearchParams(current.search), [current.search]);
  const setParams = (next, opts = {}) => {
    let value = typeof next === 'function' ? next(new URLSearchParams(current.search)) : next;
    if (!(value instanceof URLSearchParams)) value = new URLSearchParams(value);
    const qs = value.toString();
    navigate(`${current.pathname}${qs ? `?${qs}` : ''}`, { replace: opts.replace, state: opts.state });
  };
  return [params, setParams];
}

/* ---------------- matching ---------------- */

export function matchPath(pattern, pathname) {
  const pat = typeof pattern === 'string' ? pattern : pattern.path;
  if (pat === '*') return { params: {}, pathname };
  const keys = [];
  const re = new RegExp(`^${pat.replace(/\/+$/, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\/:(\w+)/g, (m, k) => { keys.push(k); return '/([^/]+)'; }).replace(/\/\*$/, '(?:/.*)?')}/?$`);
  const m = pathname.match(re);
  if (!m) return null;
  const params = {};
  keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
  return { params, pathname };
}

/* ---------------- componentes ---------------- */

export const BrowserRouter = ({ children }) => children;
export const HashRouter = BrowserRouter;

function isModified(e) {
  return e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || e.button !== 0;
}

export function Link(props) {
  const { to, replace, state, children, onClick, target, reloadDocument, ...rest } = props;
  const href = `#${resolveTo(to)}`;
  const handle = (e) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || isModified(e) || (target && target !== '_self') || reloadDocument) return;
    e.preventDefault();
    navigate(to, { replace, state });
  };
  return html`<a href="${href}"${attr('target', target)}${propsToAttrs(rest)}${on('click', handle)}>${children}</a>`;
}

export function NavLink(props) {
  const { to, className, style, children, end, ...rest } = props;
  const target = resolveTo(to);
  const isActive = end ? current.pathname === target : current.pathname === target || current.pathname.startsWith(`${target}/`);
  const cls = typeof className === 'function' ? className({ isActive }) : [className, isActive ? 'active' : ''].filter(Boolean).join(' ');
  const st = typeof style === 'function' ? style({ isActive }) : style;
  const kids = typeof children === 'function' ? children({ isActive }) : children;
  return h(Link, { ...rest, to, className: cls, style: st, children: kids });
}

export function Navigate({ to, replace, state }) {
  useEffect(() => { navigate(to, { replace, state }); }, []);
  return '';
}

export const Outlet = () => '';

export { fixHref };
