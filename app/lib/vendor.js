/* Librerías de terceros: se cargan como <script> en index.html (Chart.js, DOMPurify) o a pedido (html2pdf). */
export const Chart = window.Chart;
export const DOMPurify = window.DOMPurify;

let html2pdfPromise = null;
export function loadHtml2pdf() {
  if (window.html2pdf) return Promise.resolve(window.html2pdf);
  if (!html2pdfPromise) {
    html2pdfPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/js/html2pdf.bundle.min.js';
      s.onload = () => resolve(window.html2pdf);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return html2pdfPromise;
}
export const html2pdf = (...args) => window.html2pdf(...args);

export function classNames(...args) {
  const out = [];
  args.forEach((a) => {
    if (!a) return;
    if (typeof a === 'string' || typeof a === 'number') out.push(a);
    else if (Array.isArray(a)) out.push(classNames(...a));
    else if (typeof a === 'object') Object.keys(a).forEach((k) => { if (a[k]) out.push(k); });
  });
  return out.filter(Boolean).join(' ');
}

const any = () => {};
any.isRequired = any;
export const PropTypes = new Proxy({}, { get: () => Object.assign(() => any, { isRequired: any }) });
['string', 'number', 'bool', 'func', 'object', 'array', 'node', 'element', 'any', 'symbol', 'elementType'].forEach((k) => {
  // acceso directo: PropTypes.string.isRequired
});
