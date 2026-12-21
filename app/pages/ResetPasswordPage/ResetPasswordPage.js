import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useState, useEffect, useCallback } from '../../lib/runtime.js';
import { useNavigate, useSearchParams, Link } from '../../lib/router.js';
import { buildApiUrl } from '../../config/apiConfig.js';
import { useNotifications } from '../../context/NotificationContext.js';


import { logError } from '../../utils/logger.js';

const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { notify } = useNotifications();

  const [form, setForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [userInfo, setUserInfo] = useState(null);

  // Verificar token al cargar
  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setVerifying(false);
        setTokenValid(false);
        notify({
          message: 'Token no proporcionado. Por favor, usa el enlace del correo.',
          type: 'error',
        });
        return;
      }

      try {
        const response = await fetch(buildApiUrl(`/api/auth/verify-reset-token?token=${token}`));
        const data = await response.json().catch(() => ({}));

        if (response.ok && data.valid) {
          setTokenValid(true);
          setUserInfo(data.user);
        } else {
          setTokenValid(false);
          notify({
            message: data.error || 'Token inválido o expirado. Por favor, solicita uno nuevo.',
            type: 'error',
          });
        }
      } catch (error) {
        logError('[ResetPasswordPage] Error verificando token:', error);
        setTokenValid(false);
        notify({
          message: 'Error al verificar el token. Intenta nuevamente.',
          type: 'error',
        });
      } finally {
        setVerifying(false);
      }
    };

    verifyToken();
  }, [token, notify]);

  const validate = useCallback(() => {
    const validationErrors = {};

    if (!form.newPassword) {
      validationErrors.newPassword = 'La nueva contraseña es obligatoria';
    } else if (form.newPassword.length < 8) {
      validationErrors.newPassword = 'La contraseña debe tener al menos 8 caracteres';
    }

    if (!form.confirmPassword) {
      validationErrors.confirmPassword = 'Confirma tu contraseña';
    } else if (form.newPassword !== form.confirmPassword) {
      validationErrors.confirmPassword = 'Las contraseñas no coinciden';
    }

    return validationErrors;
  }, [form.newPassword, form.confirmPassword]);

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();

      const validationErrors = validate();
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        return;
      }

      setErrors({});
      setLoading(true);

      try {
        const response = await fetch(buildApiUrl('/api/auth/reset-password'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            token,
            newPassword: form.newPassword,
            confirmPassword: form.confirmPassword,
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          notify({
            message: 'Contraseña actualizada exitosamente. Ya puedes iniciar sesión.',
            type: 'success',
          });
          setTimeout(() => {
            navigate('/login', { replace: true });
          }, 2000);
        } else {
          const errorText = data?.error || 'Error al actualizar la contraseña. Intenta nuevamente.';
          setErrors({ submit: errorText });
          notify({
            message: errorText,
            type: 'error',
          });
        }
      } catch (error) {
        logError('[ResetPasswordPage] Error:', error);
        setErrors({ submit: 'Error de conexión. Intenta nuevamente.' });
        notify({
          message: 'Error de conexión. Intenta nuevamente.',
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [token, form.newPassword, form.confirmPassword, navigate, notify, validate],
  );

  if (verifying) {
    return (
      __html`<div class="login-page reset-password-page"><div class="login-container"><div class="login-form-section"><div class="verifying-token"><div class="spinner"></div><p>Verificando token...</p></div></div></div></div>`
    );
  }

  if (!tokenValid) {
    return (
      __html`<div class="login-page reset-password-page"><div class="login-container"><div class="login-form-section"><div class="reset-password-error"><div class="error-icon"><i class="fas fa-exclamation-circle"></i></div><h3>Token inválido o expirado</h3><p>El enlace de recuperación no es válido o ha expirado. Por favor, solicita uno nuevo.</p><div class="reset-password-actions">${__h(Link, {to: "/forgot-password", className: "btn-request-new", children: __lazy(() => __html`<i class="fas fa-redo"></i>Solicitar nuevo enlace`)})}${__h(Link, {to: "/login", className: "btn-back-login", children: __lazy(() => __html`<i class="fas fa-arrow-left"></i>Volver al inicio de sesión`)})}</div></div></div></div></div>`
    );
  }

  return (
    __html`<div class="login-page reset-password-page"><div class="login-container"><div class="login-form-section"><div class="login-form-header"><h2>Restablecer Contraseña</h2>${userInfo && (
              __html`<p>Hola <strong>${userInfo.nombre} ${userInfo.apellido}</strong>, ingresa tu nueva contraseña</p>`
            )}</div><form class="login-form"${__on("submit", handleSubmit)} novalidate>${errors.submit ? (
              __html`<div class="auth-message error" role="alert">${errors.submit}</div>`
            ) : null}<div class="form-group"><label for="newPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Nueva Contraseña</label><input type="password" id="newPassword" name="newPassword"${__attr("value", form.newPassword)}${__on("change", handleChange)}${__attr("class", `form-input${errors.newPassword ? ' error' : ''}`)} placeholder="Mínimo 8 caracteres" autocomplete="new-password" required autofocus>${errors.newPassword ? __html`<div class="form-error">${errors.newPassword}</div>` : null}<div class="form-help"><i class="fas fa-info-circle"></i>La contraseña debe tener al menos 8 caracteres</div></div><div class="form-group"><label for="confirmPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Confirmar Contraseña</label><input type="password" id="confirmPassword" name="confirmPassword"${__attr("value", form.confirmPassword)}${__on("change", handleChange)}${__attr("class", `form-input${errors.confirmPassword ? ' error' : ''}`)} placeholder="Confirma tu contraseña" autocomplete="new-password" required>${errors.confirmPassword ? (
                __html`<div class="form-error">${errors.confirmPassword}</div>`
              ) : null}</div><button type="submit" class="login-submit"${__attr("disabled", loading)}><span class="auth-loading" aria-hidden="true"${__attr("style", { display: loading ? 'inline-block' : 'none' })}></span><i class="fas fa-key" aria-hidden="true"></i>${loading ? 'Actualizando...' : 'Actualizar Contraseña'}</button></form><div class="register-link">${__h(Link, {to: "/login", children: __lazy(() => __html`<i class="fas fa-arrow-left"></i>Volver al inicio de sesión`)})}</div></div></div></div>`
  );
};

export default ResetPasswordPage;

