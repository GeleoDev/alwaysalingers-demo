import { html as __html, h as __h, lazyChildren as __lazy } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import Contacto from './Contacto.js';
import { SITE } from '../../config/site.js';

export const terminos = {
  eyebrow: 'Información legal',
  titulo: 'Términos y condiciones',
  intro: 'Estas son las reglas para usar Always Aligners, comprar en el sitio y pedir turnos. Leelas antes de crear tu cuenta o pagar.',
  resumen: [
    'El sitio tiene dos partes: formación para profesionales y consultas para pacientes.',
    'La consulta virtual se paga online y el turno se confirma cuando se acredita el pago.',
    'La consulta virtual no es para urgencias.',
    'Si compraste a distancia, podés arrepentirte dentro de los 10 días corridos, con las excepciones de la ley.',
  ],
  secciones: [
    { id: 'quienes-somos', titulo: 'Quiénes somos', cuerpo: (
      __html`<p>Always Aligners ofrece cursos, eventos, asesorías y productos para profesionales de la odontología, y consultas con una profesional para pacientes.</p>${__h(Contacto, {})}`
    ) },
    { id: 'aceptacion', titulo: 'Aceptación', cuerpo: (
      __html`<p>Para crear una cuenta tenés que aceptar estos términos y la ${__h(Link, {to: "/privacidad", children: __lazy(() => __html`Política de privacidad`)})}. Guardamos qué versión aceptaste y cuándo. Si no estás de acuerdo, no uses los servicios que requieren cuenta.</p>`
    ) },
    { id: 'cuenta', titulo: 'Tu cuenta', cuerpo: (
      __html`<p>Tenés que ser mayor de 18 años y darnos datos verdaderos. La cuenta es personal: cuidá tu contraseña y avisanos si sospechás que alguien más la usa.</p><p>Podemos suspender una cuenta si hay fraude, un riesgo de seguridad o un incumplimiento de estos términos.</p>`
    ) },
    { id: 'consultas', titulo: 'Consultas y turnos para pacientes', cuerpo: (
      __html`<h3>Preevaluación</h3><p>Antes de la consulta respondés un cuestionario. Sirve para que la profesional prepare la consulta. <strong>No es un diagnóstico</strong> ni se responde de forma automática.</p><h3>Reserva y pago</h3><p>El precio de la consulta virtual lo fija la profesional y lo ves antes de pagar. Al reservar te guardamos el horario por un tiempo limitado, que te mostramos en pantalla. El turno queda confirmado cuando Mercado Pago acredita el pago. Si no pagás a tiempo, el horario se libera.</p><h3>Cambios y cancelaciones</h3><p>Podés reprogramar o cancelar desde ${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Mis turnos`)})} hasta 24 horas antes. Cuando corresponde un reembolso, se hace por el mismo medio de pago. Esto no limita tu derecho de arrepentimiento.</p><h3>Visita presencial</h3><p>La agenda la profesional, si la considera necesaria después de evaluar tu caso.</p><h3>Límites de la consulta virtual</h3><p>Una videollamada no reemplaza el examen clínico cuando este hace falta. La profesional puede indicarte una visita presencial o derivarte. <strong>Si tenés una urgencia, no uses este sitio: llamá al servicio de emergencias de tu zona o andá a una guardia.</strong></p>${SITE.profesional.nombre && __html`<p>Profesional a cargo: ${SITE.profesional.nombre}${SITE.profesional.matricula && `, matrícula ${SITE.profesional.matricula}`}.</p>`}`
    ) },
    { id: 'compras', titulo: 'Compras, precios y pagos', cuerpo: (
      __html`<p>Los precios se muestran en la moneda indicada en cada publicación. Los pagos se procesan con Mercado Pago, y no guardamos los datos completos de tu tarjeta. Si pagás en cuotas, el costo financiero lo informa Mercado Pago antes de confirmar.</p><p>La compra queda confirmada cuando se acredita el pago. En los productos físicos, la entrega se coordina con vos después de la compra.</p>`
    ) },
    { id: 'arrepentimiento', titulo: 'Derecho de arrepentimiento', cuerpo: (
      __html`<p>Si compraste o contrataste a distancia, podés revocar la operación dentro de los <strong>10 días corridos</strong>, sin dar motivos y sin costo (art. 34 de la Ley 24.240 y art. 1110 del Código Civil y Comercial). En los productos, el plazo se cuenta desde la entrega o desde la compra, lo último que ocurra.</p><p>Usá el ${__h(Link, {to: "/arrepentimiento", children: __lazy(() => __html`Botón de arrepentimiento`)})}: no hace falta tener cuenta y te damos un código de trámite. La ley prevé excepciones, como los contenidos digitales ya descargados o usados (art. 1116 del Código Civil y Comercial).</p>`
    ) },
    { id: 'formacion', titulo: 'Cursos, eventos y certificados', cuerpo: (
      __html`<p>La formación está dirigida a profesionales y no reemplaza el criterio clínico de quien atiende. Cada profesional es responsable de los tratamientos que indica a sus pacientes.</p><p>Los certificados son una constancia de que completaste un curso en el sitio. No son títulos oficiales ni habilitan a ejercer, salvo que el curso lo indique. Son personales.</p>`
    ) },
    { id: 'uso', titulo: 'Uso permitido', cuerpo: (
      __html`<p>No está permitido:</p><ul><li>compartir tu acceso a los cursos, ni copiar, grabar o revender los contenidos;</li><li>intentar entrar a cuentas o datos de otras personas;</li><li>extraer información de forma masiva o afectar el funcionamiento del sitio;</li><li>hacerte pasar por otra persona o cargar datos de salud de alguien sin su autorización.</li></ul>`
    ) },
    { id: 'propiedad', titulo: 'Propiedad intelectual', cuerpo: (
      __html`<p>Los textos, videos, marcas y materiales pertenecen a Always Aligners o a quienes nos autorizaron a usarlos. Al comprar un curso recibís permiso para verlo de forma personal, no para distribuirlo.</p>`
    ) },
    { id: 'responsabilidad', titulo: 'Responsabilidad', cuerpo: (
      __html`<p>Trabajamos para que el sitio funcione bien, pero puede haber interrupciones por mantenimiento o fallas de terceros. Los sitios enlazados, como Mercado Pago o la videollamada, tienen sus propias condiciones. Nada de lo que dicen estos términos limita los derechos que la ley te da como consumidor o paciente.</p>`
    ) },
    { id: 'cambios', titulo: 'Cambios en estos términos', cuerpo: (
      __html`<p>Si cambiamos algo importante, publicamos la versión nueva con su fecha y te pedimos que la aceptes cuando entres a tu cuenta. Las compras y los turnos anteriores se rigen por la versión vigente en ese momento.</p>`
    ) },
    { id: 'ley', titulo: 'Ley aplicable y reclamos', cuerpo: (
      __html`<p>Se aplican las leyes de la República Argentina. Ante un conflicto, podés acudir a los tribunales que correspondan a tu domicilio. También podés hacer un reclamo en${' '}<a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noopener noreferrer">Defensa del Consumidor</a>.</p>`
    ) },
  ],
};
