import { html as __html, attr as __attr } from '../../../lib/runtime.js';
const EmptyState = ({ icon, message }) => (
  __html`<div class="empty-state" role="status"><i${__attr("class", `${icon} empty-state__icon`)} aria-hidden="true"></i><p class="empty-state__text">${message}</p></div>`
);

EmptyState.defaultProps = {
  icon: 'fas fa-info-circle',
};

export default EmptyState;





