/*
 * Equivalentes de los componentes de react-bootstrap que usa el sitio.
 * Generan el mismo HTML y las mismas clases de Bootstrap 5.
 */
import {
  html, h, attr, on, propsToAttrs, createContext, useContext, useEffect, useRef, portal,
} from './runtime.js';

const cx = (...parts) => parts.flat().filter(Boolean).join(' ');
const omit = (obj, keys) => {
  const out = {};
  Object.keys(obj).forEach((k) => { if (!keys.includes(k)) out[k] = obj[k]; });
  return out;
};

function el(tag, cls, rest, children) {
  const c = cls ? ` class="${cls}"` : '';
  return html([`<${tag}${c}`, '>', `</${tag}>`], propsToAttrs(rest), children);
}

/* ---------------- Button ---------------- */
export function Button(props) {
  const { variant = 'primary', size, active, disabled, className, children, as, href, type, ...rest } = props;
  const cls = cx(className, 'btn', variant && `btn-${variant}`, size && `btn-${size}`, active && 'active', href && disabled && 'disabled');
  if (href || as === 'a') {
    return html`<a role="button"${attr('href', href)} class="${cls}"${attr('aria-disabled', disabled || undefined)}${propsToAttrs(rest)}>${children}</a>`;
  }
  if (typeof as === 'function') return h(as, { ...rest, className: cls, disabled, children });
  const tag = as || 'button';
  return html([`<${tag} type="${type || 'button'}" class="${cls}"`, '', '>', `</${tag}>`], attr('disabled', disabled), propsToAttrs(rest), children);
}

/* ---------------- Badge ---------------- */
export function Badge(props) {
  const { bg = 'primary', pill, text, className, children, as, ...rest } = props;
  return el(as || 'span', cx(className, 'badge', pill && 'rounded-pill', text && `text-${text}`, bg && `bg-${bg}`), rest, children);
}

/* ---------------- Spinner ---------------- */
export function Spinner(props) {
  const { animation = 'border', size, variant, className, children, as, role = 'status', ...rest } = props;
  const p = `spinner-${animation}`;
  return el(as || 'div', cx(className, p, size && `${p}-${size}`, variant && `text-${variant}`), { role, ...rest }, children);
}

/* ---------------- Table ---------------- */
export function Table(props) {
  const { striped, bordered, borderless, hover, size, variant, responsive, className, children, ...rest } = props;
  const cls = cx(className, 'table', variant && `table-${variant}`, size && `table-${size}`,
    striped && (typeof striped === 'string' ? `table-striped-${striped}` : 'table-striped'),
    bordered && 'table-bordered', borderless && 'table-borderless', hover && 'table-hover');
  const table = el('table', cls, rest, children);
  if (!responsive) return table;
  const rcls = typeof responsive === 'string' ? `table-responsive-${responsive}` : 'table-responsive';
  return html`<div class="${rcls}">${table}</div>`;
}

/* ---------------- Form ---------------- */
const FormCtx = createContext({});

function FormRoot(props) {
  const { className, children, validated, as, ...rest } = props;
  return el(as || 'form', cx(className, validated && 'was-validated'), rest, children);
}
function FormGroup(props) {
  const { controlId, className, children, as, ...rest } = props;
  return h(FormCtx.Provider, { value: { controlId }, children: el(as || 'div', cx(className), rest, children) });
}
function FormLabel(props) {
  const { className, children, column, visuallyHidden, htmlFor, ...rest } = props;
  const { controlId } = useContext(FormCtx) || {};
  const colCls = column ? cx('col-form-label', column === 'sm' || column === 'lg' ? `col-form-label-${column}` : '') : '';
  return html`<label class="${cx(className, column ? colCls : 'form-label', visuallyHidden && 'visually-hidden')}"${attr('for', htmlFor || controlId)}${propsToAttrs(rest)}>${children}</label>`;
}
function FormControl(props) {
  const { className, as, size, plaintext, isValid, isInvalid, type, id, children, readOnly, htmlSize, ...rest } = props;
  const { controlId } = useContext(FormCtx) || {};
  const cls = cx(className, plaintext ? 'form-control-plaintext' : 'form-control', size && `form-control-${size}`,
    type === 'color' && 'form-control-color', isValid && 'is-valid', isInvalid && 'is-invalid');
  const common = html`${attr('id', id || controlId)}${attr('readonly', readOnly || plaintext)}${attr('size', htmlSize)}${propsToAttrs(rest)}`;
  if (as === 'textarea') return html`<textarea class="${cls}"${common}>${children}</textarea>`;
  if (as === 'select') return html`<select class="${cls}"${common}>${children}</select>`;
  return html`<input${attr('type', type)} class="${cls}"${common}>`;
}
function FormSelect(props) {
  const { className, size, isValid, isInvalid, id, children, htmlSize, ...rest } = props;
  const { controlId } = useContext(FormCtx) || {};
  const cls = cx(className, 'form-select', size && `form-select-${size}`, isValid && 'is-valid', isInvalid && 'is-invalid');
  return html`<select class="${cls}"${attr('id', id || controlId)}${attr('size', htmlSize)}${propsToAttrs(rest)}>${children}</select>`;
}
function FormText(props) {
  const { className, muted, children, as, ...rest } = props;
  return el(as || 'small', cx(className, 'form-text', muted && 'text-muted'), rest, children);
}
function FormCheck(props) {
  const {
    type = 'checkbox', label, inline, reverse, id, className, style, children, isValid, isInvalid, disabled, title, feedback, ...rest
  } = props;
  const { controlId } = useContext(FormCtx) || {};
  const inputId = id || controlId;
  const hasLabel = label != null && label !== false && label !== '';
  const inputType = type === 'switch' ? 'checkbox' : type;
  const input = html`<input type="${inputType}"${attr('id', inputId)} class="${cx('form-check-input', isValid && 'is-valid', isInvalid && 'is-invalid')}"${attr('disabled', disabled)}${propsToAttrs(rest)}>`;
  const wrapCls = cx(className, hasLabel && 'form-check', inline && 'form-check-inline', reverse && 'form-check-reverse', type === 'switch' && 'form-switch');
  return html`<div${attr('style', style)}${attr('class', wrapCls || null)}>${children || html`${input}${hasLabel ? html`<label${attr('title', title)} class="form-check-label"${attr('for', inputId)}>${label}</label>` : ''}`}</div>`;
}
function FormCheckInput(props) {
  const { className, type = 'checkbox', isValid, isInvalid, ...rest } = props;
  return html`<input type="${type}" class="${cx(className, 'form-check-input', isValid && 'is-valid', isInvalid && 'is-invalid')}"${propsToAttrs(rest)}>`;
}
function FormCheckLabel(props) {
  const { className, children, htmlFor, ...rest } = props;
  return html`<label class="${cx(className, 'form-check-label')}"${attr('for', htmlFor)}${propsToAttrs(rest)}>${children}</label>`;
}
function FormFloating(props) {
  const { className, children, ...rest } = props;
  return el('div', cx(className, 'form-floating'), rest, children);
}
function FormControlFeedback(props) {
  const { className, type = 'valid', tooltip, children, ...rest } = props;
  return el('div', cx(className, `${type}-${tooltip ? 'tooltip' : 'feedback'}`), rest, children);
}
FormControl.Feedback = FormControlFeedback;
FormCheck.Input = FormCheckInput;
FormCheck.Label = FormCheckLabel;
export const Form = Object.assign(FormRoot, {
  Group: FormGroup, Label: FormLabel, Control: FormControl, Select: FormSelect, Text: FormText, Check: FormCheck, Floating: FormFloating,
});

/* ---------------- InputGroup ---------------- */
function InputGroupRoot(props) {
  const { className, size, hasValidation, children, ...rest } = props;
  return el('div', cx(className, 'input-group', size && `input-group-${size}`, hasValidation && 'has-validation'), rest, children);
}
const InputGroupText = (props) => {
  const { className, children, ...rest } = props;
  return el('span', cx(className, 'input-group-text'), rest, children);
};
export const InputGroup = Object.assign(InputGroupRoot, { Text: InputGroupText });

/* ---------------- Card ---------------- */
const simple = (tag, base) => (props = {}) => {
  const { className, children, as, ...rest } = props;
  return el(as || tag, cx(className, base), rest, children);
};
function CardRoot(props) {
  const { className, bg, text, border, body, children, as, ...rest } = props;
  const inner = body ? html`<div class="card-body">${children}</div>` : children;
  return el(as || 'div', cx(className, 'card', bg && `bg-${bg}`, text && `text-${text}`, border && `border-${border}`), rest, inner);
}
function CardImg(props) {
  const { className, variant, ...rest } = props;
  return html`<img class="${cx(className, variant ? `card-img-${variant}` : 'card-img')}"${propsToAttrs(rest)}>`;
}
export const Card = Object.assign(CardRoot, {
  Body: simple('div', 'card-body'), Header: simple('div', 'card-header'), Footer: simple('div', 'card-footer'),
  Title: simple('div', 'card-title h5'), Subtitle: simple('div', 'card-subtitle h6'), Text: simple('p', 'card-text'),
  Img: CardImg, Link: simple('a', 'card-link'),
});

/* ---------------- Stack / Row / Col / Container ---------------- */
export function Stack(props) {
  const { direction, gap, className, children, as, ...rest } = props;
  return el(as || 'div', cx(className, direction === 'horizontal' ? 'hstack' : 'vstack', gap != null && `gap-${gap}`), rest, children);
}
export function Container(props) {
  const { fluid, className, children, as, ...rest } = props;
  return el(as || 'div', cx(className, fluid ? (typeof fluid === 'string' ? `container-${fluid}` : 'container-fluid') : 'container'), rest, children);
}
const BP = ['xxl', 'xl', 'lg', 'md', 'sm', 'xs'];
export function Row(props) {
  const { className, children, as, ...rest } = props;
  const cls = [];
  const r = { ...rest };
  BP.forEach((b) => {
    if (r[b] != null) {
      const v = r[b];
      cls.push(b === 'xs' ? `row-cols-${v}` : `row-cols-${b}-${v}`);
      delete r[b];
    }
  });
  return el(as || 'div', cx(className, 'row', cls), r, children);
}
export function Col(props) {
  const { className, children, as, ...rest } = props;
  const spans = [];
  const r = { ...rest };
  BP.forEach((b) => {
    if (r[b] == null) return;
    const v = r[b];
    delete r[b];
    const infix = b === 'xs' ? '' : `-${b}`;
    if (typeof v === 'object') {
      if (v.span != null) spans.push(v.span === true ? `col${infix}` : `col${infix}-${v.span}`);
      if (v.offset != null) spans.push(`offset${infix}-${v.offset}`);
      if (v.order != null) spans.push(`order${infix}-${v.order}`);
    } else spans.push(v === true ? `col${infix}` : `col${infix}-${v}`);
  });
  return el(as || 'div', cx(className, spans.length ? spans : 'col'), r, children);
}

/* ---------------- Image ---------------- */
export function Image(props) {
  const { fluid, rounded, roundedCircle, thumbnail, className, ...rest } = props;
  return html`<img class="${cx(className, fluid && 'img-fluid', rounded && 'rounded', roundedCircle && 'rounded-circle', thumbnail && 'img-thumbnail')}"${propsToAttrs(rest)}>`;
}

/* ---------------- Placeholder ---------------- */
export function Placeholder(props) {
  const { animation, bg, size, xs, className, children, as, ...rest } = props;
  if (animation) {
    return el(as || 'span', cx(className, `placeholder-${animation}`), rest, children);
  }
  return el(as || 'span', cx(className, 'placeholder', xs != null && `col-${xs}`, size && `placeholder-${size}`, bg && `bg-${bg}`), rest, children);
}

/* ---------------- Alert ---------------- */
export function Alert(props) {
  const { variant = 'primary', dismissible, onClose, show = true, className, children, closeLabel = 'Close alert', transition, ...rest } = props;
  if (!show) return '';
  return html`<div role="alert" class="${cx('fade', className, 'alert', variant && `alert-${variant}`, dismissible && 'alert-dismissible', 'show')}"${propsToAttrs(rest)}>${dismissible ? html`<button type="button" class="btn-close" aria-label="${closeLabel}"${on('click', (e) => onClose && onClose(e))}></button>` : ''}${children}</div>`;
}
Alert.Heading = simple('div', 'alert-heading h4');
Alert.Link = simple('a', 'alert-link');

/* ---------------- Nav ---------------- */
const NavCtx = createContext(null);
function NavRoot(props) {
  const { variant, fill, justify, activeKey, onSelect, className, children, as, defaultActiveKey, navbar, ...rest } = props;
  const cls = cx(className, 'nav', variant && `nav-${variant}`, fill && 'nav-fill', justify && 'nav-justified');
  const role = variant === 'tabs' || variant === 'pills' ? (rest.role || undefined) : undefined;
  return h(NavCtx.Provider, {
    value: { activeKey: activeKey ?? defaultActiveKey, onSelect },
    children: el(as || 'div', cls, { role, ...omit(rest, ['role']) }, children),
  });
}
function NavItem(props) {
  const { className, children, as, ...rest } = props;
  return el(as || 'div', cx(className, 'nav-item'), rest, children);
}
function NavLink(props) {
  const { eventKey, href, active, disabled, className, children, onClick, as, ...rest } = props;
  const ctx = useContext(NavCtx) || {};
  const key = eventKey ?? href;
  const isActive = active ?? (key != null && ctx.activeKey != null && String(ctx.activeKey) === String(key));
  const handle = (e) => {
    if (!href || href === '#') e.preventDefault();
    if (disabled) return;
    if (onClick) onClick(e);
    if (ctx.onSelect && key != null) ctx.onSelect(String(key), e);
  };
  return html`<a${attr('href', href || '#')}${href ? '' : html` role="button"`}${attr('data-rr-ui-event-key', key != null ? String(key) : undefined)} class="${cx(className, 'nav-link', isActive && 'active', disabled && 'disabled')}"${attr('tabindex', disabled ? -1 : undefined)}${propsToAttrs(rest)}${on('click', handle)}>${children}</a>`;
}
export const Nav = Object.assign(NavRoot, { Item: NavItem, Link: NavLink });

/* ---------------- Modal ---------------- */
const ModalCtx = createContext(null);
function ModalRoot(props) {
  const {
    show, onHide, size, centered, scrollable, fullscreen, backdrop = true, keyboard = true, className, dialogClassName,
    contentClassName, backdropClassName, children, animation, onShow, onExited, onEntered, enforceFocus, restoreFocus, autoFocus,
    'aria-labelledby': labelledBy, ...rest
  } = props;
  const wasShown = useRef(false);
  useEffect(() => {
    if (!show) return undefined;
    document.body.classList.add('modal-open');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!wasShown.current && onShow) onShow();
    wasShown.current = true;
    const onKey = (e) => { if (e.key === 'Escape' && keyboard && backdrop !== 'static' && onHide) onHide(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      document.body.style.overflow = prevOverflow;
      if (onExited) onExited();
    };
  }, [show]);
  if (!show) return '';
  const dialogCls = cx(dialogClassName, 'modal-dialog', size && `modal-${size}`, centered && 'modal-dialog-centered',
    scrollable && 'modal-dialog-scrollable', fullscreen && (fullscreen === true ? 'modal-fullscreen' : `modal-fullscreen-${fullscreen}-down`));
  const onBackdropClick = (e) => {
    if (e.target !== e.currentTarget) return;
    if (backdrop === 'static') return;
    if (onHide) onHide();
  };
  return portal(html`${backdrop ? html`<div class="${cx('fade', backdropClassName, 'modal-backdrop', 'show')}"></div>` : ''}<div role="dialog" aria-modal="true"${attr('aria-labelledby', labelledBy)} class="${cx('fade', className, 'modal', 'show')}" tabindex="-1" style="display: block;"${propsToAttrs(rest)}${on('click', onBackdropClick)}><div class="${dialogCls}"><div class="${cx(contentClassName, 'modal-content')}">${h(ModalCtx.Provider, { value: { onHide }, children })}</div></div></div>`);
}
function ModalHeader(props) {
  const { closeButton, closeLabel = 'Close', closeVariant, className, children, onHide, ...rest } = props;
  const ctx = useContext(ModalCtx) || {};
  const close = () => { if (onHide) onHide(); else if (ctx.onHide) ctx.onHide(); };
  return el('div', cx(className, 'modal-header'), rest, html`${children}${closeButton ? html`<button type="button" class="${cx('btn-close', closeVariant && `btn-close-${closeVariant}`)}" aria-label="${closeLabel}"${on('click', close)}></button>` : ''}`);
}
export const Modal = Object.assign(ModalRoot, {
  Header: ModalHeader, Title: simple('div', 'modal-title h4'), Body: simple('div', 'modal-body'), Footer: simple('div', 'modal-footer'),
  Dialog: simple('div', 'modal-dialog'),
});

/* ---------------- Toast ---------------- */
const ToastCtx = createContext(null);
function ToastRoot(props) {
  const { show = true, onClose, autohide, delay = 5000, bg, className, children, animation, ...rest } = props;
  useEffect(() => {
    if (!show || !autohide) return undefined;
    const t = setTimeout(() => onClose && onClose(), delay);
    return () => clearTimeout(t);
  }, [show, autohide, delay]);
  if (!show) return '';
  return h(ToastCtx.Provider, {
    value: { onClose },
    children: html`<div role="alert" aria-live="assertive" aria-atomic="true" class="${cx('fade', className, 'toast', 'show', bg && `bg-${bg}`)}"${propsToAttrs(rest)}>${children}</div>`,
  });
}
function ToastHeader(props) {
  const { closeButton = true, closeLabel = 'Close', className, children, ...rest } = props;
  const ctx = useContext(ToastCtx) || {};
  return el('div', cx(className, 'toast-header'), rest, html`${children}${closeButton ? html`<button type="button" class="btn-close" aria-label="${closeLabel}" data-dismiss="toast"${on('click', (e) => ctx.onClose && ctx.onClose(e))}></button>` : ''}`);
}
export const Toast = Object.assign(ToastRoot, { Header: ToastHeader, Body: simple('div', 'toast-body') });
export function ToastContainer(props) {
  const { position, containerPosition, className, children, ...rest } = props;
  const pos = {
    'top-start': 'top-0 start-0', 'top-center': 'top-0 start-50 translate-middle-x', 'top-end': 'top-0 end-0',
    'middle-start': 'top-50 start-0 translate-middle-y', 'middle-center': 'top-50 start-50 translate-middle',
    'middle-end': 'top-50 end-0 translate-middle-y', 'bottom-start': 'bottom-0 start-0',
    'bottom-center': 'bottom-0 start-50 translate-middle-x', 'bottom-end': 'bottom-0 end-0',
  }[position] || '';
  return el('div', cx('toast-container', className, pos && `position-${containerPosition || 'absolute'}`, pos), rest, children);
}

/* ---------------- Dropdown (mínimo) ---------------- */
export const Dropdown = Object.assign(simple('div', 'dropdown'), {
  Toggle: (props) => Button({ ...props, className: cx(props.className, 'dropdown-toggle') }),
  Menu: simple('div', 'dropdown-menu'),
  Item: (props) => { const { className, children, onClick, href, ...rest } = props; return html`<a class="${cx(className, 'dropdown-item')}"${attr('href', href || '#')}${propsToAttrs(rest)}${on('click', (e) => { if (!href) e.preventDefault(); if (onClick) onClick(e); })}>${children}</a>`; },
  Divider: () => html`<hr class="dropdown-divider" role="separator">`,
});

/* ---------------- Accordion (mínimo) ---------------- */
export const Accordion = Object.assign(simple('div', 'accordion'), {
  Item: simple('div', 'accordion-item'),
  Header: (props) => { const { className, children, ...rest } = props; return html`<h2 class="${cx(className, 'accordion-header')}"${propsToAttrs(rest)}><button type="button" class="accordion-button">${children}</button></h2>`; },
  Body: (props) => { const { className, children, ...rest } = props; return html`<div class="accordion-collapse collapse show"><div class="${cx(className, 'accordion-body')}"${propsToAttrs(rest)}>${children}</div></div>`; },
});

