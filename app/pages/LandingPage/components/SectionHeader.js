import { html as __html } from '../../../lib/runtime.js';
const SectionHeader = ({ title, subtitle }) => (
  __html`<div class="section-header"><h2 class="section-title">${title}</h2>${subtitle && __html`<p class="section-subtitle">${subtitle}</p>`}</div>`
);

SectionHeader.defaultProps = {
  subtitle: '',
};

export default SectionHeader;





