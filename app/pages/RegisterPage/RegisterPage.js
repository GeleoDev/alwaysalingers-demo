import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useMemo, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';

import { buildApiUrl } from '../../config/apiConfig.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { logError } from '../../utils/logger.js';

const initialFormState = {
  nombre: '',
  apellido: '',
  email: '',
  password: '',
  confirmPassword: '',
  aceptoTerminos: false,
  aceptoNewsletter: false,
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const evaluatePasswordStrength = (password) => {
  if (!password) {
    return { label: 'Ingresa una contraseña', className: '' };
  }

  let strength = 0;
  if (password.length >= 6) strength += 1;
  if (password.length >= 8) strength += 1;
  if (/[a-z]/.test(password)) strength += 1;
  if (/[A-Z]/.test(password)) strength += 1;
  if (/[0-9]/.test(password) || /[^A-Za-z]/.test(password)) strength += 1;

  if (strength <= 1) {
    return { label: 'Muy débil', className: 'strength-weak' };
  }

  if (strength === 2) {
    return { label: 'Débil', className: 'strength-fair' };
  }

  if (strength === 3) {
    return { label: 'Buena', className: 'strength-good' };
  }

  return { label: 'Muy fuerte', className: 'strength-strong' };
};

const RegisterPage = () => {
  const [form, setForm] = useState(initialFormState);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(evaluatePasswordStrength(''));

  const { notify } = useNotifications();
  const navigate = useNavigate();

  const hasErrors = useMemo(() => Object.keys(errors).length > 0, [errors]);

  const handleInputChange = useCallback((event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));

    if (name === 'password') {
      setPasswordStrength(evaluatePasswordStrength(value));
    }

    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const handleCheckboxChange = useCallback((event) => {
    const { name, checked } = event.target;
    setForm((prev) => ({ ...prev, [name]: checked }));
  }, []);

  const validate = useCallback(() => {
    const validationErrors = {};

    if (!form.nombre.trim()) {
      validationErrors.nombre = 'El nombre es obligatorio';
    }

    if (!form.apellido.trim()) {
      validationErrors.apellido = 'El apellido es obligatorio';
    }

    if (!form.email.trim()) {
      validationErrors.email = 'El correo es obligatorio';
    } else if (!emailRegex.test(form.email.trim())) {
      validationErrors.email = 'Ingresa un correo válido';
    }

    if (!form.password) {
      validationErrors.password = 'La contraseña es obligatoria';
    } else if (form.password.length < 8) {
      validationErrors.password = 'La contraseña debe tener al menos 8 caracteres';
    } else if (!/[a-z]/.test(form.password) || !/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      validationErrors.password = 'Usá al menos una mayúscula, una minúscula y un número';
    }

    if (!form.confirmPassword) {
      validationErrors.confirmPassword = 'Debes confirmar la contraseña';
    } else if (form.password !== form.confirmPassword) {
      validationErrors.confirmPassword = 'Las contraseñas no coinciden';
    }

    return validationErrors;
  }, [form.apellido, form.confirmPassword, form.email, form.nombre, form.password]);

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setMessage(null);

      const validationErrors = validate();
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        return;
      }

      if (!form.aceptoTerminos) {
        setMessage({
          type: 'error',
          text: 'Debes aceptar los términos y condiciones para continuar.',
        });
        return;
      }

      setErrors({});
      setLoading(true);

      try {
        const response = await fetch(buildApiUrl('/api/user'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nombre: form.nombre.trim(),
            apellido: form.apellido.trim(),
            email: form.email.trim(),
            password: form.password,
            aceptoTerminos: true,
            suscritoNewsletter: form.aceptoNewsletter,
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          setMessage({
            type: 'success',
            text: '¡Cuenta creada exitosamente! Ahora puedes iniciar sesión.',
          });
          notify({ message: 'Cuenta creada correctamente. Revisa tu correo para más detalles.', type: 'success' });
          setTimeout(() => {
            navigate('/login', { replace: true });
          }, 1800);
        } else {
          const errorText = data?.error || 'Error al crear la cuenta. Inténtalo nuevamente.';
          setMessage({ type: 'error', text: errorText });
        }
      } catch (error) {
        logError('[RegisterPage] Error registrando usuario', error);
        setMessage({ type: 'error', text: 'Error de conexión. Intenta nuevamente.' });
      } finally {
        setLoading(false);
      }
    },
    [
      form.aceptoNewsletter,
      form.aceptoTerminos,
      form.apellido,
      form.email,
      form.nombre,
      form.password,
      navigate,
      notify,
      validate,
    ],
  );

  return (
    __html`<div class="register-page" role="main"><div class="register-container"><div class="register-form-section"><div class="register-form-header"><h2>Crear Cuenta</h2><p>Completa tus datos para comenzar tu aventura educativa</p></div><form class="register-form"${__on("submit", handleSubmit)} novalidate>${message ? (
              __html`<div${__attr("class", `auth-message ${message.type === 'error' ? 'error' : 'success'}`)} role="alert">${message.text}</div>`
            ) : null}<div class="form-row"><div class="form-group"><label for="registerNombre" class="form-label"><i class="fas fa-user" aria-hidden="true"></i>Nombre</label><input type="text" id="registerNombre" name="nombre"${__attr("value", form.nombre)}${__on("change", handleInputChange)}${__attr("class", `form-input${errors.nombre ? ' error' : ''}`)} placeholder="Tu nombre" autocomplete="given-name" required>${errors.nombre ? __html`<div class="form-error">${errors.nombre}</div>` : null}</div><div class="form-group"><label for="registerApellido" class="form-label"><i class="fas fa-user" aria-hidden="true"></i>Apellido</label><input type="text" id="registerApellido" name="apellido"${__attr("value", form.apellido)}${__on("change", handleInputChange)}${__attr("class", `form-input${errors.apellido ? ' error' : ''}`)} placeholder="Tu apellido" autocomplete="family-name" required>${errors.apellido ? __html`<div class="form-error">${errors.apellido}</div>` : null}</div></div><div class="form-group"><label for="registerEmail" class="form-label"><i class="fas fa-envelope" aria-hidden="true"></i>Correo Electrónico</label><input type="email" id="registerEmail" name="email"${__attr("value", form.email)}${__on("change", handleInputChange)}${__attr("class", `form-input${errors.email ? ' error' : ''}`)} placeholder="tu@email.com" autocomplete="email" required>${errors.email ? __html`<div class="form-error">${errors.email}</div>` : null}</div><div class="form-group"><label for="registerPassword" class="form-label"><i class="fas fa-lock" aria-hidden="true"></i>Contraseña</label><input type="password" id="registerPassword" name="password"${__attr("value", form.password)}${__on("change", handleInputChange)}${__attr("class", `form-input${errors.password ? ' error' : ''}`)} placeholder="Mínimo 6 caracteres" autocomplete="new-password" required><div class="password-strength" aria-live="polite"><div class="strength-bar"><div${__attr("class", `strength-fill ${passwordStrength.className}`)}></div></div><span>${passwordStrength.label}</span></div>${errors.password ? __html`<div class="form-error">${errors.password}</div>` : null}</div><div class="form-group"><label for="registerConfirmPassword" class="form-label"><i class="fas fa-check-circle" aria-hidden="true"></i>Confirmar Contraseña</label><input type="password" id="registerConfirmPassword" name="confirmPassword"${__attr("value", form.confirmPassword)}${__on("change", handleInputChange)}${__attr("class", `form-input${errors.confirmPassword ? ' error' : ''}`)} placeholder="Repite tu contraseña" autocomplete="new-password" required>${errors.confirmPassword ? (
                __html`<div class="form-error">${errors.confirmPassword}</div>`
              ) : null}</div><div class="terms-checkbox"><input type="checkbox" id="aceptoTerminos" name="aceptoTerminos"${__attr("checked", form.aceptoTerminos)}${__on("change", handleCheckboxChange)} required><label for="aceptoTerminos">Acepto los${' '}${__h(Link, {to: "/terminos", target: "_blank", rel: "noopener", children: __lazy(() => __html`Términos y Condiciones`)})}${' '}y la${' '}${__h(Link, {to: "/privacidad", target: "_blank", rel: "noopener", children: __lazy(() => __html`Política de Privacidad`)})}</label></div><div class="terms-checkbox"><input type="checkbox" id="aceptoNewsletter" name="aceptoNewsletter"${__attr("checked", form.aceptoNewsletter)}${__on("change", handleCheckboxChange)}><label for="aceptoNewsletter">Quiero recibir noticias y actualizaciones sobre cursos y eventos</label></div><button type="submit" class="register-submit"${__attr("disabled", loading || hasErrors)}><span class="auth-loading" aria-hidden="true"${__attr("style", { display: loading ? 'inline-block' : 'none' })}></span><i class="fas fa-user-plus" aria-hidden="true"></i>Crear Mi Cuenta</button></form><div class="login-link"><p>¿Ya tienes una cuenta?</p>${__h(Link, {to: "/login", children: __lazy(() => __html`Inicia sesión aquí`)})}</div></div></div></div>`
  );
};

export default RegisterPage;

