import { html as __html, h as __h, lazyChildren as __lazy } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';

export const cookies = {
  eyebrow: 'Transparencia',
  titulo: 'Política de cookies',
  intro: 'Usamos solo lo necesario para que el sitio funcione. No usamos cookies propias de publicidad.',
  secciones: [
    { id: 'que-son', titulo: 'Qué son', cuerpo: (
      __html`<p>Son pequeños archivos que el sitio guarda en tu navegador. También usamos el almacenamiento local del navegador, que cumple una función parecida.</p>`
    ) },
    { id: 'cuales', titulo: 'Cuáles usamos', cuerpo: (
      __html`<ul><li><strong>Sesión:</strong> cookies que te mantienen conectado.</li><li><strong>Seguridad:</strong> un código que evita que otro sitio haga acciones en tu nombre.</li><li><strong>Carrito:</strong> los productos que elegiste, guardados en tu navegador.</li><li><strong>Mercado Pago:</strong> al pagar, puede usar sus propias cookies para procesar el pago y prevenir fraudes.</li></ul>`
    ) },
    { id: 'desactivar', titulo: 'Cómo borrarlas', cuerpo: (
      __html`<p>Podés borrarlas o bloquearlas desde la configuración de tu navegador. Sin ellas no vas a poder iniciar sesión ni comprar.</p>`
    ) },
    { id: 'mas', titulo: 'Más información', cuerpo: (
      __html`<p>En la ${__h(Link, {to: "/privacidad", children: __lazy(() => __html`Política de privacidad`)})} contamos cómo tratamos tus datos.</p>`
    ) },
  ],
};
