import { html as __html, on as __on } from '../../lib/runtime.js';
import { useEffect } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';

import { log } from '../../utils/logger.js';

const Error401Page = () => {
  const navigate = useNavigate();
  const { token, user } = useAuth();

  useEffect(() => {
    // Si el usuario está autenticado, verificar permisos
    if (token && user) {
      // Si tiene permiso PanelAdmin, redirigir al dashboard
      const hasAccess = hasPermission(user, PERMISSION_IDS.PANEL_ADMIN);
      if (hasAccess) {
        log('Error401Manager: Usuario autenticado con permisos, redirigiendo al dashboard');
        navigate('/admin/dashboard', { replace: true });
        return;
      } else {
        // Si está autenticado pero no tiene permisos, redirigir a 403
        log('Error401Manager: Usuario autenticado sin permisos, redirigiendo a 403');
        navigate('/403', { replace: true });
        return;
      }
    }

    // Configurar redirección automática después de 30 segundos
    const timeoutId = setTimeout(() => {
      log('Error401Manager: Redirección automática a inicio');
      navigate('/', { replace: true });
    }, 30000);

    return () => clearTimeout(timeoutId);
  }, [token, user, navigate]);

  const handleLogin = () => {
    navigate('/login', { replace: true });
  };

  const handleGoHome = () => {
    navigate('/', { replace: true });
  };

  return (
    __html`<div class="error-page error-401"><div class="error-content"><div class="error-icon"><i class="fas fa-shield-alt"></i></div><h1 class="error-code">401</h1><h2 class="error-title">Acceso No Autorizado</h2><p class="error-description">Debes iniciar sesión para acceder a esta área.</p><div class="error-actions"><button type="button" class="btn btn-primary"${__on("click", handleLogin)}><i class="fas fa-sign-in-alt"></i>Iniciar Sesión</button><button type="button" class="btn btn-secondary"${__on("click", handleGoHome)}><i class="fas fa-home"></i>Volver al Inicio</button></div></div></div>`
  );
};

export default Error401Page;





