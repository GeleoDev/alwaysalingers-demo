import { html as __html, attr as __attr } from '../../../lib/runtime.js';
const pyramidImg = 'assets/image/Piramide_alwaysalignerssystem.png';


const PILLARS = [
  {
    id: 'diagnostico',
    tone: 1,
    title: 'Diagnóstico integral',
    body: (
      __html`<p>Todo tratamiento comienza con un análisis diagnóstico completo del paciente. Se evalúan los aspectos esqueléticos, dentarios y funcionales, considerando los estudios clínicos y radiográficos necesarios, así como el criterio del profesional tratante.</p><p class="aas-pillar__emphasis">Este primer pilar permite determinar:</p><ul class="aas-pillar__list"><li>la indicación del tratamiento con alineadores,</li><li>el grado de complejidad del caso,</li><li>y la necesidad de recursos terapéuticos complementarios.</li></ul>`
    ),
  },
  {
    id: 'planificacion',
    tone: 2,
    title: 'Planificación digital',
    body: (
      __html`<p>Una vez analizado el caso, se desarrolla la planificación digital del tratamiento. A partir de los modelos digitales se realiza el setup ortodóncico, donde se definen los movimientos dentarios, la secuencia de etapas y el staging.</p><p>El profesional recibe un visor digital que permite analizar el tratamiento antes de iniciar la producción, asegurando que cada movimiento esté correctamente planificado.</p>`
    ),
  },
  {
    id: 'biomecanica',
    tone: 3,
    title: 'Biomecánica y estrategia terapéutica',
    body: (
      __html`<p>El tercer pilar del sistema se basa en la correcta aplicación de los principios biomecánicos. Según las necesidades del caso pueden indicarse:</p><ul class="aas-pillar__list"><li>aditamentos (attachments),</li><li>desgastes interproximales,</li><li>elásticos,</li><li>microimplantes,</li><li>o aparatología auxiliar.</li></ul><p>Este enfoque permite adaptar el tratamiento a cada paciente y mejorar la expresión de los movimientos planificados.</p>`
    ),
  },
  {
    id: 'tecnologia',
    tone: 4,
    title: 'Tecnología de alineadores',
    body: (
      __html`<p>Always Aligners ofrece distintas tecnologías de alineadores para adaptarse a cada situación clínica:</p><ul class="aas-pillar__list aas-pillar__list--spaced"><li><strong>Alineadores en placas PTG</strong>, indicados para casos simples o moderados.</li><li><strong>Alineadores multicapa</strong>, que ofrecen mayor control biomecánico.</li><li><strong>Alineadores de impresión directa (DAD)</strong>, diseñados para casos de mayor complejidad.</li></ul><p>La elección del material se realiza en función del diagnóstico y del plan de tratamiento.</p>`
    ),
  },
  {
    id: 'acompanamiento',
    tone: 5,
    title: 'Acompañamiento profesional',
    body: (
      __html`<p>El último pilar del sistema es el acompañamiento clínico.</p><p>Always Aligners brinda soporte a los profesionales mediante:</p><ul class="aas-pillar__list"><li>asesoramiento diagnóstico,</li><li>discusión de casos,</li><li>planificación terapéutica,</li><li>y residencias clínicas presenciales.</li></ul><p>Este enfoque busca generar una red de profesionales que compartan criterios clínicos y puedan mejorar continuamente sus resultados.</p>`
    ),
  },
];

const AasPillarsSection = () => {
  return (
    __html`<section class="aas-section section section--lg" aria-labelledby="aas-heading"><div class="container"><header class="section-header aas-section__header"><p class="aas-section__eyebrow">Always Aligners System</p><h2 id="aas-heading" class="section-title aas-section__title"><span class="aas-section__title-line">Un sistema basado en</span><span class="title-accent aas-section__title-accent">cinco pilares</span></h2><div class="aas-section__intro"><p>Always Aligners no es únicamente un sistema de fabricación de alineadores. Es un modelo de trabajo clínico desarrollado por ortodoncistas, que integra diagnóstico, planificación digital, biomecánica y acompañamiento profesional para lograr tratamientos más predecibles.</p><p>El sistema se estructura sobre cinco pilares fundamentales que permiten abordar cada caso de forma integral.</p></div></header><div class="aas-pillars-layout"><ol class="aas-pillars__list">${PILLARS.map((pillar) => (
              __html`<li${__attr("data-key", pillar.id)}${__attr("id", pillar.id)}${__attr("class", `aas-pillar aas-pillar--tone-${pillar.tone}`)}><details class="aas-pillar__details"><summary class="aas-pillar__summary"><span class="aas-pillar__step" aria-hidden="true">${pillar.tone}</span><h3 class="aas-pillar__title">${pillar.title}</h3><span class="aas-pillar__chevron" aria-hidden="true"></span></summary><div class="aas-pillar__content">${pillar.body}</div></details></li>`
            ))}</ol><aside class="aas-pillars-layout__visual" aria-label="Gráfico de la pirámide del sistema"><figure class="aas-pyramid aas-pyramid--neutral"><img${__attr("src", pyramidImg)} alt="Pirámide Always Aligners: los cinco pilares del sistema, desde diagnóstico integral hasta acompañamiento profesional." loading="lazy" decoding="async"><figcaption class="aas-pyramid__caption">Pirámide Always Aligners System</figcaption></figure></aside></div></div></section>`
  );
};

export default AasPillarsSection;
