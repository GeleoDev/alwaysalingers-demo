import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { Button, Card, Form, Nav, Spinner } from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { buildApiUrl } from '../../config/apiConfig.js';


import { logError } from '../../utils/logger.js';

const TAB_MAILING = 'mailing';
const TAB_PRODUCTO = 'producto';

const TEMPLATE_UI = {
  purchase_demo: { icon: 'bi-bag-check-fill', label: 'Compra' },
  novedades_bloque: { icon: 'bi-megaphone-fill', label: 'Novedades' },
  recordatorio_simple: { icon: 'bi-bell-fill', label: 'Recordatorio' },
  staff_notify_demo: { icon: 'bi-inboxes-fill', label: 'Reenvío interno' },
};

const AdminPruebasInner = () => {
  const { user, token } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  const canTester = useMemo(() => hasPermission(user, PERMISSION_IDS.TESTER), [user]);

  const [activeTab, setActiveTab] = useState(TAB_MAILING);
  const [emailQuery, setEmailQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [sendingId, setSendingId] = useState(null);

  const [grantCourses, setGrantCourses] = useState([]);
  const [loadingGrantCourses, setLoadingGrantCourses] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [grantingCourse, setGrantingCourse] = useState(false);

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }),
    [token],
  );

  useEffect(() => {
    if (user && !canTester) {
      notify({
        title: 'Acceso denegado',
        message: 'Necesitás el permiso Tester para usar el panel Pruebas.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, canTester, navigate, notify]);

  const loadTemplates = useCallback(async () => {
    if (!token || !canTester) return;
    setLoadingTemplates(true);
    try {
      const res = await fetch(buildApiUrl('/api/user/tester/mailing/templates'), {
        headers: authHeaders,
      });
      if (res.status === 403) {
        notify({ title: 'Sin permiso', message: 'No tenés permiso Tester.', variant: 'error' });
        setTemplates([]);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTemplates(Array.isArray(data.templates) ? data.templates : []);
    } catch (e) {
      logError('[AdminPruebas] templates', e);
      notify({
        title: 'Error',
        message: 'No se pudieron cargar las plantillas de correo.',
        variant: 'error',
      });
    } finally {
      setLoadingTemplates(false);
    }
  }, [token, canTester, authHeaders, notify]);

  const loadGrantCourses = useCallback(async () => {
    if (!token || !canTester) return;
    setLoadingGrantCourses(true);
    try {
      const res = await fetch(buildApiUrl('/api/user/tester/grant/courses'), {
        headers: authHeaders,
      });
      if (res.status === 403) {
        notify({ title: 'Sin permiso', message: 'No tenés permiso Tester.', variant: 'error' });
        setGrantCourses([]);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setGrantCourses(Array.isArray(data.courses) ? data.courses : []);
    } catch (e) {
      logError('[AdminPruebas] grant courses', e);
      notify({
        title: 'Error',
        message: 'No se pudo cargar el listado de cursos.',
        variant: 'error',
      });
    } finally {
      setLoadingGrantCourses(false);
    }
  }, [token, canTester, authHeaders, notify]);

  useEffect(() => {
    if (canTester) {
      loadTemplates();
      loadGrantCourses();
    }
  }, [canTester, loadTemplates, loadGrantCourses]);

  const handleSearchUser = async (e) => {
    e.preventDefault();
    const q = emailQuery.trim();
    if (!q) {
      notify({ title: 'Email', message: 'Ingresá un email para buscar.', variant: 'warning' });
      return;
    }
    setSearching(true);
    setTargetUser(null);
    try {
      const url = `${buildApiUrl('/api/user/tester/mailing/user')}?email=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: authHeaders });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        notify({ title: 'No encontrado', message: 'No hay usuario con ese email.', variant: 'warning' });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setTargetUser(data);
      notify({ title: 'Listo', message: `Usuario encontrado: ${data.email}`, variant: 'success' });
    } catch (err) {
      logError('[AdminPruebas] search', err);
      notify({
        title: 'Error',
        message: err.message || 'No se pudo buscar el usuario.',
        variant: 'error',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSendSample = async (templateId) => {
    if (!targetUser?.id) {
      notify({
        title: 'Destinatario',
        message: 'Buscá primero un usuario por email.',
        variant: 'warning',
      });
      return;
    }
    setSendingId(templateId);
    try {
      const res = await fetch(buildApiUrl('/api/user/tester/mailing/send-sample'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ userId: targetUser.id, templateId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 503) {
        notify({
          title: 'SMTP',
          message: data.error || 'Correo no configurado en el servidor.',
          variant: 'error',
        });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || data.details || `HTTP ${res.status}`);
      }
      notify({
        title: 'Enviado',
        message: `Correo de prueba enviado a ${data.to || targetUser.email}`,
        variant: 'success',
      });
    } catch (err) {
      logError('[AdminPruebas] send', err);
      notify({
        title: 'Error al enviar',
        message: err.message || 'Falló el envío.',
        variant: 'error',
      });
    } finally {
      setSendingId(null);
    }
  };

  const handleGrantCourse = async () => {
    if (!targetUser?.id) {
      notify({
        title: 'Destinatario',
        message: 'Buscá primero un usuario por email.',
        variant: 'warning',
      });
      return;
    }
    const courseId = parseInt(String(selectedCourseId), 10);
    if (!courseId || Number.isNaN(courseId)) {
      notify({ title: 'Curso', message: 'Elegí un curso de la lista.', variant: 'warning' });
      return;
    }
    setGrantingCourse(true);
    try {
      const res = await fetch(buildApiUrl('/api/user/tester/grant/course'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ userId: targetUser.id, courseId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        notify({
          title: 'Sin cambios',
          message: data.error || 'Ese usuario ya tenía el curso.',
          variant: 'warning',
        });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || data.details || `HTTP ${res.status}`);
      }
      const mailOk = Boolean(data.emailSent);
      const mailHint = data.mailWarning
        ? ` ${data.mailWarning}`
        : '';
      const mailLine = mailOk
        ? ` Se envió el mismo correo de confirmación de compra que tras un pago (orden ${data.orderNumber || '—'}).`
        : mailHint;
      notify({
        title: mailOk ? 'Listo' : 'Curso asignado',
        message: `“${data.courseName || 'Curso'}” quedó habilitado para ${targetUser.email}.${mailLine}`,
        variant: mailOk ? 'success' : data.mailWarning ? 'warning' : 'success',
      });
    } catch (err) {
      logError('[AdminPruebas] grant course', err);
      notify({
        title: 'Error',
        message: err.message || 'No se pudo asignar el curso.',
        variant: 'error',
      });
    } finally {
      setGrantingCourse(false);
    }
  };

  if (!user || !canTester) {
    return null;
  }

  return (
    __html`<div class="admin-page">${__h(AdminSidebar, {activeKey: "pruebas", onNavigate: (item) => {
          if (item.path) navigate(item.path);
        }})}<div class="admin-content"><div class="admin-header admin-pruebas-header"><div class="admin-pruebas-header-text"><h1 class="admin-title mb-1"><span class="admin-pruebas-header-icon" aria-hidden><i class="bi bi-flask"></i></span>Pruebas</h1><p class="admin-subtitle mb-0">Herramientas de QA · requiere permiso <span class="admin-pruebas-badge">Tester</span></p></div></div><div class="admin-pruebas-tabbar-wrap">${__h(Nav, {variant: "pills", className: "admin-pruebas-tabs", activeKey: activeTab, onSelect: (k) => k && setActiveTab(k), children: __lazy(() => __html`${__h(Nav.Item, {children: __lazy(() => __html`${__h(Nav.Link, {className: "admin-pruebas-tab-link", eventKey: TAB_MAILING, children: __lazy(() => __html`<i class="bi bi-envelope-paper-fill me-2" aria-hidden></i>Mailing<span class="admin-pruebas-tab-hint d-none d-md-inline">Correos de muestra</span>`)})}`)})}${__h(Nav.Item, {children: __lazy(() => __html`${__h(Nav.Link, {className: "admin-pruebas-tab-link", eventKey: TAB_PRODUCTO, children: __lazy(() => __html`<i class="bi bi-mortarboard-fill me-2" aria-hidden></i>Producto<span class="admin-pruebas-tab-hint d-none d-md-inline">Asignar curso</span>`)})}`)})}`)})}</div><div class="admin-pruebas-max"><section class="admin-pruebas-panel admin-pruebas-panel--search"><div class="admin-pruebas-panel-head"><h2 class="admin-pruebas-panel-title"><i class="bi bi-person-search me-2 text-primary" aria-hidden></i>Destinatario</h2><p class="admin-pruebas-panel-lead">Buscá un usuario registrado; aplica a mailing de prueba y a la asignación de cursos.</p></div>${__h(Form, {onSubmit: handleSearchUser, className: "admin-pruebas-search-form", children: __lazy(() => __html`${__h(Form.Group, {className: "admin-pruebas-search-field", children: __lazy(() => __html`${__h(Form.Label, {className: "text-secondary small fw-semibold text-uppercase letter-spacing-tight", children: __lazy(() => __html`Email`)})}${__h(Form.Control, {type: "email", size: "lg", placeholder: "nombre@dominio.com", value: emailQuery, onChange: (ev) => setEmailQuery(ev.target.value), autoComplete: "off", className: "admin-pruebas-input"})}`)})}<div class="admin-pruebas-search-actions">${__h(Button, {type: "submit", variant: "primary", size: "lg", className: "admin-pruebas-btn-search", disabled: searching, children: __lazy(() => __html`${searching ? (
                    __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Buscando…`
                  ) : (
                    __html`<i class="bi bi-search me-2" aria-hidden></i>Buscar usuario`
                  )}`)})}</div>`)})}${targetUser ? (
              __html`<div class="admin-pruebas-recipient"><div class="admin-pruebas-recipient-avatar" aria-hidden>${(targetUser.nombre || '?').trim().charAt(0).toUpperCase()}</div><div class="admin-pruebas-recipient-body"><div class="admin-pruebas-recipient-label">Usuario seleccionado</div><div class="admin-pruebas-recipient-name">${targetUser.nombre} ${targetUser.apellido}</div><div class="admin-pruebas-recipient-email">${targetUser.email}</div><span class="admin-pruebas-recipient-id">ID ${targetUser.id}</span></div></div>`
            ) : (
              __html`<p class="admin-pruebas-empty-hint text-muted mb-0"><i class="bi bi-info-circle me-1" aria-hidden></i>Todavía no hay usuario seleccionado. Buscá un email para habilitar las acciones de prueba.</p>`
            )}</section></div>${activeTab === TAB_MAILING && (
          __html`<div class="admin-pruebas-mailing"><div class="admin-pruebas-max"><section class="admin-pruebas-panel admin-pruebas-panel--templates"><div class="admin-pruebas-panel-head admin-pruebas-panel-head--row"><div><h2 class="admin-pruebas-panel-title mb-1"><i class="bi bi-layers-half me-2 text-primary" aria-hidden></i>Plantillas de prueba</h2><p class="admin-pruebas-panel-lead mb-0">Cada fila es un tipo de correo distinto. El botón envía al usuario encontrado arriba.</p></div>${loadingTemplates && __h(Spinner, {animation: "border", className: "text-primary"})}</div>${!loadingTemplates && templates.length === 0 && (
                  __html`<p class="text-muted mb-0">No hay plantillas disponibles.</p>`
                )}<ul class="admin-pruebas-template-list list-unstyled mb-0">${templates.map((tpl) => {
                    const ui = TEMPLATE_UI[tpl.id] || { icon: 'bi-envelope-fill', label: 'Mail' };
                    return (
                      __html`<li${__attr("data-key", tpl.id)}><article class="admin-pruebas-template-tile"><div class="admin-pruebas-template-icon" aria-hidden><i${__attr("class", `bi ${ui.icon}`)}></i></div><div class="admin-pruebas-template-copy"><span class="admin-pruebas-template-pill">${ui.label}</span><h3 class="admin-pruebas-template-title">${tpl.title}</h3><p class="admin-pruebas-template-desc">${tpl.description}</p></div><div class="admin-pruebas-template-action">${__h(Button, {variant: "outline-dark", className: "admin-pruebas-btn-send", disabled: !targetUser || sendingId === tpl.id, onClick: () => handleSendSample(tpl.id), children: __lazy(() => __html`${sendingId === tpl.id ? (
                                __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Enviando…`
                              ) : (
                                __html`<i class="bi bi-send-fill me-2" aria-hidden></i>Enviar muestra`
                              )}`)})}</div></article></li>`
                    );
                  })}</ul></section></div></div>`
        )}${activeTab === TAB_PRODUCTO && (
          __html`<div class="admin-pruebas-producto"><div class="admin-pruebas-max"><section class="admin-pruebas-panel admin-pruebas-panel--grant"><div class="admin-pruebas-panel-head admin-pruebas-panel-head--row"><div><h2 class="admin-pruebas-panel-title mb-1"><i class="bi bi-gift-fill me-2 text-primary" aria-hidden></i>Asignar curso de prueba</h2><p class="admin-pruebas-panel-lead mb-0">Otorga acceso al curso y envía al usuario el correo de confirmación de compra (misma plantilla que Mercado Pago), con número de orden e importe del producto en catálogo si existe. No genera cobro ni orden en la base de pagos.</p></div>${loadingGrantCourses && __h(Spinner, {animation: "border", className: "text-primary"})}</div><div class="admin-pruebas-grant-row">${__h(Form.Group, {className: "admin-pruebas-grant-select", children: __lazy(() => __html`${__h(Form.Label, {className: "text-secondary small fw-semibold text-uppercase letter-spacing-tight", children: __lazy(() => __html`Curso`)})}${__h(Form.Select, {size: "lg", className: "admin-pruebas-input", value: selectedCourseId, onChange: (ev) => setSelectedCourseId(ev.target.value), disabled: loadingGrantCourses || grantCourses.length === 0, children: __lazy(() => __html`<option value="">${grantCourses.length === 0 && !loadingGrantCourses
                          ? 'No hay cursos en el catálogo'
                          : 'Elegí un curso…'}</option>${grantCourses.map((c) => (
                        __html`<option${__attr("data-key", c.id)}${__attr("value", String(c.id))}>${c.nombre}${c.archivado ? ' (archivado)' : ''}${!c.estado ? ' · inactivo' : ''}</option>`
                      ))}`)})}`)})}<div class="admin-pruebas-grant-action">${__h(Button, {variant: "primary", size: "lg", className: "admin-pruebas-btn-grant", disabled: !targetUser || !selectedCourseId || grantingCourse, onClick: handleGrantCourse, children: __lazy(() => __html`${grantingCourse ? (
                        __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Asignando…`
                      ) : (
                        __html`<i class="bi bi-check2-circle me-2" aria-hidden></i>Asignar curso`
                      )}`)})}</div></div></section></div></div>`
        )}</div></div>`
  );
};

const AdminPruebasPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminPruebasInner, {})}`)})
);

export default AdminPruebasPage;
