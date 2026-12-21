import { html as __html, on as __on, raw, renderValue } from '../../lib/runtime.js';
import { logError } from '../../utils/logger.js';

/** Si una pantalla falla, muestra un aviso en lugar de dejar el sitio en blanco. */
const ErrorBoundary = ({ children }) => {
  try {
    return raw(renderValue(children));
  } catch (error) {
    logError('[ErrorBoundary]', error);
    return __html`<div class="aa-legal"><div class="aa-legal__wrap"><div class="aa-legal__card" role="alert"><h1>Algo salió mal</h1><p>No pudimos mostrar esta pantalla. Actualizá la página o volvé al inicio.</p><button type="button" class="aa-legal__btn"${__on('click', () => window.location.reload())}>Actualizar</button> <a href="#/">Ir al inicio</a></div></div></div>`;
  }
};

export default ErrorBoundary;
