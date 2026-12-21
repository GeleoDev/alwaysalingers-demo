import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useEffect } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import Contacto from '../../content/legal/Contacto.js';


const PREGUNTAS = [
  { id: 'turno', q: '¿Cómo pido una consulta virtual?', a: __html`<p>Creá tu cuenta, entrá en ${__h(Link, {to: "/turnos", children: __lazy(() => __html`Turnos`)})}, respondé la preevaluación, elegí un horario y pagá con Mercado Pago. El turno se confirma cuando se acredita el pago.</p>` },
  { id: 'pago', q: 'Pagué y mi turno figura pendiente. ¿Qué hago?', a: __html`<p>Entrá en ${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Mis turnos`)})} y tocá “Ya pagué”: volvemos a consultar el pago en Mercado Pago. Si sigue igual, esperá unos minutos y probá otra vez antes de volver a pagar.</p>` },
  { id: 'cambiar', q: '¿Cómo cambio o cancelo un turno?', a: __html`<p>Desde ${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Mis turnos`)})}, hasta 24 horas antes.</p>` },
  { id: 'presencial', q: '¿Puedo pedir una visita presencial?', a: __html`<p>La agenda la profesional después de evaluar tu caso, si hace falta. Te va a aparecer en Mis turnos.</p>` },
  { id: 'cursos', q: '¿Dónde están los cursos que compré?', a: __html`<p>En ${__h(Link, {to: "/my-courses", children: __lazy(() => __html`Mis cursos`)})}. Tus pagos están en ${__h(Link, {to: "/my-purchases", children: __lazy(() => __html`Mis compras`)})}.</p>` },
  { id: 'clave', q: 'Olvidé mi contraseña', a: __html`<p>Pedí un enlace para crear una nueva en ${__h(Link, {to: "/forgot-password", children: __lazy(() => __html`Recuperar contraseña`)})}.</p>` },
  { id: 'arrepentimiento', q: '¿Puedo arrepentirme de una compra?', a: __html`<p>Sí, dentro de los 10 días corridos y con las excepciones de la ley, desde el ${__h(Link, {to: "/arrepentimiento", children: __lazy(() => __html`Botón de arrepentimiento`)})}.</p>` },
  { id: 'urgencia', q: 'Tengo una urgencia', a: __html`<p>No uses este sitio: llamá al servicio de emergencias de tu zona o andá a una guardia.</p>` },
];

const AyudaPage = () => {
  useEffect(() => {
    const anterior = document.title;
    document.title = 'Ayuda | Always Aligners';
    window.scrollTo(0, 0);
    return () => { document.title = anterior; };
  }, []);
  return (
    __html`<div class="aa-legal"><header class="aa-legal__head"${__attr("style", { paddingBottom: 32 })}><div class="aa-legal__wrap"><h1>Ayuda</h1><p class="aa-legal__intro">Respuestas a las consultas más comunes.</p></div></header><div class="aa-legal__wrap"${__attr("style", { paddingTop: 40 })}><article>${PREGUNTAS.map((p) => __html`<section${__attr("data-key", p.id)}${__attr("id", p.id)}><h2>${p.q}</h2>${p.a}</section>`)}<section id="contacto"><h2>Contacto</h2>${__h(Contacto, {})}</section></article></div></div>`
  );
};

export default AyudaPage;
