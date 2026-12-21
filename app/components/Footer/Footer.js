import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';


import { SITE } from '../../config/site.js';
const logoBlanco = 'assets/rework/logo-blanco.png';


const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    __html`<footer class="footer-modern" role="contentinfo"><div class="footer-container"><div class="footer-main"><div class="footer-grid"><div class="footer-section footer-brand-section"><div class="footer-logo-wrapper"><img${__attr("src", logoBlanco)} alt="Always Aligners" class="footer-logo-img"><p class="footer-tagline">Formación especializada para profesionales</p></div><p class="footer-description">Plataforma de aprendizaje en línea diseñada para profesionales dentales que buscan mejorar sus habilidades y conocimientos.</p><div class="footer-badges"><span class="footer-badge"><i class="fas fa-certificate"></i>Certificados</span><span class="footer-badge"><i class="fas fa-users"></i>Expertos</span></div></div><div class="footer-section"><h3 class="footer-section-title">Enlaces Rápidos</h3><ul class="footer-links-list"><li>${__h(Link, {to: "/courses", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-graduation-cap"></i>Cursos`)})}</li><li>${__h(Link, {to: "/my-courses", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-book-open"></i>Mis Cursos`)})}</li><li>${__h(Link, {to: "/", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-home"></i>Inicio`)})}</li><li>${__h(Link, {to: "/terminos", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-info-circle"></i>Ayuda legal`)})}</li></ul></div><div class="footer-section"><h3 class="footer-section-title">Soporte</h3><ul class="footer-links-list"><li>${__h(Link, {to: "/ayuda", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-question-circle"></i>Ayuda`)})}</li><li>${__h(Link, {to: "/terminos", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-file-contract"></i>Términos y Condiciones`)})}</li><li>${__h(Link, {to: "/privacidad", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-shield-alt"></i>Política de Privacidad`)})}</li><li>${__h(Link, {to: "/arrepentimiento", className: "footer-link", children: __lazy(() => __html`<i class="fas fa-undo"></i>Botón de arrepentimiento`)})}</li></ul></div><div class="footer-section"><h3 class="footer-section-title">Contacto</h3><ul class="footer-contact-list">${SITE.email && (
                  __html`<li><i class="fas fa-envelope"></i><a${__attr("href", `mailto:${SITE.email}`)} class="footer-link">${SITE.email}</a></li>`
                )}${SITE.telefono && (
                  __html`<li><i class="fas fa-phone"></i><span>${SITE.telefono}</span></li>`
                )}<li><i class="fas fa-map-marker-alt"></i><span>${SITE.ubicacion}</span></li></ul>${SITE.redes.length > 0 && (
                __html`<div class="footer-social">${SITE.redes.map((r) => (
                    __html`<a${__attr("data-key", r.nombre)}${__attr("href", r.href)} target="_blank" rel="noopener noreferrer" class="social-link"${__attr("aria-label", r.nombre)}><i${__attr("class", r.icono)}></i></a>`
                  ))}</div>`
              )}</div></div></div><div class="footer-bottom"><div class="footer-bottom-content"><p class="footer-copyright">© ${currentYear} Always Aligners. Todos los derechos reservados.</p><div class="footer-legal-links">${__h(Link, {to: "/terminos", className: "footer-legal-link", children: __lazy(() => __html`Términos`)})}<span class="footer-separator">•</span>${__h(Link, {to: "/privacidad", className: "footer-legal-link", children: __lazy(() => __html`Privacidad`)})}<span class="footer-separator">•</span>${__h(Link, {to: "/cookies", className: "footer-legal-link", children: __lazy(() => __html`Cookies`)})}<span class="footer-separator">•</span>${__h(Link, {to: "/arrepentimiento", className: "footer-legal-link", children: __lazy(() => __html`Botón de arrepentimiento`)})}</div></div></div></div></footer>`
  );
};

export default Footer;
