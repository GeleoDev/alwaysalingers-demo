import { html as __html, attr as __attr } from '../../../lib/runtime.js';

const patriImage = 'assets/pages/LandingPage/components/Patri.png';

const AboutMeSection = () => (
  __html`<section class="about-me section"><div class="about-me__container"><div class="about-me__content"><div class="about-me__header"><h2 class="about-me__title">Te capacitamos de la mano de <span class="title-accent">Patricia Tarquini</span> y su equipo</h2><p class="about-me__intro">Profesional apasionado por la educación y el desarrollo de talentos en odontología</p></div><div class="about-me__description"><p>Con más de 15 años de experiencia en formación profesional, he dedicado mi carrera a crear soluciones educativas que realmente transformen la práctica odontológica. Mi enfoque combina conocimiento teórico sólido con aplicación práctica inmediata.</p><p>Creo firmemente que la educación debe ser accesible, práctica y orientada a resultados. Por eso, cada curso está diseñado para que puedas implementar lo aprendido desde el primer día.</p></div><div class="about-me__credentials"><div class="about-me__credential"><i class="fas fa-graduation-cap" aria-hidden="true"></i><div><h4>Formación Académica</h4><p>Licenciado en Comunicación y Educación</p></div></div><div class="about-me__credential"><i class="fas fa-briefcase" aria-hidden="true"></i><div><h4>Experiencia</h4><p>+15 años formando profesionales</p></div></div><div class="about-me__credential"><i class="fas fa-users" aria-hidden="true"></i><div><h4>Alumnos</h4><p>+120.000 estudiantes capacitados</p></div></div></div></div><div class="about-me__image-wrapper"><div class="about-me__image"><img${__attr("src", patriImage)} alt="Instructor" loading="lazy"></div><div class="about-me__badge"><i class="fas fa-award" aria-hidden="true"></i><span>Experto Certificado</span></div></div></div></section>`
);

export default AboutMeSection;

