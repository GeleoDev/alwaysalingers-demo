import { html as __html, h as __h, lazyChildren as __lazy } from '../lib/runtime.js';
import { ENV } from '../lib/env.js';
import { hardNavigate } from '../lib/router.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from '../lib/runtime.js';
import { log, warn } from '../utils/logger.js';
import { buildApiUrl } from '../config/apiConfig.js';
import { setCsrfToken } from '../utils/apiSession.js';

const isBrowser = typeof window !== 'undefined';
const SESSION_FLAG = 'aa_has_session';

const normalizePermissions = (permissions) => {
  if (!permissions) return [];

  try {
    if (typeof permissions === 'string') {
      const parsed = JSON.parse(permissions);
      if (Array.isArray(parsed)) {
        permissions = parsed;
      }
    }
  } catch {
    // ignore parse errors, fall back to original value
  }

  const list = Array.isArray(permissions) ? permissions : [];
  const normalized = list
    .map((permission) => {
      if (typeof permission === 'string') return permission.trim();
      if (permission && typeof permission === 'object') {
        return (permission.name || permission.nombre || '').trim();
      }
      return null;
    })
    .filter(Boolean);
  
  // Debug logging (solo en desarrollo)
  if ('production' === 'development' && normalized.length > 0) {
    log('[AuthContext] Permisos normalizados:', normalized);
  }
  
  return normalized;
};

const normalizeUser = (rawUser) => {
  if (!rawUser) {
    return null;
  }

  let userObject = rawUser;
  if (typeof rawUser === 'string') {
    try {
      userObject = JSON.parse(rawUser);
    } catch (error) {
      warn('[AuthContext] Error parsing user data', error);
      return null;
    }
  }

  if (!userObject || typeof userObject !== 'object') {
    return null;
  }

  const firstName = userObject.name || userObject.nombre || '';
  const lastName = userObject.apellido || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Usuario';

  // Obtener permisos (el servidor envía 'permisos' en español, pero también puede venir 'permissions' en inglés)
  const rawPermissions = userObject.permisos || userObject.permissions;
  const normalizedPermissions = normalizePermissions(rawPermissions);
  
  // Obtener IDs de permisos (el servidor envía 'permisosIds' en español, pero también puede venir 'permissionIds' en inglés)
  const rawPermissionIds = userObject.permisosIds || userObject.permissionIds || [];
  const normalizedPermissionIds = Array.isArray(rawPermissionIds) 
    ? rawPermissionIds.map(id => typeof id === 'number' ? id : parseInt(id, 10)).filter(id => !isNaN(id))
    : [];
  
  // Obtener roles (el servidor puede enviar 'roles' como array)
  const rawRoles = userObject.roles || [];
  const normalizedRoles = Array.isArray(rawRoles) ? rawRoles : [];

  // Debug logging (solo en desarrollo)
  if ('production' === 'development' && rawPermissions) {
    log('[AuthContext] Normalizando usuario:', {
      rawPermissions,
      normalizedPermissions,
      rawPermissionIds,
      normalizedPermissionIds,
      hasPanelAdmin: normalizedPermissions.some(p => {
        const pStr = String(p || '').trim().toLowerCase().replace(/\s+/g, '');
        return pStr === 'paneladmin';
      }),
      hasPanelAdminId: normalizedPermissionIds.includes(741258), // ID correcto según init-roles-permissions.js
    });
  }

  return {
    id: userObject.id || userObject._id || userObject.userId || null,
    name: fullName,
    email: userObject.email || userObject.correo || '',
    role: userObject.rol || userObject.role || 'Usuario', // Priorizar 'rol' (español) del backend
    rolId: userObject.rolId || userObject.roleId || null, // ID del rol para compatibilidad
    permissions: normalizedPermissions,
    permissionIds: normalizedPermissionIds, // IDs de permisos para verificación segura
    roles: normalizedRoles, // Array de roles (many-to-many)
    raw: userObject,
  };
};

const readAuthState = () => {
  if (!isBrowser) {
    return {
      token: null,
      user: null,
      isAuthenticated: false,
      permissions: [],
      permissionIds: [],
    };
  }

  const hasSession = window.sessionStorage.getItem(SESSION_FLAG) === '1';
  const rawUser = window.sessionStorage.getItem('user');
  const user = hasSession ? normalizeUser(rawUser) : null;

  return {
    token: user ? 'session' : null,
    user,
    isAuthenticated: Boolean(user),
    permissions: user?.permissions || [],
    permissionIds: user?.permissionIds || [],
  };
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [authState, setAuthState] = useState(() => readAuthState());
  // true cuando terminó de verificarse la sesión con el server (cookie).
  const [sessionChecked, setSessionChecked] = useState(false);
  const sessionVersion = useRef(0);

  const refresh = useCallback(() => {
    setAuthState(readAuthState());
  }, []);

  const clearStoredCredentials = useCallback(() => {
    if (!isBrowser) return;
    setCsrfToken(null);
    ['authToken', 'token', 'userData', 'user'].forEach((key) => {
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        warn('[AuthContext] Unable to clear localStorage key', key, error);
      }
    });
    try {
      window.sessionStorage.removeItem(SESSION_FLAG);
      window.sessionStorage.removeItem('user');
    } catch (error) {
      warn('[AuthContext] Unable to clear sessionStorage', error);
    }
  }, []);

  const setSession = useCallback(
    (session) => {
      if (!session || !session.user) {
        clearStoredCredentials();
        setAuthState({
          token: null,
          user: null,
          isAuthenticated: false,
          permissions: [],
          permissionIds: [],
        });
        return;
      }

      const normalizedUser = normalizeUser(session.user);
      if (!normalizedUser) {
        warn('[AuthContext] Unable to normalize user payload during setSession');
        return;
      }

      setCsrfToken(session.csrfToken);
      sessionVersion.current += 1;
      if (isBrowser) {
        ['authToken', 'token', 'userData', 'user'].forEach((key) => {
          try {
            window.localStorage.removeItem(key);
          } catch (error) {
            warn('[AuthContext] Unable to clear legacy auth key', key, error);
          }
        });
        window.sessionStorage.setItem(SESSION_FLAG, '1');
        window.sessionStorage.setItem('user', JSON.stringify(session.user));
      }

      setAuthState({
        token: 'session',
        user: normalizedUser,
        isAuthenticated: true,
        permissions: normalizedUser.permissions || [],
        permissionIds: normalizedUser.permissionIds || [],
      });
    },
    [clearStoredCredentials],
  );

  const logout = useCallback(
    (options = {}) => {
      if (isBrowser) {
        const csrf = window.sessionStorage.getItem(SESSION_FLAG);
        if (csrf) {
          fetch(buildApiUrl('/api/auth/logout'), { method: 'POST', keepalive: true }).catch(() => {});
        }
      }
      clearStoredCredentials();
      setAuthState({
        token: null,
        user: null,
        isAuthenticated: false,
        permissions: [],
      });

      if (isBrowser) {
        window.dispatchEvent(new CustomEvent('userLoggedOut'));
        const redirectTarget = options.redirectTo || '/';
        if (options.shouldRedirect !== false) {
          hardNavigate(redirectTarget);
        }
      }
    },
    [clearStoredCredentials],
  );

  useEffect(() => {
    if (!isBrowser) return undefined;

    const restoreSession = async () => {
      const startedAt = sessionVersion.current;
      try {
        let response = await fetch(buildApiUrl('/api/auth/verify'));
        if (sessionVersion.current !== startedAt) return;
        if (!response.ok) {
          const failure = await response.json().catch(() => ({}));
          if (failure.csrfToken) setCsrfToken(failure.csrfToken);
          response = await fetch(buildApiUrl('/api/auth/refresh'), { method: 'POST' });
        }
        if (sessionVersion.current !== startedAt) return;
        if (!response.ok) {
          clearStoredCredentials();
          setAuthState({
            token: null,
            user: null,
            isAuthenticated: false,
            permissions: [],
            permissionIds: [],
          });
          return;
        }
        const data = await response.json();
        if (sessionVersion.current !== startedAt) return;
        if (data.user) {
          setSession({ user: data.user, csrfToken: data.csrfToken });
        }
      } catch (error) {
        warn('[AuthContext] No se pudo restaurar la sesión', error);
      }
    };

    restoreSession().finally(() => setSessionChecked(true));
    return undefined;
  }, [clearStoredCredentials, setSession]);

  const contextValue = useMemo(
    () => ({
      token: authState.token,
      user: authState.user,
      permissions: authState.permissions,
      permissionIds: authState.permissionIds || [],
      isAuthenticated: authState.isAuthenticated,
      sessionChecked,
      setSession,
      refresh,
      logout,
    }),
    [authState, sessionChecked, logout, refresh, setSession],
  );

  return __h(AuthContext.Provider, {value: contextValue, children: __lazy(() => __html`${children}`)});
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

