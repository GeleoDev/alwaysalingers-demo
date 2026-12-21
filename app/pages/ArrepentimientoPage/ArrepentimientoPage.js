import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, ref as __ref, on as __on, spread as __spread } from '../../lib/runtime.js';
import { useEffect, useRef, useState } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import { legalApi } from '../../services/legalApi.js';


const VACIO = { nombre: '', email: '', telefono: '', compra: '', detalle: '' };

const ArrepentimientoPage = () => {
  const [form, setForm] = useState(VACIO);
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const resultado = useRef(null);

  useEffect(() => {
    const anterior = document.title;
    document.title = 'Botón de arrepentimiento | Always Aligners';
    window.scrollTo(0, 0);
    return () => { document.title = anterior; };
  }, []);
  useEffect(() => { if (codigo) resultado.current?.focus(); }, [codigo]);

  const campo = (name) => ({
    id: `arr-${name}`, name, value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      setCodigo((await legalApi.arrepentirse(form)).codigo);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    __html`<div class="aa-legal"><header class="aa-legal__head"${__attr("style", { paddingBottom: 32 })}><div class="aa-legal__wrap"><p class="aa-legal__eyebrow">Derechos del consumidor</p><h1>Botón de arrepentimiento</h1><p class="aa-legal__intro">Podés revocar una compra o contratación hecha a distancia dentro de los 10 días corridos, sin costo y sin dar motivos. No hace falta tener cuenta. Mirá las condiciones y excepciones en los ${__h(Link, {to: "/terminos#arrepentimiento", children: __lazy(() => __html`Términos`)})}.</p></div></header><div class="aa-legal__wrap"><div class="aa-legal__card">${codigo ? (
            __html`<div${__ref(resultado)}${__attr("tabindex", -1)} role="status"><h2>Recibimos tu solicitud</h2><p>Este es tu código de trámite:</p><strong class="aa-legal__codigo">${codigo}</strong><p>Guardalo para hacer cualquier consulta. Te vamos a responder al email que nos dejaste.</p>${__h(Link, {to: "/", className: "aa-legal__btn", children: __lazy(() => __html`Ir al inicio`)})}</div>`
          ) : (
            __html`<form${__on("submit", enviar)}><div class="aa-legal__campo"><label for="arr-nombre">Nombre y apellido</label><input${__spread(campo('nombre'))} required${__attr("maxlength", 150)} autocomplete="name"></div><div class="aa-legal__campo"><label for="arr-email">Email</label><input${__spread(campo('email'))} type="email" required${__attr("maxlength", 255)} autocomplete="email"><small>Si podés, el mismo que usaste en la compra.</small></div><div class="aa-legal__campo"><label for="arr-telefono">Teléfono (opcional)</label><input${__spread(campo('telefono'))} type="tel"${__attr("maxlength", 40)} autocomplete="tel"></div><div class="aa-legal__campo"><label for="arr-compra">¿Qué compraste?</label><input${__spread(campo('compra'))} required${__attr("maxlength", 200)} placeholder="Producto, curso o turno, o número de orden"></div><div class="aa-legal__campo"><label for="arr-detalle">Comentario (opcional)</label><textarea${__spread(campo('detalle'))}${__attr("rows", 3)}${__attr("maxlength", 1000)}></textarea><small>No incluyas datos de salud ni de tu tarjeta.</small></div>${error && __html`<p role="alert" class="aa-legal__error">${error}</p>`}<button type="submit" class="aa-legal__btn"${__attr("disabled", enviando)}>${enviando ? 'Enviando…' : 'Enviar solicitud'}</button></form>`
          )}</div></div></div>`
  );
};

export default ArrepentimientoPage;
