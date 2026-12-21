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
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const EventSkeleton = () => (
  __html`<div class="AEP-skeleton"><div class="AEP-skeleton-image"></div><div class="AEP-skeleton-body"><div class="AEP-skeleton-line AEP-skeleton-line--short"></div><div class="AEP-skeleton-line AEP-skeleton-line--medium"></div><div class="AEP-skeleton-line AEP-skeleton-line--long"></div><div class="AEP-skeleton-line AEP-skeleton-line--medium"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="AEP-stat-card"><div${__attr("class", classNames('AEP-stat-icon', `AEP-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="AEP-stat-content"><div class="AEP-stat-value">${value}</div><div class="AEP-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate, showArchived }) => (
  __html`<div class="AEP-empty-state"><i class="bi-calendar-event AEP-empty-icon"></i><h5 class="AEP-empty-title">${showArchived ? 'Aún no hay eventos archivados' : 'Aún no hay eventos'}</h5><p class="AEP-empty-description">${showArchived
        ? 'No hay eventos archivados en este momento.'
        : 'Crea tu primer evento para comenzar a gestionar eventos en la plataforma.'}</p>${!showArchived && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear evento`)})
    )}</div>`
);

const AdminEventosPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos específicos de eventos
  const hasViewEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_EVENTOS), [user]);
  const hasViewArchived = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_EVENTOS_ARCHIVADOS), [user]);
  const hasCreateEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_EVENTOS), [user]);
  const hasEditEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_EVENTOS), [user]);
  const hasDeleteEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_EVENTOS), [user]);
  const hasArchiveEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_EVENTOS), [user]);
  const hasActivateEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.ACTIVAR_EVENTOS), [user]);

  // Si no tiene permiso para ver eventos, redirigir
  useEffect(() => {
    if (user && !hasViewEvents) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de eventos.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewEvents, navigate, notify]);

  const [stats, setStats] = useState({ activeEvents: 0, inactiveEvents: 0, archivedEvents: 0 });
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createEventTitle, setCreateEventTitle] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/events/stats/overview'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 429) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const retryResponse = await fetch(buildApiUrl('/api/events/stats/overview'), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!retryResponse.ok) {
          throw new Error(`Error al cargar estadísticas (${retryResponse.status})`);
        }
        const data = await retryResponse.json();
        setStats({
          activeEvents: data.activeEvents ?? data.activos ?? 0,
          inactiveEvents: data.inactiveEvents ?? 0,
          archivedEvents: data.archivedEvents ?? data.archivados ?? 0,
        });
        return;
      }

      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats({
        activeEvents: data.activeEvents ?? data.activos ?? 0,
        inactiveEvents: data.inactiveEvents ?? 0,
        archivedEvents: data.archivedEvents ?? data.archivados ?? 0,
      });
    } catch (error) {
      logError('[AdminEventosPage] Error fetching stats:', error);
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

  const fetchEvents = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingEvents(true);
    try {
      const url = showArchived
        ? buildApiUrl('/api/events/archived')
        : buildApiUrl('/api/events');
      
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 429) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const retryResponse = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!retryResponse.ok) {
          throw new Error(`Error al cargar eventos (${retryResponse.status})`);
        }
        const data = await retryResponse.json();
        setEvents(data.events || []);
        return;
      }

      if (!response.ok) {
        throw new Error(`Error al cargar eventos (${response.status})`);
      }
      const data = await response.json();
      setEvents(data.events || []);
    } catch (error) {
      logError('[AdminEventosPage] Error fetching events:', error);
      if (error.message && !error.message.includes('429')) {
        notify({
          title: 'No pudimos cargar los eventos',
          message: error.message,
          variant: 'error',
        });
      }
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    
    const loadData = async () => {
      if (isMounted) {
        await Promise.all([fetchStats(), fetchEvents()]);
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
    await Promise.all([fetchStats(true), fetchEvents(true)]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'La lista de eventos y estadísticas se sincronizaron correctamente.',
      variant: 'success',
    });
  };

  const filteredEvents = useMemo(() => {
    if (!search.trim()) return events;
    const term = search.trim().toLowerCase();
    return events.filter((event) => {
      const title = event.tituloevento || event.nombre || '';
      const description = event.descripcionbreve || event.descripcionBreve || '';
      return (
        title.toLowerCase().includes(term) ||
        description.toLowerCase().includes(term) ||
        String(event.id).includes(term)
      );
    });
  }, [events, search]);

  const handleCreateEvent = async () => {
    if (!createEventTitle.trim()) {
      notify({
        title: 'Error',
        message: 'El título del evento es requerido.',
        variant: 'error',
      });
      return;
    }

    setCreatingEvent(true);
    try {
      const response = await fetch(buildApiUrl('/api/events'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: createEventTitle.trim(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear evento');
      }

      const data = await response.json();
      notify({
        title: 'Evento creado',
        message: 'El evento se creó exitosamente. Redirigiendo al detalle...',
        variant: 'success',
      });

      setShowCreateModal(false);
      setCreateEventTitle('');
      await Promise.all([fetchStats(true), fetchEvents(true)]);
      
      if (data.event?.id || data.eventId) {
        setTimeout(() => {
          navigate(`/admin/events/${data.event?.id || data.eventId}`);
        }, 1000);
      }
    } catch (error) {
      logError('Error creando evento:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo crear el evento.',
        variant: 'error',
      });
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este evento?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar evento');
      }

      notify({
        title: 'Éxito',
        message: 'Evento eliminado exitosamente.',
        variant: 'success',
      });

      await Promise.all([fetchStats(true), fetchEvents(true)]);
    } catch (error) {
      logError('Error eliminando evento:', error);
      notify({
        title: 'Error',
        message: 'No se pudo eliminar el evento.',
        variant: 'error',
      });
    }
  };

  const handleToggleArchive = async (eventId, currentArchiveStatus) => {
    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/archive`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          archivo: !currentArchiveStatus,
        }),
      });

      if (!response.ok) {
        throw new Error('Error al cambiar estado de archivo');
      }

      notify({
        title: 'Éxito',
        message: `Evento ${!currentArchiveStatus ? 'archivado' : 'desarchivado'} exitosamente.`,
        variant: 'success',
      });

      await Promise.all([fetchStats(true), fetchEvents(true)]);
    } catch (error) {
      logError('Error cambiando estado de archivo:', error);
      notify({
        title: 'Error',
        message: 'No se pudo cambiar el estado del evento.',
        variant: 'error',
      });
    }
  };

  const formatEventDate = (diaseventos) => {
    if (!diaseventos || !Array.isArray(diaseventos) || diaseventos.length === 0) {
      return 'Sin fecha especificada';
    }
    const firstDate = new Date(diaseventos[0]);
    if (isNaN(firstDate.getTime())) {
      return 'Fecha inválida';
    }
    return firstDate.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (!user) return null;

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "events", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AEP-container"><div class="AEP-header"><div class="AEP-header-content"><h1 class="AEP-title"><i class="bi-calendar-event text-primary"></i>Gestión de Eventos</h1><p class="AEP-subtitle">Administra y gestiona todos los eventos de la plataforma</p></div><div class="AEP-actions">${hasViewArchived && (
                  __h(Button, {variant: showArchived ? 'secondary' : 'outline-secondary', onClick: () => setShowArchived(!showArchived), children: __lazy(() => __html`<i${__attr("class", showArchived ? 'bi-list-ul me-2' : 'bi-archive me-2')}></i>${showArchived ? 'Ver activos' : 'Ver archivados'}`)})
                )}${hasCreateEvents && (
                  __h(Button, {variant: "primary", onClick: () => setShowCreateModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear evento`)})
                )}</div></div><section class="AEP-stats-section"><div class="AEP-stats-grid">${__h(StatsCard, {icon: "bi-check-circle-fill", label: "Eventos activos", value: loadingStats ? '--' : stats.activeEvents, variant: "success"})}${__h(StatsCard, {icon: "bi-pause-circle-fill", label: "Eventos inactivos", value: loadingStats ? '--' : stats.inactiveEvents, variant: "warning"})}${__h(StatsCard, {icon: "bi-archive-fill", label: "Eventos archivados", value: loadingStats ? '--' : stats.archivedEvents, variant: "muted"})}</div></section><section class="AEP-search-section"><div class="AEP-search-card"><div class="AEP-search-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por nombre, descripción o ID...", value: search, onChange: (event) => setSearch(event.target.value), className: "AEP-search-input"})}<div class="AEP-search-actions">${__h(Button, {variant: "outline-primary", onClick: () => setSearch(''), disabled: !search, size: "sm", children: __lazy(() => __html`Limpiar`)})}${__h(Button, {variant: "primary", onClick: handleRefresh, disabled: isRefreshing, size: "sm", children: __lazy(() => __html`${isRefreshing ? (
                      __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Actualizando`
                    ) : (
                      __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                    )}`)})}</div></div></div></section><section class="AEP-events-section">${loadingEvents ? (
              __html`<div class="AEP-events-grid">${Array.from({ length: 6 }).map((_, index) => (
                  __h(EventSkeleton, {}, index)
                ))}</div>`
            ) : filteredEvents.length === 0 ? (
              __h(EmptyState, {onCreate: () => setShowCreateModal(true), showArchived: showArchived})
            ) : (
              __html`<div class="AEP-events-grid">${filteredEvents.map((event) => {
                  const imageUrl = resolveImageUrl(event.imagenevento);
                  const status = event.activo
                    ? { label: 'Activo', variant: 'success' }
                    : { label: 'Inactivo', variant: 'secondary' };

                  return (
                    __html`<div${__attr("data-key", event.id)} class="AEP-event-card">${imageUrl ? (
                        __html`<img${__attr("src", imageUrl)}${__attr("alt", event.tituloevento || event.nombre || 'Evento')} class="AEP-event-image">`
                      ) : (
                        __html`<div class="AEP-event-image-placeholder"><i class="bi-calendar-event"></i></div>`
                      )}<div class="AEP-event-body"><div class="AEP-event-badges">${__h(Badge, {bg: status.variant, children: __lazy(() => __html`${status.label}`)})}${event.archivo && __h(Badge, {bg: "dark", children: __lazy(() => __html`Archivado`)})}</div><h3 class="AEP-event-title">${event.tituloevento || event.nombre || 'Evento sin título'}</h3><p class="AEP-event-description">${event.descripcionbreve || event.descripcionBreve || 'Sin descripción disponible.'}</p><div class="AEP-event-stats"><span class="AEP-event-stat-item"><i class="bi-calendar3"></i>${formatEventDate(event.diaseventos)}</span><span class="AEP-event-stat-item"><i class="bi-people"></i>${event.classesCount ?? 0} clases</span></div>${__h(Button, {variant: "primary", className: "AEP-event-action", onClick: () => navigate(`/admin/events/${event.id}`), children: __lazy(() => __html`<i class="bi-box-arrow-in-right me-2"></i>Ver detalle`)})}</div></div>`
                  );
                })}</div>`
            )}</section></div></main></div>${__h(Modal, {show: showCreateModal, onHide: () => {
        setShowCreateModal(false);
        setCreateEventTitle('');
      }, centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Nuevo Evento`)})}`)})}${__h(Form, {onSubmit: (e) => {
          e.preventDefault();
          handleCreateEvent();
        }, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Título del Evento *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el título del evento", value: createEventTitle, onChange: (event) => setCreateEventTitle(event.target.value), required: true, autoFocus: true, maxLength: 100, disabled: creatingEvent})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`El evento se creará en estado inactivo. Podrás configurarlo después.`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => {
              setShowCreateModal(false);
              setCreateEventTitle('');
            }, disabled: creatingEvent, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingEvent || !createEventTitle.trim(), children: __lazy(() => __html`${creatingEvent ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear Evento`
              )}`)})}`)})}`)})}`)})}</div>`
  );
};

const AdminEventosPage = () => {
  return (
    __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminEventosPageInner, {})}`)})
  );
};

export default AdminEventosPage;

