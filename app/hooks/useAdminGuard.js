import { ENV } from '../lib/env.js';
import { useEffect } from '../lib/runtime.js';
import { useNavigate } from '../lib/router.js';
import { useAuth } from '../context/AuthContext.js';
import { useAdminNotifications } from '../components/AdminNotifications/index.js';
import { hasPermission, hasAnyPermission, hasClinicalPermission, PERMISSION_IDS } from '../utils/permissions.js';
import { log } from '../utils/logger.js';

/**
 * @param {{ anyOf?: number[] }} [options]
 * Si `anyOf` está definido, basta con uno de esos permisos (p. ej. panel logística).
 * Si `clinical` está definido, exige ese permiso clínico asignado de verdad (sin bypass de Admin).
 * Sin opciones: PANEL_ADMIN o TESTER (comportamiento histórico).
 */
const useAdminGuard = (options = {}) => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { notify } = useAdminNotifications();
  const { anyOf, clinical } = options;

  useEffect(() => {
    if (!token || !user) {
      notify({
        title: 'Sesión requerida',
        message: 'Por favor inicia sesión para acceder al panel administrativo.',
        variant: 'warning',
      });
      navigate('/401', { replace: true });
      return;
    }

    const hasAccess = clinical
      ? hasClinicalPermission(user, clinical)
      : Array.isArray(anyOf) && anyOf.length > 0
      ? hasAnyPermission(user, anyOf)
      : hasPermission(user, PERMISSION_IDS.PANEL_ADMIN)
        || hasPermission(user, PERMISSION_IDS.TESTER);

    if (!hasAccess) {
      if ('production' === 'development') {
        log('[useAdminGuard] Access denied:', {
          user,
          permissionIds: user?.permissionIds,
          anyOf,
          hasAccess,
        });
      }

      notify({
        title: 'Permisos insuficientes',
        message: clinical
          ? 'Esta sección tiene datos de salud: solo la ve la profesional con el permiso clínico asignado.'
          : 'No tienes los permisos necesarios para acceder al panel administrativo.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [navigate, notify, token, user, anyOf, clinical]);

  return { user, token };
};

export default useAdminGuard;
