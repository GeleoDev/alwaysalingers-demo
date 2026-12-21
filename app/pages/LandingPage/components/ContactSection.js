import { html as __html, on as __on } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';


const ContactSection = () => {
  const handleEmailClick = () => {
    hardNavigate('mailto:academia@example.com');
  };

  const handleWhatsAppClick = () => {
    window.open('https://wa.me/5491112345678', '_blank', 'noopener,noreferrer');
  };

  return (
    __html`<section class="contact-section section"><div class="contact-section__container"><div class="contact-section__header"><h2 class="contact-section__title">Contactanos</h2><p class="contact-section__subtitle">¿Tenés alguna pregunta? Estamos acá para ayudarte</p></div><div class="contact-section__content"><div class="contact-section__info"><div class="contact-section__info-item"><div class="contact-section__icon-wrapper"><i class="fas fa-envelope" aria-hidden="true"></i></div><div class="contact-section__info-content"><h3>Email</h3><a href="mailto:academia@example.com"${__on("click", handleEmailClick)}>academia@example.com</a></div></div><div class="contact-section__info-item"><div class="contact-section__icon-wrapper"><i class="fab fa-whatsapp" aria-hidden="true"></i></div><div class="contact-section__info-content"><h3>WhatsApp</h3><a href="https://wa.me/5491112345678" target="_blank" rel="noopener noreferrer"${__on("click", handleWhatsAppClick)}>+54 11 1234-5678</a></div></div><div class="contact-section__info-item"><div class="contact-section__icon-wrapper"><i class="fas fa-map-marker-alt" aria-hidden="true"></i></div><div class="contact-section__info-content"><h3>Ubicación</h3><p>Buenos Aires, Argentina</p></div></div></div><div class="contact-section__social"><h3 class="contact-section__social-title">Seguinos en nuestras redes</h3><div class="contact-section__social-links"><a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="contact-section__social-link" aria-label="Instagram"><i class="fab fa-instagram" aria-hidden="true"></i><span>Instagram</span></a><a href="https://facebook.com" target="_blank" rel="noopener noreferrer" class="contact-section__social-link" aria-label="Facebook"><i class="fab fa-facebook-f" aria-hidden="true"></i><span>Facebook</span></a><a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" class="contact-section__social-link" aria-label="LinkedIn"><i class="fab fa-linkedin-in" aria-hidden="true"></i><span>LinkedIn</span></a><a href="https://youtube.com" target="_blank" rel="noopener noreferrer" class="contact-section__social-link" aria-label="YouTube"><i class="fab fa-youtube" aria-hidden="true"></i><span>YouTube</span></a><a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" class="contact-section__social-link" aria-label="TikTok"><i class="fab fa-tiktok" aria-hidden="true"></i><span>TikTok</span></a></div></div></div></div></section>`
  );
};

export default ContactSection;

