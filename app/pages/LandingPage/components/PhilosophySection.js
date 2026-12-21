import { html as __html, attr as __attr } from '../../../lib/runtime.js';
const portraitImg = 'assets/image/1.png';


const PILLARS = [
  'Diagnóstico integral',
  'Planificación digital',
  'Biomecánica y estrategia terapéutica',
  'Tecnología de alineadores',
  'Acompañamiento profesional',
];

const PhilosophySection = () => {
  return (
    __html`<section class="philosophy section section--lg" aria-labelledby="philosophy-heading"><div class="container"><div class="philosophy__layout"><aside class="philosophy__visual"><figure class="philosophy__figure"><img${__attr("src", portraitImg)} alt="Profesional del equipo Always Aligners" class="philosophy__image" loading="lazy" decoding="async"></figure></aside><div class="philosophy__copy"><h2 id="philosophy-heading" class="philosophy__title">Nuestra <span class="philosophy__title-accent">filosofía</span></h2><div class="philosophy__body"><p>Creemos que el éxito del tratamiento con alineadores no depende únicamente del material utilizado, sino del diagnóstico adecuado, la correcta planificación del caso y la aplicación de principios biomecánicos sólidos.</p><p class="philosophy__lead">Por eso, nuestro sistema se basa en cinco pilares fundamentales:</p><ul class="philosophy__list">${PILLARS.map((item) => (
                  __html`<li${__attr("data-key", item)}>${item}</li>`
                ))}</ul><p>Este enfoque permite abordar cada caso de manera individualizada, adaptando el tratamiento a las necesidades específicas de cada paciente.</p></div></div></div></div></section>`
  );
};

export default PhilosophySection;
