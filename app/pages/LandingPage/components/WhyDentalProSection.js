import { html as __html, attr as __attr } from '../../../lib/runtime.js';

const patriImage = 'assets/pages/LandingPage/components/Patri.jpeg';

const WhyDentalProSection = () => {
  return (
    __html`<section class="why-dentalpro section"><div class="why-dentalpro__container"><div class="why-dentalpro__content"><h2 class="why-dentalpro__title">¿Por qué elegir <span class="why-dentalpro__title-accent">ALWAYS ALIGNERS</span>?</h2><p class="why-dentalpro__subtitle">La plataforma de formación odontológica más completa y confiable de Latinoamérica</p><div class="why-dentalpro__features"><div class="why-dentalpro__feature"><div class="why-dentalpro__feature-icon"><i class="fas fa-certificate" aria-hidden="true"></i></div><h3 class="why-dentalpro__feature-title">Certificación Profesional</h3><p class="why-dentalpro__feature-text">Obtén certificados reconocidos que validan tu conocimiento y experiencia en el campo odontológico.</p></div><div class="why-dentalpro__feature"><div class="why-dentalpro__feature-icon"><i class="fas fa-users" aria-hidden="true"></i></div><h3 class="why-dentalpro__feature-title">Comunidad Activa</h3><p class="why-dentalpro__feature-text">Únete a más de 120,000 profesionales que confían en nosotros para su desarrollo continuo.</p></div><div class="why-dentalpro__feature"><div class="why-dentalpro__feature-icon"><i class="fas fa-clock" aria-hidden="true"></i></div><h3 class="why-dentalpro__feature-title">Aprende a tu Ritmo</h3><p class="why-dentalpro__feature-text">Accede a contenido de calidad 24/7, sin horarios fijos. Tu tiempo, tu ritmo, tu éxito.</p></div><div class="why-dentalpro__feature"><div class="why-dentalpro__feature-icon"><i class="fas fa-chart-line" aria-hidden="true"></i></div><h3 class="why-dentalpro__feature-title">Contenido Actualizado</h3><p class="why-dentalpro__feature-text">Mantente al día con las últimas técnicas, tecnologías y tendencias en odontología moderna.</p></div></div></div><div class="why-dentalpro__image"><div class="why-dentalpro__image-wrapper"><img${__attr("src", patriImage)} alt="Profesional odontológico trabajando" loading="lazy" class="why-dentalpro__image-img"><div class="why-dentalpro__image-badge"><i class="fas fa-star" aria-hidden="true"></i><span>98% de Satisfacción</span></div></div></div></div></section>`
  );
};

export default WhyDentalProSection;

