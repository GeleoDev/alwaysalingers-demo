import { ENV } from '../lib/env.js';
/**
 * Datos públicos del sitio: contacto, titular y redes. Salen de variables REACT_APP_PUBLIC_*.
 * Lo que no está cargado no se muestra: nunca se inventan datos ni enlaces.
 */
const env = (v) => (v || '').trim();
const url = (v) => (/^https:\/\//i.test(env(v)) ? env(v) : '');

export const SITE = {
  email: env(ENV.REACT_APP_PUBLIC_CONTACT_EMAIL),
  telefono: env(ENV.REACT_APP_PUBLIC_PHONE),
  ubicacion: 'Buenos Aires, Argentina',
  titular: {
    nombre: env(ENV.REACT_APP_PUBLIC_LEGAL_NAME),
    cuit: env(ENV.REACT_APP_PUBLIC_CUIT),
    domicilio: env(ENV.REACT_APP_PUBLIC_LEGAL_ADDRESS),
  },
  profesional: {
    nombre: env(ENV.REACT_APP_PUBLIC_PROFESSIONAL_NAME),
    matricula: env(ENV.REACT_APP_PUBLIC_PROFESSIONAL_LICENSE),
  },
  redes: [
    { nombre: 'Instagram', icono: 'fab fa-instagram', href: url(ENV.REACT_APP_PUBLIC_INSTAGRAM) },
    { nombre: 'Facebook', icono: 'fab fa-facebook-f', href: url(ENV.REACT_APP_PUBLIC_FACEBOOK) },
    { nombre: 'LinkedIn', icono: 'fab fa-linkedin-in', href: url(ENV.REACT_APP_PUBLIC_LINKEDIN) },
    { nombre: 'YouTube', icono: 'fab fa-youtube', href: url(ENV.REACT_APP_PUBLIC_YOUTUBE) },
  ].filter((r) => r.href),
};
