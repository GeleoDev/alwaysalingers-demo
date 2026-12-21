import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { Link, useLocation } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { legalApi } from '../../services/legalApi.js';
import { LEGAL_VERSION } from '../../content/legal/version.js';
import { logError } from '../../utils/logger.js';


/** Pide aceptar los textos legales cuando hay una versión nueva. No bloquea el uso del sitio. */
const LegalBanner = () => {
  const { isAuthenticated, sessionChecked, user } = useAuth();
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const userId = user?.id;

  useEffect(() => {
    setVisible(false);
    if (!isAuthenticated || !sessionChecked) return undefined;
    let activo = true;
    legalApi.estado()
      .then((r) => { if (activo) setVisible(!r.aceptada && r.version === LEGAL_VERSION); })
      .catch((err) => logError('[LegalBanner]', err));
    return () => { activo = false; };
  }, [isAuthenticated, sessionChecked, userId]);

  if (!visible || pathname.startsWith('/admin')) return null;

  const aceptar = async () => {
    setGuardando(true);
    setError('');
    try {
      await legalApi.aceptar(LEGAL_VERSION);
      setVisible(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    __html`<section class="aa-legal-banner" aria-label="Actualización de los términos"><p>Actualizamos los ${__h(Link, {to: "/terminos", children: __lazy(() => __html`Términos`)})} y la ${__h(Link, {to: "/privacidad", children: __lazy(() => __html`Política de privacidad`)})}. Leelos y tocá Aceptar si estás de acuerdo.${error && __html`<span role="alert"> ${error}</span>`}</p><button type="button" class="aa-legal__btn"${__on("click", aceptar)}${__attr("disabled", guardando)}>${guardando ? 'Guardando…' : 'Aceptar'}</button></section>`
  );
};

export default LegalBanner;
