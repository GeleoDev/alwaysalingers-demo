import { html as __html, attr as __attr } from '../../lib/runtime.js';
import {
  buildPhysicalOrderWhatsAppMessage,
  buildWhatsAppUrl,
  resolveCompanyWhatsApp,
} from '../../utils/whatsapp.js';


const WhatsAppCoordinateButton = ({
  phone,
  firstName,
  orderNumber,
  totalAmount,
  currency,
  lines,
  className = '',
  children,
}) => {
  const resolved = resolveCompanyWhatsApp(phone);
  const href = buildWhatsAppUrl(
    resolved,
    buildPhysicalOrderWhatsAppMessage({
      firstName,
      orderNumber,
      totalAmount,
      currency,
      lines,
    }),
  );
  if (!href) return null;

  return (
    __html`<a${__attr("href", href)} target="_blank" rel="noopener noreferrer"${__attr("class", `wa-coordinate-btn ${className}`.trim())}><i class="fab fa-whatsapp" aria-hidden="true"></i>${children || 'Coordinar envío por WhatsApp'}</a>`
  );
};

export default WhatsAppCoordinateButton;
