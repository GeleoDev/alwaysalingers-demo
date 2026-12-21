/*
 * Motor mínimo de la demo (JavaScript puro, sin React ni build).
 * - html``: plantillas que escapan lo interpolado.
 * - h(Comp, props): componentes como funciones, con estado local (useState, useEffect...).
 * - Cada cambio de estado vuelve a generar el HTML y lo aplica sobre el DOM existente
 *   (morph), así no se pierden el foco, lo escrito ni la posición del scroll.
 */

/* ------------------------------------------------------------------ */
/* Plantillas                                                          */
/* ------------------------------------------------------------------ */

export class Html {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

class LazyChildren {
  constructor(fn) { this.fn = fn; }
  toString() { return renderValue(this); }
}

export const lazyChildren = (fn) => new LazyChildren(fn);
export const raw = (s) => new Html(s == null ? '' : String(s));

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

export function renderValue(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Html) return v.s;
  if (v instanceof LazyChildren) return renderValue(v.fn());
  if (Array.isArray(v)) {
    let out = '';
    for (const item of v) out += renderValue(item);
    return out;
  }
  if (typeof v === 'function' || typeof v === 'symbol') return '';
  if (typeof v === 'object' && v.$$element) return renderValue(v.render());
  return escapeHtml(v);
}

const hasLazy = (v) => v instanceof LazyChildren || (Array.isArray(v) && v.some(hasLazy));

export function html(strings, ...values) {
  // JSX evaluado al cargar un módulo (fuera de un render): se difiere hasta que una pantalla lo use.
  if (!currentInstance && values.some(hasLazy)) return new LazyChildren(() => html(strings, ...values));
  let out = strings[0];
  for (let i = 0; i < values.length; i += 1) out += renderValue(values[i]) + strings[i + 1];
  return new Html(out);
}

/* ------------------------------------------------------------------ */
/* Atributos                                                           */
/* ------------------------------------------------------------------ */

const BOOL_ATTRS = new Set(['disabled', 'checked', 'selected', 'readonly', 'required', 'multiple', 'hidden', 'autofocus', 'open',
  'novalidate', 'controls', 'playsinline', 'muted', 'loop', 'autoplay', 'default', 'reversed', 'async', 'defer', 'formnovalidate',
  'inert', 'allowfullscreen', 'itemscope', 'nomodule']);
const BOOLEANISH = new Set(['contenteditable', 'draggable', 'spellcheck', 'value']);
const UNITLESS = new Set(['opacity', 'zIndex', 'flex', 'flexGrow', 'flexShrink', 'fontWeight', 'lineHeight', 'order', 'zoom',
  'gridRow', 'gridColumn', 'gridRowStart', 'gridRowEnd', 'gridColumnStart', 'gridColumnEnd', 'orphans', 'widows', 'aspectRatio',
  'columnCount', 'fillOpacity', 'strokeOpacity', 'strokeWidth', 'tabSize', 'animationIterationCount', 'flexPositive', 'scale']);

export function styleToString(style) {
  if (!style || typeof style !== 'object') return style == null ? '' : String(style);
  let out = '';
  for (const key of Object.keys(style)) {
    const value = style[key];
    if (value == null || value === false || value === '') continue;
    const prop = key.startsWith('--') ? key : key.replace(/^ms([A-Z])/, '-ms-$1').replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    const v = typeof value === 'number' && value !== 0 && !UNITLESS.has(key) && !key.startsWith('--') ? `${value}px` : String(value);
    out += `${prop}:${v};`;
  }
  return out;
}

const HREF_SKIP = /^\/(api|uploads|static|private_storage)\b/;
export function fixHref(value) {
  const v = String(value);
  if (/^\/(?!\/)/.test(v) && !HREF_SKIP.test(v)) return `#${v}`;
  return v;
}

export function attr(name, value) {
  if (value == null || typeof value === 'function') return new Html('');
  if (value === false) {
    if (name.startsWith('aria-') || name.startsWith('data-') || BOOLEANISH.has(name)) return new Html(` ${name}="false"`);
    return new Html('');
  }
  if (value === true) {
    if (BOOL_ATTRS.has(name)) return new Html(` ${name}`);
    return new Html(` ${name}="true"`);
  }
  let v = value;
  if (name === 'style') v = styleToString(value);
  else if (name === 'href') v = fixHref(value);
  else if (name === 'class' && Array.isArray(value)) v = value.filter(Boolean).join(' ');
  if (name === 'style' && !v) return new Html('');
  return new Html(` ${name}="${escapeHtml(v)}"`);
}

/* Eventos: los manejadores se registran por render y se despachan por delegación. */
let handlers = new Map();
let handlerSeq = 0;
export function on(type, fn) {
  if (typeof fn !== 'function') return new Html('');
  handlerSeq += 1;
  handlers.set(handlerSeq, fn);
  return new Html(` data-on-${type}="${handlerSeq}"`);
}

let pendingRefs = new Map();
let refSeq = 0;
export function ref(r) {
  if (!r) return new Html('');
  refSeq += 1;
  pendingRefs.set(refSeq, r);
  return new Html(` data-ref="${refSeq}"`);
}

const PROP_TO_ATTR = {
  className: 'class', htmlFor: 'for', tabIndex: 'tabindex', readOnly: 'readonly', maxLength: 'maxlength', minLength: 'minlength',
  autoComplete: 'autocomplete', autoFocus: 'autofocus', colSpan: 'colspan', rowSpan: 'rowspan', inputMode: 'inputmode',
  srcSet: 'srcset', crossOrigin: 'crossorigin', playsInline: 'playsinline', autoPlay: 'autoplay', contentEditable: 'contenteditable',
  spellCheck: 'spellcheck', noValidate: 'novalidate', encType: 'enctype', dateTime: 'datetime', referrerPolicy: 'referrerpolicy',
  strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin', fillRule: 'fill-rule', clipRule: 'clip-rule',
  strokeDasharray: 'stroke-dasharray', strokeDashoffset: 'stroke-dashoffset', strokeMiterlimit: 'stroke-miterlimit', stopColor: 'stop-color',
  stopOpacity: 'stop-opacity', fillOpacity: 'fill-opacity', strokeOpacity: 'stroke-opacity', textAnchor: 'text-anchor', xlinkHref: 'xlink:href',
};
export const EVENT_PROPS = {
  onClick: 'click', onDoubleClick: 'dblclick', onChange: 'change', onInput: 'input', onSubmit: 'submit', onKeyDown: 'keydown',
  onKeyUp: 'keyup', onKeyPress: 'keypress', onFocus: 'focusin', onBlur: 'focusout', onMouseDown: 'mousedown', onMouseUp: 'mouseup',
  onMouseEnter: 'mouseenter', onMouseLeave: 'mouseleave', onMouseOver: 'mouseover', onMouseOut: 'mouseout', onMouseMove: 'mousemove',
  onDragOver: 'dragover', onDragEnter: 'dragenter', onDragLeave: 'dragleave', onDrop: 'drop', onDragStart: 'dragstart', onDragEnd: 'dragend',
  onLoad: 'load', onError: 'error', onScroll: 'scroll', onPaste: 'paste', onContextMenu: 'contextmenu', onTouchStart: 'touchstart',
  onTouchEnd: 'touchend', onPointerDown: 'pointerdown', onPointerUp: 'pointerup', onWheel: 'wheel', onEnded: 'ended', onPlay: 'play',
  onPause: 'pause', onTimeUpdate: 'timeupdate', onLoadedMetadata: 'loadedmetadata', onToggle: 'toggle', onAnimationEnd: 'animationend',
};

export function propsToAttrs(props, skip = []) {
  let out = '';
  if (!props) return new Html('');
  for (const key of Object.keys(props)) {
    if (key === 'children' || key === 'key' || key === 'as' || skip.includes(key)) continue;
    const value = props[key];
    if (key === 'ref') { out += ref(value).s; continue; }
    if (key === 'dangerouslySetInnerHTML') continue;
    if (EVENT_PROPS[key] || (/^on[A-Z]/.test(key) && typeof value === 'function')) {
      out += on(EVENT_PROPS[key] || key.slice(2).toLowerCase(), value).s;
      continue;
    }
    let name = PROP_TO_ATTR[key];
    if (!name) name = key.startsWith('aria-') || key.startsWith('data-') ? key : key.toLowerCase();
    if (key === 'defaultValue') { name = 'value'; out += ' data-uncontrolled'; }
    if (key === 'defaultChecked') { name = 'checked'; out += ' data-uncontrolled'; }
    out += attr(name, value).s;
  }
  return new Html(out);
}
export const spread = propsToAttrs;

/* ------------------------------------------------------------------ */
/* Componentes y hooks                                                 */
/* ------------------------------------------------------------------ */

let currentInstance = null;
let renderId = 0;
let pendingEffects = [];
const typeIds = new WeakMap();
let typeSeq = 0;
const typeId = (t) => {
  if (!typeIds.has(t)) { typeSeq += 1; typeIds.set(t, typeSeq); }
  return typeIds.get(t);
};

class Instance {
  constructor(type, parent) {
    this.type = type;
    this.parent = parent;
    this.hooks = [];
    this.children = new Map();
    this.counters = new Map();
    this.renderId = 0;
    this.provides = null;
    this.unmounted = false;
  }
}

export const Fragment = ({ children }) => children;

function renderInstance(inst, props) {
  const prev = currentInstance;
  currentInstance = inst;
  inst.hookIndex = 0;
  inst.counters = new Map();
  inst.renderId = renderId;
  try {
    const out = inst.type(props || {});
    return renderValue(out);
  } finally {
    currentInstance = prev;
  }
}

export function h(type, props, key) {
  if (type == null) throw new Error('Componente indefinido');
  if (typeof type === 'string') {
    // createElement('div', props)
    const p = props || {};
    const inner = p.dangerouslySetInnerHTML ? p.dangerouslySetInnerHTML.__html : renderValue(p.children);
    return new Html(`<${type}${propsToAttrs(p).s}>${inner}</${type}>`);
  }
  if (type.$$typeof === 'provider') {
    return h(type.component, props, key);
  }
  const parent = currentInstance;
  if (!parent) return new LazyChildren(() => h(type, props, key));
  const tid = typeId(type);
  let slot;
  if (key != null) slot = `${tid}:k:${key}`;
  else {
    const n = (parent.counters.get(tid) || 0) + 1;
    parent.counters.set(tid, n);
    slot = `${tid}:i:${n}`;
  }
  let inst = parent.children.get(slot);
  if (!inst || inst.type !== type) {
    inst = new Instance(type, parent);
    parent.children.set(slot, inst);
  }
  return new Html(renderInstance(inst, props));
}

/* createElement / JSX-like helpers usados por algunos módulos */
export function createElement(type, props, ...children) {
  const p = { ...(props || {}) };
  if (children.length) p.children = children.length === 1 ? children[0] : children;
  return h(type, p, p.key);
}
export const cloneElement = (el) => el;
export const isValidElement = (v) => v instanceof Html;
export const Children = {
  toArray: (c) => (Array.isArray(c) ? c : c == null ? [] : [c]),
  map: (c, fn) => Children.toArray(c).map(fn),
  count: (c) => Children.toArray(c).length,
};

function getHook(init) {
  const inst = currentInstance;
  if (!inst) throw new Error('Hook fuera de un componente');
  const i = inst.hookIndex;
  inst.hookIndex += 1;
  if (inst.hooks.length <= i) inst.hooks.push(init());
  return inst.hooks[i];
}

export function useState(initial) {
  const inst = currentInstance;
  const hook = getHook(() => ({ value: typeof initial === 'function' ? initial() : initial }));
  if (!hook.setter) {
    hook.setter = (next) => {
      const value = typeof next === 'function' ? next(hook.value) : next;
      if (Object.is(value, hook.value)) return;
      hook.value = value;
      if (!inst.unmounted) scheduleRender();
    };
  }
  return [hook.value, hook.setter];
}

export function useReducer(reducer, initialArg, init) {
  const [state, setState] = useState(() => (init ? init(initialArg) : initialArg));
  const hook = getHook(() => ({}));
  hook.reducer = reducer;
  if (!hook.dispatch) hook.dispatch = (action) => setState((s) => hook.reducer(s, action));
  return [state, hook.dispatch];
}

const depsChanged = (a, b) => !a || !b || a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));

export function useMemo(fn, deps) {
  const hook = getHook(() => ({ deps: undefined, value: undefined, init: false }));
  if (!hook.init || depsChanged(hook.deps, deps)) {
    hook.value = fn();
    hook.deps = deps;
    hook.init = true;
  }
  return hook.value;
}

export const useCallback = (fn, deps) => useMemo(() => fn, deps);

export function useRef(initial = null) {
  return getHook(() => ({ current: initial }));
}

function effectHook(fn, deps, layout) {
  const inst = currentInstance;
  const hook = getHook(() => ({ deps: undefined, cleanup: null, init: false }));
  if (!hook.init || depsChanged(hook.deps, deps)) {
    hook.init = true;
    hook.deps = deps;
    pendingEffects.push({ hook, fn, inst, layout });
  }
}
export const useEffect = (fn, deps) => effectHook(fn, deps, false);
export const useLayoutEffect = (fn, deps) => effectHook(fn, deps, true);
export const useInsertionEffect = useLayoutEffect;

let idSeq = 0;
export function useId() {
  const hook = getHook(() => { idSeq += 1; return { id: `:r${idSeq}:` }; });
  return hook.id;
}

export const useImperativeHandle = (r, fn, deps) => useLayoutEffect(() => { if (r) r.current = fn(); }, deps);
export const useDebugValue = () => {};
export const useTransition = () => [false, (fn) => fn()];
export const useDeferredValue = (v) => v;
export const useSyncExternalStore = (subscribe, getSnapshot) => {
  const [, force] = useState(0);
  useEffect(() => subscribe(() => force((n) => n + 1)), [subscribe]);
  return getSnapshot();
};

export function createContext(defaultValue) {
  const ctx = { _default: defaultValue };
  const Provider = ({ value, children }) => {
    const inst = currentInstance;
    if (!inst.provides) inst.provides = new Map();
    inst.provides.set(ctx, value);
    return children;
  };
  ctx.Provider = Provider;
  ctx.Consumer = ({ children }) => children(useContext(ctx));
  return ctx;
}

export function useContext(ctx) {
  let inst = currentInstance;
  while (inst) {
    if (inst.provides && inst.provides.has(ctx)) return inst.provides.get(ctx);
    inst = inst.parent;
  }
  return ctx._default;
}

export const memo = (Comp) => Comp;
export const forwardRef = (render) => (props) => render(props, props.ref);
export const StrictMode = ({ children }) => children;

/* React.lazy: carga el módulo y vuelve a dibujar cuando está listo */
let pendingLazy = 0;
export function lazy(loader) {
  let status = 'idle';
  let Comp = null;
  let promise = null;
  const Lazy = (props) => {
    if (status === 'done') return h(Comp, props);
    if (status === 'idle') {
      status = 'loading';
      pendingLazy += 1;
      promise = loader().then((mod) => {
        Comp = mod.default || mod;
        status = 'done';
      }).catch((err) => {
        status = 'error';
        // eslint-disable-next-line no-console
        console.error('[lazy] no se pudo cargar', err);
      }).finally(() => {
        pendingLazy -= 1;
        scheduleRender();
      });
    }
    if (status === 'error') return html`<div class="container py-5 text-center">No se pudo cargar esta pantalla.</div>`;
    return LazyFallback.current;
  };
  Lazy.preload = () => (promise || (Lazy({}), promise));
  return Lazy;
}
const LazyFallback = { current: '' };
export function Suspense({ fallback, children }) {
  const before = LazyFallback.current;
  LazyFallback.current = fallback;
  try {
    return html`${children}`;
  } finally {
    LazyFallback.current = before;
  }
}

/* ------------------------------------------------------------------ */
/* Raíz, render y morph                                               */
/* ------------------------------------------------------------------ */

let rootEl = null;
let portalEl = null;
let portalChunks = [];

/* Contenido que va directo al <body> (modales), como createPortal. */
export function portal(content) {
  portalChunks.push(renderValue(content));
  return new Html('');
}
export const createPortal = (content) => portal(content);
let rootInstance = null;
let rootComponent = null;
let scheduled = false;
let rendering = false;

export function scheduleRender() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    if (rendering) { scheduled = false; scheduleRender(); return; }
    flushRender();
  });
}

/* Fuerza un render ahora (lo usa el router al cambiar de ruta). */
export function flushRender() {
  scheduled = false;
  if (!rootEl || rendering) return;
  rendering = true;
  try {
    renderRoot();
  } finally {
    rendering = false;
  }
}

function unmount(inst) {
  inst.unmounted = true;
  for (const child of inst.children.values()) unmount(child);
  for (const hook of inst.hooks) {
    if (hook && typeof hook.cleanup === 'function') {
      try { hook.cleanup(); } catch (e) { console.error(e); }
    }
  }
}

function sweep(inst) {
  for (const [slot, child] of inst.children) {
    if (child.renderId !== renderId) {
      unmount(child);
      inst.children.delete(slot);
    } else sweep(child);
  }
}

let lastRefs = new Set();

function renderRoot() {
  renderId += 1;
  handlers = new Map();
  pendingRefs = new Map();
  pendingEffects = [];
  portalChunks = [];
  const markup = renderInstance(rootInstance, {});
  sweep(rootInstance);
  const tpl = document.createElement('template');
  tpl.innerHTML = markup;
  morphChildren(rootEl, tpl.content);
  syncFormValues(rootEl);
  const ptpl = document.createElement('template');
  ptpl.innerHTML = portalChunks.join('');
  morphChildren(portalEl, ptpl.content);
  syncFormValues(portalEl);
  // refs
  const nowRefs = new Set();
  [...rootEl.querySelectorAll('[data-ref]'), ...portalEl.querySelectorAll('[data-ref]')].forEach((el) => {
    const r = pendingRefs.get(Number(el.getAttribute('data-ref')));
    if (!r) return;
    nowRefs.add(r);
    if (typeof r === 'function') r(el);
    else r.current = el;
  });
  for (const r of lastRefs) {
    if (!nowRefs.has(r)) {
      if (typeof r === 'function') r(null);
      else if (r.current && !r.current.isConnected) r.current = null;
    }
  }
  lastRefs = nowRefs;
  // efectos: primero layout, después el resto
  const effects = pendingEffects;
  pendingEffects = [];
  const run = ({ hook, fn, inst }) => {
    if (inst.unmounted) return;
    if (typeof hook.cleanup === 'function') {
      try { hook.cleanup(); } catch (e) { console.error(e); }
    }
    try {
      const c = fn();
      hook.cleanup = typeof c === 'function' ? c : null;
    } catch (e) {
      console.error('[efecto]', e);
    }
  };
  effects.filter((e) => e.layout).forEach(run);
  effects.filter((e) => !e.layout).forEach(run);
}

function getKey(node) {
  return node.nodeType === 1 ? node.getAttribute('data-key') : null;
}

function sameNode(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  if (a.nodeName !== b.nodeName) return false;
  if (a.nodeName === 'INPUT' && (a.getAttribute('type') || 'text') !== (b.getAttribute('type') || 'text')) return false;
  return true;
}

// Atributos que pone una librería y que el código no declara (React no los toca): Chart.js fija el tamaño del canvas.
const KEEP_UNDECLARED = { CANVAS: new Set(['width', 'height', 'style']) };
function morphAttrs(from, to) {
  const toAttrs = to.attributes;
  for (let i = 0; i < toAttrs.length; i += 1) {
    const { name, value } = toAttrs[i];
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  const keep = KEEP_UNDECLARED[from.nodeName];
  const fromAttrs = from.attributes;
  for (let i = fromAttrs.length - 1; i >= 0; i -= 1) {
    const { name } = fromAttrs[i];
    if (!to.hasAttribute(name) && !(keep && keep.has(name))) from.removeAttribute(name);
  }
}

function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  // Elementos que el código manipula a mano (p. ej. canvas de gráficos): se respetan.
  if (from.hasAttribute('data-keep') && to.hasAttribute('data-keep')) {
    morphAttrs(from, to);
    return;
  }
  const wasUncontrolled = from.hasAttribute('data-uncontrolled');
  if (wasUncontrolled) {
    // No pisar lo que el usuario escribió en campos no controlados
    const v = from.value; const c = from.checked;
    morphAttrs(from, to);
    if (from.nodeName === 'INPUT' || from.nodeName === 'TEXTAREA') { from.value = v; from.checked = c; }
  } else {
    morphAttrs(from, to);
  }
  if (from.nodeName === 'TEXTAREA') {
    if (!to.hasAttribute('value') && !wasUncontrolled) {
      const t = to.textContent;
      if (from.defaultValue !== t) from.defaultValue = t;
    }
    return;
  }
  // Editor con contenteditable sin hijos declarados: como en React, se respeta lo que escribió el usuario o puso el código.
  if (!to.firstChild && from.hasAttribute('contenteditable') && from.getAttribute('contenteditable') !== 'false') return;
  morphChildren(from, to);
  if (from.nodeName === 'INPUT' && !wasUncontrolled) {
    const type = from.type;
    if (type === 'checkbox' || type === 'radio') {
      const c = to.hasAttribute('checked');
      if (from.checked !== c) from.checked = c;
    } else if (to.hasAttribute('value') && type !== 'file') {
      const v = to.getAttribute('value');
      if (from.value !== v) from.value = v;
    }
  }
}

function morphChildren(fromParent, toParent) {
  const toNodes = Array.from(toParent.childNodes);
  const keyed = new Map();
  for (let c = fromParent.firstChild; c; c = c.nextSibling) {
    const k = getKey(c);
    if (k != null) keyed.set(k, c);
  }
  let cursor = fromParent.firstChild;
  for (const toNode of toNodes) {
    const key = getKey(toNode);
    let match = null;
    if (key != null) {
      const cand = keyed.get(key);
      if (cand && sameNode(cand, toNode)) match = cand;
    } else if (cursor && getKey(cursor) == null && sameNode(cursor, toNode)) {
      match = cursor;
    } else if (cursor && cursor.nextSibling && getKey(cursor) == null && getKey(cursor.nextSibling) == null
      && sameNode(cursor.nextSibling, toNode) && !sameNode(cursor, toNode)) {
      const drop = cursor;
      cursor = cursor.nextSibling;
      fromParent.removeChild(drop);
      match = cursor;
    }
    if (match) {
      if (key != null) keyed.delete(key);
      if (match === cursor) cursor = cursor.nextSibling;
      else fromParent.insertBefore(match, cursor);
      morphNode(match, toNode);
    } else {
      fromParent.insertBefore(toNode, cursor);
    }
  }
  while (cursor) {
    const next = cursor.nextSibling;
    if (getKey(cursor) == null || keyed.has(getKey(cursor))) fromParent.removeChild(cursor);
    cursor = next;
  }
  for (const leftover of keyed.values()) if (leftover.parentNode === fromParent) fromParent.removeChild(leftover);
}

function syncFormValues(root) {
  root.querySelectorAll('select[value], textarea[value]').forEach((el) => {
    if (el.hasAttribute('data-uncontrolled') && el.dataset.synced) return;
    const v = el.getAttribute('value');
    if (el.nodeName === 'SELECT' && el.multiple) return;
    if (el.value !== v) el.value = v;
    el.dataset.synced = '1';
  });
  root.querySelectorAll('select[multiple][value]').forEach((el) => {
    let vals = [];
    try { vals = JSON.parse(el.getAttribute('value')); } catch { vals = String(el.getAttribute('value')).split(','); }
    Array.from(el.options).forEach((o) => { o.selected = vals.map(String).includes(o.value); });
  });
}

/* ------------------------------------------------------------------ */
/* Delegación de eventos                                               */
/* ------------------------------------------------------------------ */

const BUBBLING = ['click', 'dblclick', 'input', 'change', 'submit', 'reset', 'keydown', 'keyup', 'keypress', 'focusin', 'focusout',
  'mousedown', 'mouseup', 'mouseover', 'mouseout', 'mousemove', 'contextmenu', 'pointerdown', 'pointerup', 'pointermove',
  'touchstart', 'touchend', 'touchmove', 'dragstart', 'dragend', 'dragover', 'dragenter', 'dragleave', 'drop', 'paste', 'copy',
  'cut', 'wheel', 'animationend', 'transitionend', 'compositionend', 'select'];
const DIRECT = ['load', 'error', 'scroll', 'mouseenter', 'mouseleave', 'play', 'pause', 'ended', 'timeupdate', 'loadedmetadata',
  'loadeddata', 'canplay', 'seeked', 'volumechange', 'toggle', 'invalid'];

const TEXT_LIKE_SKIP = new Set(['checkbox', 'radio', 'file', 'submit', 'button', 'reset', 'image']);
const isTextLike = (el) => el.nodeName === 'TEXTAREA' || (el.nodeName === 'INPUT' && !TEXT_LIKE_SKIP.has(el.type));

function wrapEvent(e, getCurrent, state) {
  return new Proxy(e, {
    get(target, prop) {
      if (prop === 'currentTarget') return getCurrent();
      if (prop === 'nativeEvent') return target;
      if (prop === 'persist') return () => {};
      if (prop === 'isPropagationStopped') return () => state.stopped;
      if (prop === 'isDefaultPrevented') return () => target.defaultPrevented;
      if (prop === 'stopPropagation') return () => { state.stopped = true; target.stopPropagation(); };
      const v = target[prop];
      return typeof v === 'function' ? v.bind(target) : v;
    },
  });
}

function callHandler(id, e, el, state) {
  const fn = handlers.get(Number(id));
  if (!fn) return;
  try {
    fn(wrapEvent(e, () => el, state));
  } catch (err) {
    console.error('[evento]', err);
  }
}

function dispatchBubbling(e) {
  const state = { stopped: false };
  const container = e.currentTarget;
  let node = e.target;
  const type = e.type;
  while (node && node !== container.parentNode && !state.stopped) {
    if (node.nodeType === 1) {
      const own = node.getAttribute(`data-on-${type}`);
      if (type === 'change') {
        if (own && !isTextLike(node)) callHandler(own, e, node, state);
      } else {
        if (own) callHandler(own, e, node, state);
        if (type === 'input' && node === e.target && isTextLike(node)) {
          const ch = node.getAttribute('data-on-change');
          if (ch) callHandler(ch, e, node, state);
        }
      }
    }
    node = node.parentNode;
  }
}

function dispatchDirect(e) {
  const el = e.target;
  if (!el || el.nodeType !== 1 || !e.currentTarget.contains(el)) return;
  const id = el.getAttribute(`data-on-${e.type}`);
  if (id) callHandler(id, e, el, { stopped: false });
}

export function createRoot(container) {
  return {
    render(Component) {
      rootEl = container;
      rootComponent = typeof Component === 'function' ? Component : () => Component;
      rootInstance = new Instance(rootComponent, null);
      portalEl = document.getElementById('portal-root');
      if (!portalEl) {
        portalEl = document.createElement('div');
        portalEl.id = 'portal-root';
        document.body.appendChild(portalEl);
      }
      [container, portalEl].forEach((c) => {
        BUBBLING.forEach((t) => c.addEventListener(t, dispatchBubbling));
        DIRECT.forEach((t) => c.addEventListener(t, dispatchDirect, true));
      });
      flushRender();
    },
  };
}

export default {
  createElement, Fragment, useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, useContext, createContext,
  useReducer, useId, memo, forwardRef, lazy, Suspense, StrictMode, Children, isValidElement, cloneElement,
};
