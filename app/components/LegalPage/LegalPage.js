import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useEffect } from '../../lib/runtime.js';
import { PropTypes as PropTypes } from '../../lib/vendor.js';
import { Link, useLocation } from '../../lib/router.js';
import { LEGAL_FECHA } from '../../content/legal/version.js';


const DOCUMENTOS = [
  { to: '/terminos', label: 'Términos' },
  { to: '/privacidad', label: 'Privacidad' },
  { to: '/cookies', label: 'Cookies' },
  { to: '/arrepentimiento', label: 'Arrepentimiento' },
];

/** Plantilla común de los textos legales. El contenido vive en src/content/legal. */
const LegalPage = ({ documento }) => {
  const { pathname, hash } = useLocation();
  const { eyebrow, titulo, intro, resumen, secciones } = documento;

  useEffect(() => {
    const anterior = document.title;
    document.title = `${titulo} | Always Aligners`;
    return () => { document.title = anterior; };
  }, [titulo]);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    __html`<div class="aa-legal"><header class="aa-legal__head"><div class="aa-legal__wrap"><p class="aa-legal__eyebrow">${eyebrow}</p><h1>${titulo}</h1><p class="aa-legal__intro">${intro}</p><p class="aa-legal__fecha">Vigente desde ${LEGAL_FECHA}</p><nav class="aa-legal__docs" aria-label="Documentos legales">${DOCUMENTOS.map((d) => (
              __h(Link, {to: d.to, "aria-current": d.to === pathname ? 'page' : undefined, children: __lazy(() => __html`${d.label}`)}, d.to)
            ))}</nav></div></header><div class="aa-legal__wrap aa-legal__grid"><nav class="aa-legal__indice" aria-label="Índice"><h2>En esta página</h2><ol>${secciones.map((s) => __html`<li${__attr("data-key", s.id)}><a${__attr("href", `#${s.id}`)}>${s.titulo}</a></li>`)}</ol></nav><article>${resumen && (
            __html`<aside class="aa-legal__resumen" aria-label="Resumen"><h2>Lo más importante</h2><ul>${resumen.map((r) => __html`<li${__attr("data-key", r)}>${r}</li>`)}</ul><p>Es un resumen para ayudarte a leer. Vale el texto completo.</p></aside>`
          )}${secciones.map((s, i) => (
            __html`<section${__attr("data-key", s.id)}${__attr("id", s.id)}><h2>${i + 1}. ${s.titulo}</h2>${s.cuerpo}</section>`
          ))}</article></div></div>`
  );
};

LegalPage.propTypes = {
  documento: PropTypes.shape({
    eyebrow: PropTypes.string,
    titulo: PropTypes.string.isRequired,
    intro: PropTypes.string,
    resumen: PropTypes.arrayOf(PropTypes.string),
    secciones: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string, titulo: PropTypes.string, cuerpo: PropTypes.node })).isRequired,
  }).isRequired,
};

export default LegalPage;
