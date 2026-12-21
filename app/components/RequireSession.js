import { html as __html, h as __h, attr as __attr } from '../lib/runtime.js';
import { getLocation } from '../lib/router.js';
import { Navigate, useLocation } from '../lib/router.js';
import { useAuth } from '../context/AuthContext.js';

/**
 * Exige sesión iniciada. Mientras se verifica la cookie con el server muestra
 * un estado de carga; si no hay sesión, manda al login y vuelve después.
 */
const RequireSession = ({ children }) => {
  const { isAuthenticated, sessionChecked } = useAuth();
  const location = useLocation();

  if (isAuthenticated) return children;
  if (!sessionChecked) {
    return (
      __html`<div class="aa-page"${__attr("style", { minHeight: '50vh', display: 'grid', placeItems: 'center' })}><div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Verificando tu sesión…</div></div>`
    );
  }
  return (
    __h(Navigate, {to: "/login", replace: true, state: { from: `${getLocation().pathname}${getLocation().search}`, message: 'Ingresá a tu cuenta para continuar' }})
  );
};

export default RequireSession;
