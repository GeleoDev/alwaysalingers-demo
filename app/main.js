/*
 * Punto de entrada (equivale a src/index.js del sitio original).
 * 1) carga los datos de ejemplo, 2) conecta el servidor simulado, 3) dibuja la app.
 */
import { createRoot } from './lib/runtime.js';
import { loadDemoData } from './mock/db.js';
import { installApiFetch } from './utils/apiSession.js';
import App from './App.js';

// Chrome dispara este "error" cuando ResizeObserver encadena layouts; no indica fallo de la app.
const resizeObserverLoopRe = /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)\.?$/i;
window.addEventListener('error', (event) => {
  if (resizeObserverLoopRe.test(String(event.message || ''))) event.stopImmediatePropagation();
}, true);

(async () => {
  await loadDemoData();
  installApiFetch();
  createRoot(document.getElementById('root')).render(App);
})();
