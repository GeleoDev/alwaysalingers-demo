import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import { buildApiUrl } from '../../config/apiConfig.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';


import { logError } from '../../utils/logger.js';

const ChangePasswordPage = () => {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const { token, isAuthenticated } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated || !token) {
      navigate('/login', { replace: true, state: { from: '/change-password' } });
      return;
    }
    setReady(true);
  }, [isAuthenticated, token, navigate]);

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

  const validate = useCallback(() => {
    const validationErrors = {};

    if (!form.currentPassword) {
      validationErrors.currentPassword = 'Ingresá tu contraseña actual';
    }
    if (!form.newPassword) {
      validationErrors.newPassword = 'La nueva contraseña es obligatoria';
    } else if (form.newPassword.length < 8) {
      validationErrors.newPassword = 'Mínimo 8 caracteres';
    }
    if (!form.confirmPassword) {
      validationErrors.confirmPassword = 'Confirmá la nueva contraseña';
    } else if (form.newPassword !== form.confirmPassword) {
      validationErrors.confirmPassword = 'Las contraseñas no coinciden';
    }

    return validationErrors;
  }, [form.currentPassword, form.newPassword, form.confirmPassword]);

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
        const response = await fetch(buildApiUrl('/api/auth/change-password'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            currentPassword: form.currentPassword,
            newPassword: form.newPassword,
            confirmPassword: form.confirmPassword,
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          notify({
            message: data.message || 'Contraseña actualizada correctamente.',
            type: 'success',
          });
          setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } else {
          const errorText =
            data?.error ||
            data?.message ||
            'No se pudo actualizar la contraseña. Intentá de nuevo.';
          setErrors({ submit: errorText });
          notify({
            message: errorText,
            type: 'error',
          });
        }
      } catch (error) {
        logError('[ChangePasswordPage]', error);
        setErrors({ submit: 'Error de conexión. Intentá nuevamente.' });
        notify({
          message: 'Error de conexión. Intentá nuevamente.',
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [form.currentPassword, form.newPassword, form.confirmPassword, notify, token, validate],
  );

  if (!ready) {
    return (
      __html`<div class="login-page change-password-page"><div class="login-container"><div class="login-form-section"><div class="verifying-token"><div class="spinner"></div><p>Cargando…</p></div></div></div></div>`
    );
  }

  return (
    __html`<div class="login-page change-password-page"><div class="login-container"><div class="login-form-section"><div class="login-form-header"><h2>Cambiar contraseña</h2><p>Ingresá tu contraseña actual y elegí una nueva (mínimo 8 caracteres, mayúsculas, minúsculas y números).</p></div><form class="login-form"${__on("submit", handleSubmit)} novalidate>${errors.submit ? (
              __html`<div class="auth-message error" role="alert">${errors.submit}</div>`
            ) : null}<div class="form-group"><label for="currentPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Contraseña actual</label><input type="password" id="currentPassword" name="currentPassword"${__attr("value", form.currentPassword)}${__on("change", handleChange)}${__attr("class", `form-input${errors.currentPassword ? ' error' : ''}`)} autocomplete="current-password" required autofocus>${errors.currentPassword ? (
                __html`<div class="form-error">${errors.currentPassword}</div>`
              ) : null}</div><div class="form-group"><label for="newPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Nueva contraseña</label><input type="password" id="newPassword" name="newPassword"${__attr("value", form.newPassword)}${__on("change", handleChange)}${__attr("class", `form-input${errors.newPassword ? ' error' : ''}`)} autocomplete="new-password" required>${errors.newPassword ? __html`<div class="form-error">${errors.newPassword}</div>` : null}</div><div class="form-group"><label for="confirmPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Confirmar nueva contraseña</label><input type="password" id="confirmPassword" name="confirmPassword"${__attr("value", form.confirmPassword)}${__on("change", handleChange)}${__attr("class", `form-input${errors.confirmPassword ? ' error' : ''}`)} autocomplete="new-password" required>${errors.confirmPassword ? (
                __html`<div class="form-error">${errors.confirmPassword}</div>`
              ) : null}</div><button type="submit" class="login-submit"${__attr("disabled", loading)}><span class="auth-loading" aria-hidden="true"${__attr("style", { display: loading ? 'inline-block' : 'none' })}></span><i class="fas fa-check" aria-hidden="true"></i>${loading ? 'Guardando…' : 'Guardar contraseña'}</button></form><div class="register-link">${__h(Link, {to: "/", children: __lazy(() => __html`<i class="fas fa-arrow-left"></i>Volver al inicio`)})}</div></div></div></div>`
  );
};

export default ChangePasswordPage;
