import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { Link, useLocation, useNavigate } from '../../lib/router.js';
import PreevalChat from '../../components/PreevalChat/PreevalChat.js';
import AaIcon from '../../components/AaIcon/index.js';
import { buildApiUrl, buildAssetUrl } from '../../config/apiConfig.js';
import { formatARS } from '../../utils/currency.js';
import { logError } from '../../utils/logger.js';
const heroImg = 'assets/rework/hero.jpg';
const asistenteImg = 'assets/rework/asistente.jpg';
const piramideImg = 'assets/rework/piramide-azul.png';
const isotipo = 'assets/rework/isotipo.png';
const draImg = 'assets/rework/dra-tarquini.jpg';
const filosofiaImg = 'assets/rework/filosofia.jpg';
const videoPoster = 'assets/rework/video-poster.jpg';
const communityVideo = 'assets/image/always.mp4';



const PILLARS = [
  { title: 'Diagnóstico integral', intro: ['Todo tratamiento comienza con un análisis diagnóstico completo del paciente. Se evalúan los aspectos esqueléticos, dentarios y funcionales, considerando los estudios clínicos y radiográficos necesarios, así como el criterio del profesional tratante.'], lead: 'Este primer pilar permite determinar:', list: ['la indicación del tratamiento con alineadores,', 'el grado de complejidad del caso,', 'y la necesidad de recursos terapéuticos complementarios.'], outro: [] },
  { title: 'Planificación digital', intro: ['Una vez analizado el caso, se desarrolla la planificación digital del tratamiento. A partir de los modelos digitales se realiza el setup ortodóncico, donde se definen los movimientos dentarios, la secuencia de etapas y el staging.', 'El profesional recibe un visor digital que permite analizar el tratamiento antes de iniciar la producción, asegurando que cada movimiento esté correctamente planificado.'], lead: '', list: [], outro: [] },
  { title: 'Biomecánica y estrategia terapéutica', intro: ['El tercer pilar del sistema se basa en la correcta aplicación de los principios biomecánicos. Según las necesidades del caso pueden indicarse:'], lead: '', list: ['aditamentos (attachments),', 'desgastes interproximales,', 'elásticos,', 'microimplantes,', 'o aparatología auxiliar.'], outro: ['Este enfoque permite adaptar el tratamiento a cada paciente y mejorar la expresión de los movimientos planificados.'] },
  { title: 'Tecnología de alineadores', intro: ['Always Aligners ofrece distintas tecnologías de alineadores para adaptarse a cada situación clínica:'], lead: '', list: ['Alineadores en placas PTG, indicados para casos simples o moderados.', 'Alineadores multicapa, que ofrecen mayor control biomecánico.', 'Alineadores de impresión directa (DAD), diseñados para casos de mayor complejidad.'], outro: ['La elección del material se realiza en función del diagnóstico y del plan de tratamiento.'] },
  { title: 'Acompañamiento profesional', intro: ['El último pilar del sistema es el acompañamiento clínico.', 'Always Aligners brinda soporte a los profesionales mediante:'], lead: '', list: ['asesoramiento diagnóstico,', 'discusión de casos,', 'planificación terapéutica,', 'y residencias clínicas presenciales.'], outro: ['Este enfoque busca generar una red de profesionales que compartan criterios clínicos y puedan mejorar continuamente sus resultados.'] },
];

const SERVICES = [
  'planificación digital de casos',
  'fabricación de alineadores con diferentes tecnologías',
  'asesoramiento clínico para diagnóstico y tratamiento',
  'discusión de casos complejos',
  'formación y residencias clínicas en nuestra clínica',
];

const MAX_COURSES = 6;

/* Cursos reales: mismo endpoint y normalización que la vitrina anterior. */
const normalizeCourses = (products) =>
  (products || [])
    .filter((p) => p.status === 'active')
    .map((course) => {
      const routeId = course.referenceId ?? course.reference_id ?? course.course?.id ?? course.id ?? course.productId;
      const price = parseFloat(course.price || course.precio || 0);
      const discount = parseFloat(course.discount || course.discountPercent || 0);
      const img = course.image || course.imagen || course.course?.imagen || '';
      return {
        id: course.id ?? course.productId ?? routeId,
        name: course.name || course.nombre || course.course?.nombre || course.course?.titulo || 'Curso',
        description: course.description || course.descripcionBreve || course.course?.descripcionBreve || '',
        price,
        finalPrice: price * (1 - discount / 100),
        discount,
        imageUrl: img ? buildAssetUrl(img) : '',
        detailUrl: routeId != null && routeId !== '' ? `/courses/${routeId}` : '/courses',
      };
    });

const CoursesGrid = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(buildApiUrl('/api/products/public/courses'));
        if (!res.ok) throw new Error('Error al cargar cursos');
        const data = await res.json();
        if (alive) setCourses(normalizeCourses(data.products).slice(0, MAX_COURSES));
      } catch (err) {
        logError('[LandingPage] Error cargando cursos:', err);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (loading) {
    return (
      __html`<div class="lp-courses__grid" aria-busy="true">${[0, 1, 2].map((i) => __html`<div${__attr("data-key", i)} class="lp-course lp-course--skeleton"></div>`)}</div>`
    );
  }

  if (!courses.length) {
    return __html`<p class="lp-courses__empty">Pronto sumaremos cursos a esta vitrina. Mientras tanto podés explorar el catálogo completo.</p>`;
  }

  return (
    __html`<div class="lp-courses__grid">${courses.map((c) => (
        __html`<article${__attr("data-key", c.id)} class="lp-course">${__h(Link, {to: c.detailUrl, className: "lp-course__media", tabIndex: -1, "aria-hidden": "true", children: __lazy(() => __html`${c.imageUrl ? __html`<img${__attr("src", c.imageUrl)} alt="" loading="lazy">` : __html`<img${__attr("src", isotipo)} alt="" class="lp-course__ph">`}<span class="lp-course__tag">Curso</span>${c.discount > 0 && __html`<span class="lp-course__off">-${Math.round(c.discount)}%</span>`}`)})}<div class="lp-course__body"><h3>${__h(Link, {to: c.detailUrl, children: __lazy(() => __html`${c.name}`)})}</h3>${c.description && __html`<p>${c.description}</p>`}<div class="lp-course__foot"><span class="lp-course__price">${c.discount > 0 && __html`<s>${formatARS(c.price)}</s>`}${c.finalPrice > 0 ? formatARS(c.finalPrice) : 'Gratis'}</span>${__h(Link, {to: c.detailUrl, className: "aa-btn aa-btn--primary aa-btn--sm", children: __lazy(() => __html`Ver curso <span aria-hidden="true">→</span>`)})}</div></div></article>`
      ))}</div>`
  );
};

const LandingPage = () => {
  const navigate = useNavigate();
  const [chatOpen, setChatOpen] = useState(false);
  const [pillar, setPillar] = useState(0);
  const location = useLocation();

  // Otras pantallas (p. ej. Solicitar turno) pueden pedir abrir el chat al llegar.
  useEffect(() => {
    if (location.state?.openPreeval) {
      document.getElementById('preevaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setChatOpen(true);
    }
  }, [location.state]);

  return (
    __html`<div class="aa-landing"><div class="lp-promo"><div class="lp-promo__inner"><span class="lp-promo__tag">NUEVO LANZAMIENTO</span><span>¡Descubrí nuestros nuevos cursos y formaciones!</span>${__h(Link, {to: "/courses", children: __lazy(() => __html`Hacé click acá →`)})}</div></div><section class="lp-hero" aria-label="Destacado"><img${__attr("src", heroImg)} alt="Always Aligners System: Potenciamos tu clínica. Formación de excelencia, diagnóstico y planificación 3D, biomecánica con alineadores y acompañamiento profesional. La Dra. Patricia Tarquini presenta Biomecánica con Alineadores."><button type="button" class="lp-hero__cta" aria-label="Explorar formación"${__on("click", () => navigate('/courses'))}></button></section><section id="preevaluacion" class="lp-preeval"><div class="lp-preeval__card"><div class="lp-preeval__avatar"><img${__attr("src", asistenteImg)} alt="Caricatura de la asistente virtual de Always Aligners"><span class="lp-preeval__online"><span></span>En línea</span></div><div class="lp-preeval__copy"><p class="lp-preeval__eyebrow">${__h(AaIcon, {name: "sparkle", size: 16})}Nuevo · Asistente virtual para pacientes</p><h2>¿Te interesa tratarte con alineadores? Empezá por tu preevaluación.</h2><p>Nuestra asistente te hace 9 preguntas breves sobre respiración, habla, deglución y masticación. Tus respuestas llegan a la doctora para preparar tu consulta virtual.</p><ul><li>${__h(AaIcon, {name: "clock"})}Unos 3 minutos</li><li>${__h(AaIcon, {name: "lock"})}Se guardan en tu cuenta</li><li>${__h(AaIcon, {name: "check"})}Las revisa la doctora</li></ul></div><div class="lp-preeval__cta"><button type="button" class="aa-btn aa-btn--primary aa-btn--lg"${__on("click", () => setChatOpen(true))}>${__h(AaIcon, {name: "chat", size: 20})}Iniciar preevaluación</button><p>Se abre un chat a la derecha de la pantalla</p></div></div></section><section class="lp-section lp-section--white"><div class="lp-wrap lp-stack-52"><header class="lp-head lp-head--center"><p class="lp-eyebrow">Always Aligners System</p><h2>Un sistema basado en <span>cinco pilares</span></h2><span class="lp-rule" aria-hidden="true"></span><p class="lp-lead">Always Aligners no es únicamente un sistema de fabricación de alineadores. Es un modelo de trabajo clínico desarrollado por ortodoncistas, que integra diagnóstico, planificación digital, biomecánica y acompañamiento profesional para lograr tratamientos más predecibles.</p><p class="lp-lead">El sistema se estructura sobre cinco pilares fundamentales que permiten abordar cada caso de forma integral.</p></header><div class="lp-pillars"><ol class="lp-pillars__list">${PILLARS.map((p, i) => {
                const on = pillar === i;
                return (
                  __html`<li${__attr("data-key", p.title)}${__attr("class", `lp-acc ${on ? 'is-open' : ''}`)}><button type="button"${__attr("aria-expanded", on)}${__on("click", () => setPillar(on ? -1 : i))} class="lp-acc__btn"><span class="lp-acc__n">${i + 1}</span><span class="lp-acc__title">${p.title}</span>${__h(AaIcon, {name: "chevronDown", size: 22, className: "lp-acc__chev"})}</button>${on && (
                      __html`<div class="lp-acc__panel">${p.intro.map((t) => __html`<p${__attr("data-key", t)}>${t}</p>`)}${p.lead && __html`<p class="lp-acc__lead">${p.lead}</p>`}${p.list.length > 0 && (
                          __html`<ul>${p.list.map((li) => __html`<li${__attr("data-key", li)}><span aria-hidden="true"></span>${li}</li>`)}</ul>`
                        )}${p.outro.map((t) => __html`<p${__attr("data-key", t)}>${t}</p>`)}</div>`
                    )}</li>`
                );
              })}</ol><aside class="lp-pillars__fig" aria-label="Gráfico de la pirámide del sistema"><figure><img${__attr("src", piramideImg)} alt="Pirámide Always Aligners: los cinco pilares del sistema, desde diagnóstico integral hasta acompañamiento profesional."><figcaption>Pirámide Always Aligners System</figcaption></figure></aside></div></div></section><section class="lp-section lp-section--soft"><div class="lp-wrap lp-stack-44"><header class="lp-head"><p class="lp-eyebrow">Formación</p><h2>Formación clínica en alineadores basada en <span>experiencia real</span></h2></header><div class="lp-training"><div class="lp-prose"><p>El sistema Always Aligners fue desarrollado por la Dra. Patricia Tarquini junto a su equipo clínico, integrando diagnóstico, planificación digital y biomecánica aplicada para el tratamiento con alineadores.</p><p>Nuestro objetivo es acompañar a los profesionales en la incorporación de alineadores dentro de su práctica diaria, combinando conocimiento teórico con experiencia clínica real.</p><p>Más que cursos, ofrecemos un sistema de trabajo, donde el profesional puede aprender, discutir casos y aplicar inmediatamente lo aprendido en su consulta.</p></div><aside class="lp-quote" aria-label="Mensaje destacado"><img${__attr("src", isotipo)} alt="" class="lp-quote__mark"><svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#3AA8F0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h4v4c0 3-1.5 5-4 6M15 7h4v4c0 3-1.5 5-4 6"></path></svg><p>Aprendé alineadores con quienes los usan todos los días</p></aside><div class="lp-prose"><p>El equipo de Always Aligners, liderado por la Dra. Patricia Tarquini, desarrolla y aplica un sistema clínico basado en diagnóstico, planificación digital y biomecánica para tratamientos con alineadores.</p><p class="lp-prose__strong">Formamos profesionales que quieren integrar alineadores a su práctica con criterio clínico y resultados predecibles.</p></div></div></div></section><section id="cursos" class="lp-section lp-section--white"><div class="lp-wrap lp-stack-44"><header class="lp-head lp-head--center"><h2>Centro de Formación <span>Always Aligners</span></h2><span class="lp-rule" aria-hidden="true"></span><p class="lp-lead">Formación clínica en alineadores para profesionales que buscan integrar diagnóstico, biomecánica y planificación digital en su práctica diaria.</p></header>${__h(CoursesGrid, {})}<div class="lp-center">${__h(Link, {to: "/courses", className: "aa-btn aa-btn--outline", children: __lazy(() => __html`Ver todos los cursos`)})}</div></div></section><section class="lp-section lp-section--soft"><div class="lp-wrap lp-split"><div class="lp-split__text"><p class="lp-eyebrow">Sobre nosotros</p><h2 class="lp-h-xl">Always Aligners</h2><p class="lp-sub">Un sistema clínico para el tratamiento con alineadores</p><div class="lp-prose"><p>Always Aligners es un sistema desarrollado por la Dra. Patricia Tarquini y su equipo clínico, que integra diagnóstico, planificación digital, biomecánica y fabricación de alineadores para el tratamiento ortodóncico.</p><p>Nuestro enfoque surge de la práctica clínica diaria y de la necesidad de contar con herramientas que permitan a los profesionales trabajar con alineadores de forma predecible, comprendiendo no solo la tecnología, sino también los fundamentos biomecánicos que sustentan cada movimiento dentario.</p><p>Always Aligners combina experiencia clínica, tecnología digital y formación profesional, ofreciendo a los odontólogos un sistema de trabajo que les permita integrar los alineadores dentro de su práctica con mayor seguridad y criterio terapéutico.</p></div></div><aside class="lp-split__media"><figure class="lp-photo lp-photo--right"><span aria-hidden="true" class="lp-photo__frame"></span><img${__attr("src", draImg)} alt="Dra. Patricia Tarquini, sistema Always Aligners"><figcaption><strong>Dra. Patricia Tarquini</strong><span>Ortodoncia y diagnóstico por imágenes</span></figcaption></figure></aside></div></section><section class="lp-section lp-section--white"><div class="lp-wrap lp-split lp-split--reverse"><aside class="lp-split__media"><figure class="lp-photo lp-photo--left"><span aria-hidden="true" class="lp-photo__frame"></span><img${__attr("src", filosofiaImg)} alt="Profesional del equipo Always Aligners"></figure></aside><div class="lp-split__text"><h2>Nuestra <span>filosofía</span></h2><p class="lp-lead">Creemos que el éxito del tratamiento con alineadores no depende únicamente del material utilizado, sino del diagnóstico adecuado, la correcta planificación del caso y la aplicación de principios biomecánicos sólidos.</p><p class="lp-lead lp-lead--strong">Por eso, nuestro sistema se basa en cinco pilares fundamentales:</p><ol class="lp-pillnames">${PILLARS.map((p, i) => __html`<li${__attr("data-key", p.title)}><span>${i + 1}</span>${p.title}</li>`)}</ol><p class="lp-lead">Este enfoque permite abordar cada caso de manera individualizada, adaptando el tratamiento a las necesidades específicas de cada paciente.</p></div></div></section><section class="lp-section lp-section--soft"><div class="lp-wrap lp-stack-44"><header class="lp-head lp-head--center"><h2>Qué <span>hacemos</span></h2><span class="lp-rule" aria-hidden="true"></span></header><div class="lp-whatwedo"><div class="lp-prose"><p>Always Aligners ofrece a los profesionales diferentes servicios orientados al tratamiento con alineadores:</p><ul class="lp-services">${SERVICES.map((s) => __html`<li${__attr("data-key", s)}>${__h(AaIcon, {name: "check", size: 20, strokeWidth: 2.2})}${s}</li>`)}</ul><p>Nuestro objetivo es acompañar al profesional en todas las etapas del tratamiento, desde el diagnóstico inicial hasta la finalización del caso.</p><h3>Formación y experiencia clínica</h3><p>El sistema Always Aligners nace de la experiencia clínica de la Dra. Patricia Tarquini, especialista en ortodoncia y diagnóstico por imágenes, junto a un equipo de profesionales comprometidos con la innovación y la educación en odontología.</p><p>A través de cursos, residencias clínicas y asesoramiento profesional, buscamos compartir nuestra experiencia con colegas que desean incorporar alineadores dentro de su práctica diaria.</p><p>Nuestra propuesta formativa está diseñada para que el profesional pueda comprender, aplicar y desarrollar tratamientos con alineadores de manera segura y predecible.</p><h3>Una comunidad de <span>profesionales</span></h3><p>Always Aligners no es solo un sistema de alineadores.</p><p>Es también una comunidad de profesionales que comparten conocimientos, discuten casos y continúan desarrollando nuevas formas de abordar el tratamiento ortodóncico.</p><p>Creemos que la odontología avanza cuando el conocimiento se comparte, y por eso trabajamos para crear espacios donde los profesionales puedan aprender, crecer y mejorar continuamente sus resultados clínicos.</p></div><aside class="lp-video" aria-label="Video institucional"><div class="lp-video__frame"><video${__attr("src", communityVideo)}${__attr("poster", videoPoster)} controls playsinline preload="metadata"></video></div><p>Video institucional · Comunidad Always Aligners</p></aside></div><div role="region" aria-label="Registro" class="lp-band"><img${__attr("src", isotipo)} alt="" class="lp-band__mark"><p>Sumate a la comunidad y accedé a formación, recursos y novedades.</p>${__h(Link, {to: "/register", className: "aa-btn aa-btn--light aa-btn--lg", children: __lazy(() => __html`Registrate`)})}</div></div></section>${__h(PreevalChat, {open: chatOpen, onOpenChange: setChatOpen})}</div>`
  );
};

export default LandingPage;
