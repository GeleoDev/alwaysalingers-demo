import { html as __html, h as __h, lazyChildren as __lazy } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import Contacto from './Contacto.js';

export const privacidad = {
  eyebrow: 'Protección de datos',
  titulo: 'Política de privacidad',
  intro: 'Acá te contamos qué datos guardamos, para qué los usamos y cómo podés pedir que los corrijamos o eliminemos, según la Ley 25.326.',
  resumen: [
    'Tus datos de salud solo se piden con tu consentimiento y solo los ve la profesional.',
    'No vendemos tus datos.',
    'No guardamos los datos completos de tu tarjeta.',
    'Podés pedir acceso, corrección o eliminación de tus datos.',
  ],
  secciones: [
    { id: 'responsable', titulo: 'Quién es responsable de tus datos', cuerpo: __h(Contacto, {}) },
    { id: 'datos', titulo: 'Qué datos guardamos', cuerpo: (
      __html`<ul><li><strong>Cuenta:</strong> nombre, apellido, email y contraseña cifrada.</li><li><strong>Compras:</strong> productos, importes, estado del pago e identificador de Mercado Pago. En los productos físicos, también dirección y teléfono de entrega.</li><li><strong>Cursos y eventos:</strong> inscripciones, avance, resultados de exámenes y certificados.</li><li><strong>Turnos:</strong> fecha, modalidad, estado y pago.</li><li><strong>Salud, solo si sos paciente:</strong> tus respuestas de la preevaluación y lo que registra la profesional.</li><li><strong>Datos técnicos:</strong> dirección IP, navegador, actividad en el sitio y registros de seguridad.</li></ul>`
    ) },
    { id: 'salud', titulo: 'Tus datos de salud', cuerpo: (
      __html`<p>La ley los considera <strong>datos sensibles</strong>. No estás obligado a darlos, pero sin ellos no podemos darte un turno virtual. Antes de guardarlos te pedimos un consentimiento aparte, y registramos el texto que aceptaste y la fecha.</p><p>Los usa la profesional para preparar y hacer tu consulta. El acceso requiere un permiso clínico específico, que ni siquiera tienen por defecto los administradores del sitio, y los accesos quedan registrados. Los emails que te enviamos no incluyen respuestas ni diagnósticos.</p><p>No los usamos para publicidad ni para tomar decisiones automáticas.</p>`
    ) },
    { id: 'finalidades', titulo: 'Para qué los usamos', cuerpo: (
      __html`<ul><li>Crear tu cuenta y mantenerla segura.</li><li>Procesar tus compras, darte acceso a lo que compraste y gestionar turnos.</li><li>Enviarte avisos sobre tu cuenta, tus compras y tus turnos.</li><li>Enviarte novedades, solo si lo pediste. Podés darte de baja cuando quieras.</li><li>Prevenir fraudes y cumplir con la ley.</li></ul>`
    ) },
    { id: 'terceros', titulo: 'Con quién los compartimos', cuerpo: (
      __html`<p>Solo con quienes necesitamos para prestar el servicio: Mercado Pago (pagos), el proveedor de alojamiento del sitio, el de correo electrónico y, en los productos físicos, quien hace la entrega. A Mercado Pago no le enviamos tus respuestas de salud.</p><p>La videollamada usa un servicio externo elegido por la profesional, con su propia política. Las tipografías del sitio se cargan desde Google Fonts y CDNFonts, que reciben tu dirección IP.</p><p>Algunos proveedores pueden tener servidores fuera de la Argentina. También podemos entregar datos si lo ordena una autoridad competente.</p>`
    ) },
    { id: 'conservacion', titulo: 'Cuánto tiempo los guardamos', cuerpo: (
      __html`<p>Mientras tengas tu cuenta y después el tiempo que exijan las normas contables, de consumo y de salud. La documentación clínica tiene un plazo legal de conservación (Ley 26.529), por lo que no siempre se puede borrar cuando lo pedís. En ese caso te explicamos por qué.</p>`
    ) },
    { id: 'derechos', titulo: 'Tus derechos', cuerpo: (
      __html`<p>Podés pedir acceso a tus datos, corregirlos, actualizarlos o eliminarlos, y retirar un consentimiento. Escribinos por los medios de contacto de esta página y vamos a confirmar tu identidad antes de responder. El acceso es gratuito a intervalos no menores a seis meses, salvo que acredites un interés legítimo (art. 14, inc. 3 de la Ley 25.326).</p><p>La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias y los reclamos de quienes vean afectados sus derechos por el incumplimiento de las normas de protección de datos personales.</p>`
    ) },
    { id: 'seguridad', titulo: 'Cómo los protegemos', cuerpo: (
      __html`<p>Usamos conexiones cifradas, contraseñas protegidas, permisos por rol y registros de acceso. Ningún sistema es infalible, así que usá una contraseña única y cerrá sesión en equipos compartidos.</p>`
    ) },
    { id: 'menores', titulo: 'Menores de edad', cuerpo: (
      __html`<p>Las cuentas son para mayores de 18 años. Si la consulta es para un menor, la cuenta y el consentimiento tienen que ser de su madre, padre o representante legal.</p>`
    ) },
    { id: 'cookies', titulo: 'Cookies', cuerpo: __html`<p>Las explicamos en la ${__h(Link, {to: "/cookies", children: __lazy(() => __html`Política de cookies`)})}.</p>` },
    { id: 'cambios', titulo: 'Cambios en esta política', cuerpo: (
      __html`<p>Si cambiamos algo importante, publicamos la versión nueva con su fecha y te avisamos cuando entres a tu cuenta.</p>`
    ) },
  ],
};
