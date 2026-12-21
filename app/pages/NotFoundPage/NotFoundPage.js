import { html as __html, h as __h, lazyChildren as __lazy } from '../../lib/runtime.js';
import { useEffect } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';


const NotFoundPage = () => {
  useEffect(() => {
    const anterior = document.title;
    document.title = 'Página no encontrada | Always Aligners';
    return () => { document.title = anterior; };
  }, []);
  return (
    __html`<div class="aa-legal"><div class="aa-legal__wrap"><div class="aa-legal__card"><p class="aa-legal__eyebrow">Error 404</p><h1>No encontramos esa página</h1><p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>${__h(Link, {to: "/", className: "aa-legal__btn", children: __lazy(() => __html`Ir al inicio`)})}${' '}${__h(Link, {to: "/ayuda", style: { marginLeft: 12 }, children: __lazy(() => __html`Ver ayuda`)})}</div></div></div>`
  );
};

export default NotFoundPage;
