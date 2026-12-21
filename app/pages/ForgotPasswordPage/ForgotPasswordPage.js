import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useState, useCallback } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import { buildApiUrl } from '../../config/apiConfig.js';
import { useNotifications } from '../../context/NotificationContext.js';


import { logError } from '../../utils/logger.js';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const { notify } = useNotifications();
  const navigate = useNavigate();

  const validateEmail = useCallback((emailValue) => {
    if (!emailValue.trim()) {
      return 'El correo es obligatorio';
    }
    if (!emailRegex.test(emailValue.trim())) {
      return 'Ingresa un correo válido';
    }
    return '';
  }, []);

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setError('');
      setSuccess(false);

      const emailError = validateEmail(email);
      if (emailError) {
        setError(emailError);
        return;
      }

      setLoading(true);

      try {
        const response = await fetch(buildApiUrl('/api/auth/forgot-password'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          setSuccess(true);
          notify({
            message: 'Si el email existe, recibirás un correo con instrucciones para recuperar tu contraseña.',
            type: 'success',
          });
        } else {
          const errorText = data?.error || 'Error al procesar la solicitud. Intenta nuevamente.';
          setError(errorText);
          notify({
            message: errorText,
            type: 'error',
          });
        }
      } catch (error) {
        logError('[ForgotPasswordPage] Error:', error);
        setError('Error de conexión. Intenta nuevamente.');
        notify({
          message: 'Error de conexión. Intenta nuevamente.',
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [email, notify, validateEmail],
  );

  const handleEmailChange = useCallback((event) => {
    setEmail(event.target.value);
    if (error) setError('');
  }, [error]);

  return (
    __html`<div class="login-page forgot-password-page"><div class="login-container"><div class="login-form-section"><div class="login-form-header"><h2>Recuperar Contraseña</h2><p>Ingresa tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña</p></div>${success ? (
            __html`<div class="forgot-password-success"><div class="success-icon"><i class="fas fa-check-circle"></i></div><h3>¡Correo enviado!</h3><p>Si el email <strong>${email}</strong> existe en nuestro sistema, recibirás un correo con instrucciones para recuperar tu contraseña.</p><p class="success-note"><i class="fas fa-info-circle"></i>Revisa tu bandeja de entrada y la carpeta de spam. El enlace expirará en 1 hora.</p><div class="forgot-password-actions">${__h(Link, {to: "/login", className: "btn-back-login", children: __lazy(() => __html`<i class="fas fa-arrow-left"></i>Volver al inicio de sesión`)})}</div></div>`
          ) : (
            __html`<form class="login-form"${__on("submit", handleSubmit)} novalidate><div class="form-group"><label for="forgotEmail" class="form-label"><i class="fas fa-envelope" aria-hidden="true"></i>Correo Electrónico</label><input type="email" id="forgotEmail" name="email"${__attr("value", email)}${__on("change", handleEmailChange)}${__attr("class", `form-input${error ? ' error' : ''}`)} placeholder="tu@email.com" autocomplete="email" required autofocus>${error ? __html`<div class="form-error">${error}</div>` : null}</div><button type="submit" class="login-submit"${__attr("disabled", loading)}><span class="auth-loading" aria-hidden="true"${__attr("style", { display: loading ? 'inline-block' : 'none' })}></span><i class="fas fa-paper-plane" aria-hidden="true"></i>${loading ? 'Enviando...' : 'Enviar enlace de recuperación'}</button></form>`
          )}<div class="register-link">${__h(Link, {to: "/login", children: __lazy(() => __html`<i class="fas fa-arrow-left"></i>Volver al inicio de sesión`)})}</div></div></div></div>`
  );
};

export default ForgotPasswordPage;

