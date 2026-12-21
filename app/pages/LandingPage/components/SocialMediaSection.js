import { html as __html, attr as __attr } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';


const SocialMediaSection = () => {
  const socialLinks = {
    instagram: 'https://instagram.com',
    facebook: 'https://facebook.com',
    tiktok: 'https://tiktok.com',
    whatsapp: 'https://wa.me',
    email: 'mailto:contacto@dentalpro.com',
  };

  const handleSocialClick = (platform, url) => {
    if (platform === 'email') {
      hardNavigate(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    __html`<section class="social-media section"><div class="social-media__container"><div class="social-media__header"><h2 class="social-media__title">Síguenos en <span class="title-accent">Redes Sociales</span></h2><p class="social-media__subtitle">Mantente conectado y al día con nuestras últimas novedades</p></div><div class="social-media__links"><a${__attr("href", socialLinks.instagram)} target="_blank" rel="noopener noreferrer" class="social-media__link social-media__link--instagram" aria-label="Instagram"><i class="fab fa-instagram" aria-hidden="true"></i><span>Instagram</span></a><a${__attr("href", socialLinks.facebook)} target="_blank" rel="noopener noreferrer" class="social-media__link social-media__link--facebook" aria-label="Facebook"><i class="fab fa-facebook-f" aria-hidden="true"></i><span>Facebook</span></a><a${__attr("href", socialLinks.tiktok)} target="_blank" rel="noopener noreferrer" class="social-media__link social-media__link--tiktok" aria-label="TikTok"><i class="fab fa-tiktok" aria-hidden="true"></i><span>TikTok</span></a><a${__attr("href", socialLinks.whatsapp)} target="_blank" rel="noopener noreferrer" class="social-media__link social-media__link--whatsapp" aria-label="WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i><span>WhatsApp</span></a><a${__attr("href", socialLinks.email)} class="social-media__link social-media__link--email" aria-label="Email"><i class="fas fa-envelope" aria-hidden="true"></i><span>Email</span></a></div></div></section>`
  );
};

export default SocialMediaSection;

