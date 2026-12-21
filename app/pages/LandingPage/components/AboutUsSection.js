import { html as __html, attr as __attr } from '../../../lib/runtime.js';
const portraitImg = 'assets/image/2.png';


const AboutUsSection = () => {
  return (
    __html`<section class="about-us section section--lg" aria-labelledby="about-us-heading"><div class="container"><div class="about-us__layout"><div class="about-us__copy"><p class="about-us__eyebrow">Sobre Nosotros</p><h2 id="about-us-heading" class="about-us__title"><span class="about-us__title-accent">Always Aligners</span></h2><p class="about-us__subtitle">Un sistema clínico para el tratamiento con alineadores</p><div class="about-us__body"><p>Always Aligners es un sistema desarrollado por la Dra. Patricia Tarquini y su equipo clínico, que integra diagnóstico, planificación digital, biomecánica y fabricación de alineadores para el tratamiento ortodóncico.</p><p>Nuestro enfoque surge de la práctica clínica diaria y de la necesidad de contar con herramientas que permitan a los profesionales trabajar con alineadores de forma predecible, comprendiendo no solo la tecnología, sino también los fundamentos biomecánicos que sustentan cada movimiento dentario.</p><p>Always Aligners combina experiencia clínica, tecnología digital y formación profesional, ofreciendo a los odontólogos un sistema de trabajo que les permita integrar los alineadores dentro de su práctica con mayor seguridad y criterio terapéutico.</p></div></div><aside class="about-us__visual"><figure class="about-us__figure"><img${__attr("src", portraitImg)} alt="Dra. Patricia Tarquini, sistema Always Aligners" class="about-us__image" loading="lazy" decoding="async"></figure></aside></div></div></section>`
  );
};

export default AboutUsSection;
