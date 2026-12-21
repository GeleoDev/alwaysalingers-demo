import { html as __html, on as __on } from '../../lib/runtime.js';
import { useEffect } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';

import { log, logError } from '../../utils/logger.js';

const Error403Page = () => {
  const navigate = useNavigate();
  const { token, user } = useAuth();

  useEffect(() => {
    // Si el usuario no está autenticado, redirigir a 401
    if (!token || !user) {
      log('Error403Manager: Usuario no autenticado, redirigiendo a 401');
      navigate('/401', { replace: true });
      return;
    }

    // Mostrar información del usuario si está disponible
    if (user) {
      try {
        const permissions = user.permissions || [];
        log('Error403Manager: Usuario actual:', user);
        log('Error403Manager: Permisos:', permissions);
      } catch (e) {
        logError('Error403Manager: Error parseando datos del usuario:', e);
      }
    }

    // Configurar redirección automática después de 30 segundos
    const timeoutId = setTimeout(() => {
      log('Error403Manager: Redirección automática al inicio');
      navigate('/', { replace: true });
    }, 30000);

    return () => clearTimeout(timeoutId);
  }, [token, user, navigate]);

  const handleGoHome = () => {
    navigate('/', { replace: true });
  };

  return (
    __html`<div class="error-page error-403"><div class="error-content"><div class="error-icon"><i class="fas fa-ban"></i></div><h1 class="error-code">403</h1><h2 class="error-title">Acceso Prohibido</h2><p class="error-description">No tienes los permisos necesarios para acceder a esta área.</p><div class="error-actions"><button type="button" class="btn btn-primary"${__on("click", handleGoHome)}><i class="fas fa-home"></i>Ir al Inicio</button></div></div></div>`
  );
};

export default Error403Page;





