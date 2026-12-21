import { html as __html } from '../../../lib/runtime.js';
const ErrorState = ({ message }) => (
  __html`<div class="error-state" role="alert"><i class="fas fa-exclamation-triangle error-state__icon" aria-hidden="true"></i><p class="error-state__text">${message}</p></div>`
);

ErrorState.defaultProps = {
  message: 'Ocurrió un error',
};

export default ErrorState;





