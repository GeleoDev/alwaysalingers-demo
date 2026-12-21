import { html as __html, attr as __attr } from '../../../lib/runtime.js';

const patriImage = 'assets/pages/LandingPage/components/Patri.png';

const AboutSection = () => (
  __html`<section class="about section"><div class="about__container"><div class="about__content"><div class="about__header"><h2 class="about__title">Nuestra <span class="title-accent">Academia</span></h2><p class="about__intro">Formación de excelencia para profesionales comprometidos con su crecimiento</p></div><div class="about__description"><p>Somos una plataforma especializada en educación odontológica que combina experiencia práctica con metodologías innovadoras. Nuestro compromiso es brindar herramientas y conocimientos que impulsen tu desarrollo profesional.</p></div><div class="about__credentials"><h4 class="about__credentials-title">Lo que nos distingue:</h4><ul class="about__credentials-list"><li>Contenido actualizado y relevante</li><li>Metodología práctica y aplicable</li><li>Certificaciones reconocidas</li><li>Acompañamiento continuo</li></ul></div><div class="about__stats" role="list"><div class="stat" role="listitem"><span class="stat__number">120K+</span><span class="stat__label">Alumnos</span></div><div class="stat" role="listitem"><span class="stat__number">70+</span><span class="stat__label">Empresas</span></div><div class="stat" role="listitem"><span class="stat__number">98%</span><span class="stat__label">Satisfacción</span></div></div></div><div class="about__image"><div class="about__image-wrapper"><img${__attr("src", patriImage)} alt="Equipo de la Academia" loading="lazy" class="about__image-img"><div class="about__image-overlay"><div class="about__image-badge"><i class="fas fa-award" aria-hidden="true"></i><span>Experiencia Certificada</span></div></div></div></div></div></section>`
);

export default AboutSection;





