import { html as __html, on as __on, attr as __attr } from '../../../lib/runtime.js';


const PromoBanner = ({ message, linkText, onLinkClick }) => (
  __html`<div class="promo-banner"><div class="promo-banner__container"><p class="promo-banner__text">${message}</p>${linkText && (
        __html`<button type="button" class="promo-banner__link"${__on("click", onLinkClick)}${__attr("aria-label", linkText)}>${linkText}</button>`
      )}</div></div>`
);

PromoBanner.defaultProps = {
  message: 'NUEVO LANZAMIENTO - ¡Descubre nuestros nuevos cursos!',
  linkText: 'HACÉ CLICK ACÁ',
  onLinkClick: () => {},
};

export default PromoBanner;

