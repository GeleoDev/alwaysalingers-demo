import { html as __html, attr as __attr } from '../../lib/runtime.js';
import { SITE } from '../../config/site.js';

/** Datos del titular y contacto. Solo muestra lo que está configurado. */
const Contacto = () => {
  const { titular, email, telefono } = SITE;
  return (
    __html`<ul><li><strong>Sitio:</strong> Always Aligners</li>${titular.nombre && __html`<li><strong>Titular:</strong> ${titular.nombre}${titular.cuit && `, CUIT ${titular.cuit}`}</li>`}${titular.domicilio && __html`<li><strong>Domicilio:</strong> ${titular.domicilio}</li>`}${email && __html`<li><strong>Email:</strong> <a${__attr("href", `mailto:${email}`)}>${email}</a></li>`}${telefono && __html`<li><strong>Teléfono:</strong> ${telefono}</li>`}</ul>`
  );
};

export default Contacto;
