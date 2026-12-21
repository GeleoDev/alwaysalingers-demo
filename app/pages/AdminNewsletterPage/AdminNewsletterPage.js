import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { classNames as classNames } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Spinner,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';


import { logError } from '../../utils/logger.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  return `${base}/uploads/newsletters/images/${sanitized}`;
};

const formatDate = (iso) => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
};

const NewsletterSkeleton = () => (
  __html`<div class="AN-skeleton"><div class="AN-skeleton-image"></div><div class="AN-skeleton-body"><div class="AN-skeleton-line AN-skeleton-line--short"></div><div class="AN-skeleton-line AN-skeleton-line--medium"></div><div class="AN-skeleton-line AN-skeleton-line--long"></div><div class="AN-skeleton-line AN-skeleton-line--medium"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="AN-stat-card"><div${__attr("class", classNames('AN-stat-icon', `AN-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="AN-stat-content"><div class="AN-stat-value">${value}</div><div class="AN-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate, showArchived }) => (
  __html`<div class="AN-empty-state"><i class="bi-envelope-paper AN-empty-icon"></i><h5 class="AN-empty-title">${showArchived ? 'Aún no hay newsletters archivados' : 'Aún no hay newsletters'}</h5><p class="AN-empty-description">${showArchived
        ? 'No hay newsletters archivados en este momento.'
        : 'Crea tu primer newsletter para comenzar a comunicarte con tus suscriptores.'}</p>${!showArchived && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear newsletter`)})
    )}</div>`
);

const AdminNewsletterInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasPanelNewsletter = useMemo(() => hasPermission(user, PERMISSION_IDS.PANEL_NEWSLETTER), [user]);
  const hasCrearNewsletter = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_NEWSLETTER), [user]);
  const hasEditarNewsletter = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_NEWSLETTER), [user]);
  const hasPublicarNewsletter = useMemo(() => hasPermission(user, PERMISSION_IDS.PUBLICAR_NEWSLETTER), [user]);
  const hasArchivarNewsletter = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_NEWSLETTER), [user]);
  const hasVerArchivados = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_NEWSLETTERS_ARCHIVADOS), [user]);
  const hasEstadisticas = useMemo(() => hasPermission(user, PERMISSION_IDS.ESTADISTICAS_NEWSLETTER), [user]);

  const [newsletters, setNewsletters] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    archived: 0,
    draft: 0,
    subscribers: 0,
    views: 0,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingStats, setLoadingStats] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  // Verificar acceso
  useEffect(() => {
    if (user && !hasPanelNewsletter) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de newsletters.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasPanelNewsletter, navigate, notify]);

  const fetchStats = async (isRefresh = false) => {
    if (!token || !hasEstadisticas) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/newsletters/stats/summary'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats(data);
    } catch (error) {
      logError('[AdminNewsletterPage] Error fetching stats:', error);
      if (error.message && !error.message.includes('429')) {
        notify({
          title: 'No pudimos obtener las estadísticas',
          message: error.message,
          variant: 'error',
        });
      }
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchNewsletters = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoading(true);
    try {
      const url = showArchived
        ? buildApiUrl('/api/newsletters/admin/archived')
        : buildApiUrl('/api/newsletters/admin/all');
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error al cargar newsletters (${response.status})`);
      }
      const data = await response.json();
      setNewsletters(Array.isArray(data) ? data : []);
    } catch (error) {
      logError('[AdminNewsletterPage] Error fetching newsletters:', error);
      if (error.message && !error.message.includes('429')) {
        notify({
          title: 'No pudimos cargar los newsletters',
          message: error.message,
          variant: 'error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    
    const loadData = async () => {
      if (isMounted) {
        await Promise.all([
          fetchNewsletters(),
          hasEstadisticas && fetchStats(),
        ]);
      }
    };
    
    loadData();
    
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, showArchived]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      fetchNewsletters(true),
      hasEstadisticas && fetchStats(true),
    ]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'La lista de newsletters y estadísticas se sincronizaron correctamente.',
      variant: 'success',
    });
  };

  const filteredNewsletters = useMemo(() => {
    if (!search.trim()) return newsletters;
    const term = search.trim().toLowerCase();
    return newsletters.filter((nl) => {
      const title = nl.title || '';
      const description = nl.shortDescription || '';
      return (
        title.toLowerCase().includes(term) ||
        description.toLowerCase().includes(term) ||
        String(nl.id).includes(term)
      );
    });
  }, [newsletters, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const response = await fetch(buildApiUrl('/api/newsletters'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Error al crear newsletter');
      }
      const data = await response.json();
      setShowCreateModal(false);
      setNewTitle('');
      notify({
        title: 'Newsletter creado',
        message: 'El newsletter se creó correctamente. Redirigiendo al detalle...',
        variant: 'success',
      });
      await Promise.all([fetchStats(true), fetchNewsletters(true)]);
      // Navegar al detalle del nuevo newsletter
      if (data.newsletter?.id) {
        setTimeout(() => {
          navigate(`/admin/newsletters/${data.newsletter.id}`);
        }, 1000);
      }
    } catch (error) {
      logError('[AdminNewsletterPage] Error creating newsletter:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo crear el newsletter',
        variant: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  const handlePublish = async (id) => {
    try {
      const response = await fetch(buildApiUrl(`/api/newsletters/${id}/activate`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Error al publicar newsletter');
      }
      const data = await response.json();
      notify({
        title: 'Newsletter publicado',
        message: `Se enviaron ${data.sent || 0} emails a los suscriptores`,
        variant: 'success',
      });
      await Promise.all([fetchStats(true), fetchNewsletters(true)]);
    } catch (error) {
      logError('[AdminNewsletterPage] Error publishing newsletter:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo publicar el newsletter',
        variant: 'error',
      });
    }
  };

  const handleArchive = async (id) => {
    try {
      const response = await fetch(buildApiUrl(`/api/newsletters/${id}/archive`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Error al archivar newsletter');
      }
      notify({
        title: 'Newsletter archivado',
        message: 'El newsletter se archivó correctamente',
        variant: 'success',
      });
      await Promise.all([fetchStats(true), fetchNewsletters(true)]);
    } catch (error) {
      logError('[AdminNewsletterPage] Error archiving newsletter:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo archivar el newsletter',
        variant: 'error',
      });
    }
  };

  if (!hasPanelNewsletter) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "newsletters", onNavigate: (item) => item.path && navigate(item.path)})}<main class="admin-main"><div class="AN-container"><div class="text-center py-5"><h5>No tienes acceso a esta sección</h5></div></div></main></div></div>`
    );
  }

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "newsletters", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AN-container"><div class="AN-header"><div class="AN-header-content"><h1 class="AN-title"><i class="bi-envelope-paper-fill text-primary"></i>Gestión de Newsletters</h1><p class="AN-subtitle">Administra tus newsletters, publica novedades y analiza el alcance</p></div><div class="AN-actions">${hasVerArchivados && (
                  __h(Button, {variant: showArchived ? 'secondary' : 'outline-secondary', onClick: () => setShowArchived(!showArchived), children: __lazy(() => __html`<i${__attr("class", showArchived ? 'bi-list-ul me-2' : 'bi-archive me-2')}></i>${showArchived ? 'Ver activos' : 'Ver archivados'}`)})
                )}${hasCrearNewsletter && (
                  __h(Button, {variant: "primary", onClick: () => setShowCreateModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Newsletter`)})
                )}</div></div>${hasEstadisticas && (
              __html`<section class="AN-stats-section"><div class="AN-stats-grid">${__h(StatsCard, {icon: "bi-bullhorn-fill", label: "Newsletters activos", value: loadingStats ? '--' : stats.active, variant: "success"})}${__h(StatsCard, {icon: "bi-eye-fill", label: "Vistas totales", value: loadingStats ? '--' : stats.views, variant: "info"})}${__h(StatsCard, {icon: "bi-people-fill", label: "Usuarios suscritos", value: loadingStats ? '--' : stats.subscribers, variant: "primary"})}</div></section>`
            )}<section class="AN-search-section"><div class="AN-search-card"><div class="AN-search-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por título, descripción o ID...", value: search, onChange: (event) => setSearch(event.target.value), className: "AN-search-input"})}<div class="AN-search-actions">${__h(Button, {variant: "outline-primary", onClick: () => setSearch(''), disabled: !search, size: "sm", children: __lazy(() => __html`Limpiar`)})}${__h(Button, {variant: "primary", onClick: handleRefresh, disabled: isRefreshing, size: "sm", children: __lazy(() => __html`${isRefreshing ? (
                        __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Actualizando`
                      ) : (
                        __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                      )}`)})}</div></div></div></section><section class="AN-newsletters-section">${loading ? (
                __html`<div class="AN-newsletters-grid">${Array.from({ length: 6 }).map((_, index) => (
                    __h(NewsletterSkeleton, {}, index)
                  ))}</div>`
              ) : filteredNewsletters.length === 0 ? (
                __h(EmptyState, {onCreate: () => setShowCreateModal(true), showArchived: showArchived})
              ) : (
                __html`<div class="AN-newsletters-grid">${filteredNewsletters.map((newsletter) => {
                    const coverUrl = resolveImageUrl(newsletter.coverImage);
                    const status = newsletter.status === 'active'
                      ? { label: 'Activo', variant: 'success' }
                      : newsletter.status === 'archived'
                      ? { label: 'Archivado', variant: 'secondary' }
                      : { label: 'Borrador', variant: 'warning' };

                    return (
                      __html`<div${__attr("data-key", newsletter.id)} class="AN-newsletter-card">${coverUrl ? (
                          __html`<img${__attr("src", coverUrl)}${__attr("alt", newsletter.title || 'Newsletter')} class="AN-newsletter-image">`
                        ) : (
                          __html`<div class="AN-newsletter-image-placeholder"><i class="bi-envelope-paper"></i></div>`
                        )}<div class="AN-newsletter-body"><div class="AN-newsletter-badges">${__h(Badge, {bg: status.variant, children: __lazy(() => __html`${status.label}`)})}</div><h3 class="AN-newsletter-title">${newsletter.title || 'Sin título'}</h3><p class="AN-newsletter-description">${newsletter.shortDescription || 'Sin descripción disponible.'}</p><div class="AN-newsletter-meta">${newsletter.publishedAt && (
                              __html`<span class="AN-newsletter-meta-item"><i class="bi-calendar3 me-1"></i>${formatDate(newsletter.publishedAt)}</span>`
                            )}${newsletter.author && (
                              __html`<span class="AN-newsletter-meta-item"><i class="bi-person me-1"></i>${newsletter.author.nombre || 'Autor'}</span>`
                            )}</div><div class="AN-newsletter-actions">${__h(Button, {variant: "outline-primary", size: "sm", disabled: !hasEditarNewsletter, onClick: () => navigate(`/admin/newsletters/${newsletter.id}`), children: __lazy(() => __html`<i class="bi-pencil me-1"></i>Editar`)})}${newsletter.status !== 'active' && (
                              __h(Button, {variant: "success", size: "sm", disabled: !hasPublicarNewsletter, onClick: () => handlePublish(newsletter.id), children: __lazy(() => __html`<i class="bi-send me-1"></i>Publicar`)})
                            )}${newsletter.status !== 'archived' && (
                              __h(Button, {variant: "warning", size: "sm", disabled: !hasArchivarNewsletter, onClick: () => handleArchive(newsletter.id), children: __lazy(() => __html`<i class="bi-archive me-1"></i>Archivar`)})
                            )}</div></div></div>`
                    );
                  })}</div>`
              )}</section></div>${__h(Modal, {show: showCreateModal, onHide: () => setShowCreateModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-envelope-paper me-2"></i>Crear Newsletter`)})}`)})}${__h(Form, {onSubmit: handleCreate, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre del Newsletter *`)})}${__h(Form.Control, {type: "text", value: newTitle, onChange: (e) => setNewTitle(e.target.value), placeholder: "Ej: Newsletter de Enero 2024", required: true, autoFocus: true, maxLength: 120, disabled: creating})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`El nombre debe ser descriptivo y único.`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowCreateModal(false), disabled: creating, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creating || !newTitle.trim(), children: __lazy(() => __html`${creating ? (
                    __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
                  ) : (
                    __html`<i class="bi-check-circle me-2"></i>Crear`
                  )}`)})}`)})}`)})}`)})}</main></div></div>`
  );
};

const AdminNewsletterPage = () => {
  return (
    __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminNewsletterInner, {})}`)})
  );
};

export default AdminNewsletterPage;
