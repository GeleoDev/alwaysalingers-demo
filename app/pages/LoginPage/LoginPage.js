import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useMemo, useState } from '../../lib/runtime.js';
import { Link, useLocation, useNavigate } from '../../lib/router.js';

import { buildApiUrl } from '../../config/apiConfig.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { logError } from '../../utils/logger.js';

const initialFormState = {
  email: '',
  password: '',
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LoginPage = () => {
  const [form, setForm] = useState(initialFormState);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const { setSession } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  // Volver a la página protegida que pidió el login (solo rutas internas).
  const from = location.state?.from;
  const safeFrom = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';

  const hasErrors = useMemo(() => Object.keys(errors).length > 0, [errors]);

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

    if (!form.email.trim()) {
      validationErrors.email = 'El correo es obligatorio';
    } else if (!emailRegex.test(form.email.trim())) {
      validationErrors.email = 'Ingresa un correo válido';
    }

    if (!form.password) {
      validationErrors.password = 'La contraseña es obligatoria';
    }

    return validationErrors;
  }, [form.email, form.password]);

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setMessage(null);

      const validationErrors = validate();
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        return;
      }

      setErrors({});
      setLoading(true);

      try {
        const response = await fetch(buildApiUrl('/api/auth/login'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: form.email.trim(),
            password: form.password,
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          setSession({ user: data.user, csrfToken: data.csrfToken });
          window.dispatchEvent(new CustomEvent('userLoggedIn', { detail: data.user }));
          setMessage({ type: 'success', text: '¡Inicio de sesión exitoso!' });
          notify({ message: 'Sesión iniciada correctamente.', type: 'success' });

          setTimeout(() => {
            navigate(safeFrom, { replace: true });
          }, 1200);
        } else {
          const errorText = data?.error || 'Error al iniciar sesión. Verifica tus credenciales.';
          setMessage({ type: 'error', text: errorText });
        }
      } catch (err) {
        logError('[LoginPage] Error iniciando sesión', err);
        setMessage({ type: 'error', text: 'Error de conexión. Intenta nuevamente.' });
      } finally {
        setLoading(false);
      }
    },
    [form.email, form.password, navigate, notify, safeFrom, setSession, validate],
  );

  const handleForgotPassword = useCallback(
    (event) => {
      event.preventDefault();
      navigate('/forgot-password');
    },
    [navigate],
  );

  return (
    __html`<div class="login-page" role="main"><div class="login-container"><div class="login-form-section"><div class="login-form-header"><h2>Iniciar Sesión</h2><p>Ingresa tus credenciales para acceder a tu cuenta</p></div><form class="login-form"${__on("submit", handleSubmit)} novalidate>${message ? (
              __html`<div${__attr("class", `auth-message ${message.type === 'error' ? 'error' : 'success'}`)} role="alert">${message.text}</div>`
            ) : null}<div class="form-group"><label for="loginEmail" class="form-label"><i class="fas fa-envelope" aria-hidden="true"></i>Correo Electrónico</label><input type="email" id="loginEmail" name="email"${__attr("value", form.email)}${__on("change", handleChange)}${__attr("class", `form-input${errors.email ? ' error' : ''}`)} placeholder="tu@email.com" autocomplete="email" required>${errors.email ? __html`<div class="form-error">${errors.email}</div>` : null}</div><div class="form-group"><label for="loginPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Contraseña</label><input type="password" id="loginPassword" name="password"${__attr("value", form.password)}${__on("change", handleChange)}${__attr("class", `form-input${errors.password ? ' error' : ''}`)} placeholder="Tu contraseña" autocomplete="current-password" required>${errors.password ? __html`<div class="form-error">${errors.password}</div>` : null}</div><div class="login-options"><button type="button"${__on("click", handleForgotPassword)} class="forgot-password-btn" aria-label="Recuperar contraseña"><i class="fas fa-key" aria-hidden="true"></i>¿Olvidaste tu contraseña?</button></div><button type="submit" class="login-submit"${__attr("disabled", loading || hasErrors)}><span class="auth-loading" aria-hidden="true"${__attr("style", { display: loading ? 'inline-block' : 'none' })}></span><i class="fas fa-sign-in-alt" aria-hidden="true"></i>Iniciar Sesión</button></form><div class="register-link"><p>¿No tienes una cuenta?</p>${__h(Link, {to: "/register", children: __lazy(() => __html`¡Regístrate aquí!`)})}</div></div></div></div>`
  );
};

export default LoginPage;





