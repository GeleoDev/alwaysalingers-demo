import { html as __html, attr as __attr } from '../../lib/runtime.js';
import { formatARS } from '../../utils/currency.js';


const ShippingNotice = ({
  variant = 'product',
  freeShippingThreshold = null,
}) => {
  const showThreshold =
    freeShippingThreshold != null && Number(freeShippingThreshold) > 0;

  return (
    __html`<aside${__attr("class", `shipping-notice shipping-notice--${variant}`)} role="note"><div class="shipping-notice__icon" aria-hidden="true"><i class="fab fa-whatsapp"></i></div><div class="shipping-notice__body"><p class="shipping-notice__title">Envios coordinados por whatsapp*</p><p class="shipping-notice__text">Las compras de productos físicos se coordinan por WhatsApp una vez realizada la compra.</p>${showThreshold && (
          __html`<p class="shipping-notice__threshold">Envío gratis a partir de ${formatARS(Number(freeShippingThreshold))}</p>`
        )}</div></aside>`
  );
};

export default ShippingNotice;
