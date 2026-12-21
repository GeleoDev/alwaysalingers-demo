import { html as __html, attr as __attr } from '../../../lib/runtime.js';
import { useStoreSettings } from '../../../hooks/useStoreSettings.js';
import {
  buildWhatsAppUrl,
  resolveCompanyWhatsApp,
} from '../../../utils/whatsapp.js';


const WhatsAppFloat = () => {
  const { settings } = useStoreSettings();
  const whatsappUrl = buildWhatsAppUrl(
    resolveCompanyWhatsApp(settings.whatsappPhone),
    'Hola Always Aligners, me gustaría obtener más información.',
  );

  if (!whatsappUrl) return null;

  return (
    __html`<a${__attr("href", whatsappUrl)} target="_blank" rel="noopener noreferrer" class="whatsapp-float" aria-label="Contactar por WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i><span class="whatsapp-float__tooltip">¡Escríbenos!</span></a>`
  );
};

export default WhatsAppFloat;
