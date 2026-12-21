import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import {
  Badge,
  Button,
  Card,
  Form,
  Modal,
  Spinner,
  InputGroup,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { hasAnyPermission, hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';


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

const AdminEventosDetalleInner = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();

  // Verificar permisos
  const hasEditEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_EVENTOS), [user]);
  const hasActivateEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.ACTIVAR_EVENTOS), [user]);
  const hasArchiveEvents = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_EVENTOS), [user]);
  const canViewEventDetail = useMemo(
    () =>
      hasAnyPermission(user, [
        PERMISSION_IDS.VER_EVENTOS,
        PERMISSION_IDS.GESTIONAR_EVENTOS,
        PERMISSION_IDS.PANEL_EVENTOS,
        PERMISSION_IDS.CREAR_EVENTOS,
        PERMISSION_IDS.EDITAR_EVENTOS,
      ]),
    [user],
  );

  useEffect(() => {
    if (user && !canViewEventDetail) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para ver este evento.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, canViewEventDetail, navigate, notify]);

  const [event, setEvent] = useState(null);
  const [eventClasses, setEventClasses] = useState([]);
  const [eventDays, setEventDays] = useState([]);
  const [eventCodes, setEventCodes] = useState([]);
  const [codeStats, setCodeStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingDays, setLoadingDays] = useState(false);
  const [loadingCodes, setLoadingCodes] = useState(false);
  const [pending, setPending] = useState(false);

  // Estados de edición
  const [editState, setEditState] = useState({
    title: { value: '', editing: false },
    shortDescription: { value: '', editing: false },
    fullDescription: { value: '', editing: false },
    link: { value: '', editing: false },
    direccion: { value: '', editing: false },
    cupos: { value: 0, editing: false },
  });

  // Estados de modales
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [classDraft, setClassDraft] = useState({
    id: null,
    tituloclaseevento: '',
    descripcionbreve: '',
    descripcioncompleta: '',
    diaclase: '',
    orderIndex: 0,
  });
  const [classLoading, setClassLoading] = useState(false);
  const [showDayModal, setShowDayModal] = useState(false);
  const [dayDraft, setDayDraft] = useState({
    id: null,
    fecha: '',
    titulo: '',
    descripcion: '',
    horaInicio: '',
    horaFin: '',
  });
  const [dayLoading, setDayLoading] = useState(false);
  const [showGenerateCodeModal, setShowGenerateCodeModal] = useState(false);
  const [codeQuantity, setCodeQuantity] = useState(10);
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeFilter, setCodeFilter] = useState('all'); // all, available, assigned, used, cancelled
  const [currentPage, setCurrentPage] = useState(1);
  const codesPerPage = 5;
  
  // Estados para controlar contenedores colapsables
  const [isDaysExpanded, setIsDaysExpanded] = useState(false);
  const [isClassesExpanded, setIsClassesExpanded] = useState(false);
  const [isCodesExpanded, setIsCodesExpanded] = useState(false);

  const fetchEvent = useCallback(async () => {
    if (!token || !eventId) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`No se pudo cargar el evento (${response.status})`);
      }

      const data = await response.json();
      const eventData = data.event || data;
      setEvent(eventData);
      setEditState({
        title: { value: eventData.tituloevento || eventData.nombre || '', editing: false },
        shortDescription: { value: eventData.descripcionbreve || eventData.descripcionBreve || '', editing: false },
        fullDescription: { value: eventData.descripcioncompleta || eventData.descripcionExtendida || '', editing: false },
        link: { value: eventData.formato === 'presencial' ? (eventData.linkpresencial || eventData.linkPresencial || '') : (eventData.linkvirtual || eventData.linkVirtual || ''), editing: false },
        direccion: { value: eventData.direccion || '', editing: false },
        cupos: { value: eventData.cuposdisponibles || eventData.cupos || 0, editing: false },
      });
    } catch (error) {
      notify({
        title: 'Error al cargar el evento',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [eventId, notify, token]);

  const fetchEventClasses = useCallback(async () => {
    if (!token || !eventId) return;
    setLoadingClasses(true);
    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/classes`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar las clases del evento');
      }

      const data = await response.json();
      setEventClasses(Array.isArray(data) ? data : []);
    } catch (error) {
      logError('Error cargando clases:', error);
    } finally {
      setLoadingClasses(false);
    }
  }, [eventId, token]);

  const fetchEventDays = useCallback(async () => {
    if (!token || !eventId) return;
    setLoadingDays(true);
    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/days`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar los días del evento');
      }

      const data = await response.json();
      setEventDays(Array.isArray(data) ? data : []);
    } catch (error) {
      logError('Error cargando días:', error);
    } finally {
      setLoadingDays(false);
    }
  }, [eventId, token]);

  const fetchEventCodes = useCallback(async () => {
    if (!token || !eventId) return;
    setLoadingCodes(true);
    try {
      const response = await fetch(buildApiUrl(`/api/event-codes/${eventId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar los códigos del evento');
      }

      const data = await response.json();
      if (data.success && data.data) {
        setEventCodes(Array.isArray(data.data.codes) ? data.data.codes : []);
      }
    } catch (error) {
      logError('Error cargando códigos:', error);
    } finally {
      setLoadingCodes(false);
    }
  }, [eventId, token]);

  const fetchCodeStats = useCallback(async () => {
    if (!token || !eventId) return;
    try {
      const response = await fetch(buildApiUrl(`/api/event-codes/${eventId}/stats`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar las estadísticas de códigos');
      }

      const data = await response.json();
      if (data.success && data.data) {
        setCodeStats(data.data.stats);
      }
    } catch (error) {
      logError('Error cargando estadísticas de códigos:', error);
    }
  }, [eventId, token]);

  useEffect(() => {
    if (token && eventId) {
      fetchEvent();
      fetchEventClasses();
      fetchEventDays();
      fetchEventCodes();
      fetchCodeStats();
    }
  }, [token, eventId, fetchEvent, fetchEventClasses, fetchEventDays, fetchEventCodes, fetchCodeStats]);

  const refreshAll = async () => {
    setPending(true);
    await Promise.all([fetchEvent(), fetchEventClasses(), fetchEventDays(), fetchEventCodes(), fetchCodeStats()]);
    setPending(false);
    notify({
      title: 'Datos actualizados',
      message: 'Se sincronizaron los datos del evento exitosamente.',
      variant: 'success',
    });
  };

  const updateEvent = useCallback(async (updateData) => {
    if (!token || !eventId) return;
    setPending(true);
    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}`), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el evento');
      }

      const data = await response.json();
      const updatedEvent = data.event || data;
      setEvent(updatedEvent);
      return updatedEvent;
    } catch (error) {
      notify({
        title: 'Error',
        message: error.message,
        variant: 'error',
      });
      throw error;
    } finally {
      setPending(false);
    }
  }, [eventId, token, notify]);

  const handleSaveTitle = useCallback(async () => {
    try {
      await updateEvent({ tituloevento: editState.title.value });
      setEditState((prev) => ({ ...prev, title: { ...prev.title, editing: false } }));
      notify({ title: 'Éxito', message: 'Título actualizado correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.title.value, updateEvent, notify]);

  const handleSaveShortDescription = useCallback(async () => {
    try {
      await updateEvent({ descripcionbreve: editState.shortDescription.value });
      setEditState((prev) => ({ ...prev, shortDescription: { ...prev.shortDescription, editing: false } }));
      notify({ title: 'Éxito', message: 'Descripción breve actualizada correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.shortDescription.value, updateEvent, notify]);

  const handleSaveFullDescription = useCallback(async () => {
    try {
      await updateEvent({ descripcioncompleta: editState.fullDescription.value });
      setEditState((prev) => ({ ...prev, fullDescription: { ...prev.fullDescription, editing: false } }));
      notify({ title: 'Éxito', message: 'Descripción completa actualizada correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.fullDescription.value, updateEvent, notify]);

  const handleSaveLink = useCallback(async () => {
    try {
      const updateData = event.formato === 'presencial'
        ? { linkpresencial: editState.link.value || null }
        : { linkvirtual: editState.link.value || null };
      await updateEvent(updateData);
      setEditState((prev) => ({ ...prev, link: { ...prev.link, editing: false } }));
      notify({ title: 'Éxito', message: 'Link actualizado correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.link.value, event?.formato, updateEvent, notify]);

  const handleSaveDireccion = useCallback(async () => {
    try {
      await updateEvent({ direccion: editState.direccion.value || null });
      setEditState((prev) => ({ ...prev, direccion: { ...prev.direccion, editing: false } }));
      notify({ title: 'Éxito', message: 'Dirección actualizada correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.direccion.value, updateEvent, notify]);

  const handleSaveCupos = useCallback(async () => {
    try {
      await updateEvent({ cuposdisponibles: parseInt(editState.cupos.value) || 0 });
      setEditState((prev) => ({ ...prev, cupos: { ...prev.cupos, editing: false } }));
      notify({ title: 'Éxito', message: 'Cupos actualizados correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [editState.cupos.value, updateEvent, notify]);

  const handleImageUpload = useCallback(async () => {
    if (!imageFile) {
      notify({ title: 'Error', message: 'Por favor selecciona una imagen', variant: 'error' });
      return;
    }

    setImageLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);

      const response = await fetch(buildApiUrl(`/api/events/${eventId}/image`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Error al subir la imagen');
      }

      const data = await response.json();
      setEvent((prev) => ({ ...prev, imagenevento: data.imagePath || data.event?.imagenevento }));
      setShowImageModal(false);
      setImageFile(null);
      notify({ title: 'Éxito', message: 'Imagen actualizada correctamente', variant: 'success' });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setImageLoading(false);
    }
  }, [imageFile, eventId, token, notify]);

  const handleToggleActivate = useCallback(async () => {
    if (!window.confirm(`¿Estás seguro de que quieres ${event.activo ? 'desactivar' : 'activar'} este evento?`)) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/activate`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ activo: !event.activo }),
      });

      if (!response.ok) {
        throw new Error('Error al cambiar el estado del evento');
      }

      const data = await response.json();
      setEvent((prev) => ({ ...prev, activo: data.event?.activo ?? !prev.activo }));
      notify({
        title: 'Éxito',
        message: `Evento ${data.event?.activo ? 'activado' : 'desactivado'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [event?.activo, eventId, token, notify]);

  const handleToggleArchive = useCallback(async () => {
    if (!window.confirm(`¿Estás seguro de que quieres ${event.archivo ? 'desarchivar' : 'archivar'} este evento?`)) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/archive`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ archivo: !event.archivo }),
      });

      if (!response.ok) {
        throw new Error('Error al cambiar el estado de archivo');
      }

      const data = await response.json();
      setEvent((prev) => ({ ...prev, archivo: data.event?.archivo ?? !prev.archivo }));
      notify({
        title: 'Éxito',
        message: `Evento ${data.event?.archivo ? 'archivado' : 'desarchivado'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [event?.archivo, eventId, token, notify]);

  const handleChangeFormat = useCallback(async () => {
    const newFormat = event.formato === 'presencial' ? 'virtual' : 'presencial';
    if (!window.confirm(`¿Estás seguro de que quieres cambiar el formato a ${newFormat}?`)) {
      return;
    }

    try {
      await updateEvent({ formato: newFormat });
      notify({ title: 'Éxito', message: 'Formato actualizado correctamente', variant: 'success' });
    } catch (error) {
      // Error ya manejado en updateEvent
    }
  }, [event?.formato, updateEvent, notify]);

  const handleSaveClass = useCallback(async () => {
    if (!classDraft.tituloclaseevento.trim()) {
      notify({ title: 'Error', message: 'El título de la clase es requerido', variant: 'error' });
      return;
    }

    setClassLoading(true);
    try {
      const url = classDraft.id
        ? buildApiUrl(`/api/events/${eventId}/classes/${classDraft.id}`)
        : buildApiUrl(`/api/events/${eventId}/classes`);

      const method = classDraft.id ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tituloclaseevento: classDraft.tituloclaseevento.trim(),
          descripcionbreve: classDraft.descripcionbreve || null,
          descripcioncompleta: classDraft.descripcioncompleta || null,
          diaclase: classDraft.diaclase || null,
          // orderIndex se asigna automáticamente en el backend, no es necesario enviarlo
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar la clase');
      }

      setShowClassModal(false);
      setClassDraft({ id: null, tituloclaseevento: '', descripcionbreve: '', descripcioncompleta: '', diaclase: '', orderIndex: 0 });
      await fetchEventClasses();
      notify({
        title: 'Éxito',
        message: `Clase ${classDraft.id ? 'actualizada' : 'creada'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setClassLoading(false);
    }
  }, [classDraft, eventId, token, notify, fetchEventClasses]);

  const handleDeleteClass = useCallback(async (classId) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar esta clase?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/classes/${classId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la clase');
      }

      await fetchEventClasses();
      notify({ title: 'Éxito', message: 'Clase eliminada correctamente', variant: 'success' });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [eventId, token, notify, fetchEventClasses]);

  const handleSaveDay = useCallback(async () => {
    if (!dayDraft.fecha || !dayDraft.titulo.trim()) {
      notify({ title: 'Error', message: 'La fecha y el título son requeridos', variant: 'error' });
      return;
    }

    setDayLoading(true);
    try {
      const url = dayDraft.id
        ? buildApiUrl(`/api/events/${eventId}/days/${dayDraft.id}`)
        : buildApiUrl(`/api/events/${eventId}/days`);

      const method = dayDraft.id ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fecha: dayDraft.fecha,
          titulo: dayDraft.titulo.trim(),
          descripcion: dayDraft.descripcion || null,
          horaInicio: dayDraft.horaInicio || null,
          horaFin: dayDraft.horaFin || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar el día');
      }

      setShowDayModal(false);
      setDayDraft({ id: null, fecha: '', titulo: '', descripcion: '', horaInicio: '', horaFin: '' });
      await fetchEventDays();
      notify({
        title: 'Éxito',
        message: `Día ${dayDraft.id ? 'actualizado' : 'creado'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setDayLoading(false);
    }
  }, [dayDraft, eventId, token, notify, fetchEventDays]);

  const handleDeleteDay = useCallback(async (dayId) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar este día?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/events/${eventId}/days/${dayId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar el día');
      }

      await fetchEventDays();
      notify({ title: 'Éxito', message: 'Día eliminado correctamente', variant: 'success' });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [eventId, token, notify, fetchEventDays]);

  const handleGenerateCodes = useCallback(async () => {
    if (!codeQuantity || codeQuantity <= 0 || codeQuantity > 1000) {
      notify({ title: 'Error', message: 'La cantidad debe estar entre 1 y 1000', variant: 'error' });
      return;
    }

    setCodeLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/event-codes/generate/${eventId}`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quantity: parseInt(codeQuantity) }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al generar códigos');
      }

      const data = await response.json();
      setShowGenerateCodeModal(false);
      setCodeQuantity(10);
      await Promise.all([fetchEventCodes(), fetchCodeStats()]);
      notify({
        title: 'Éxito',
        message: data.message || `${codeQuantity} códigos generados correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setCodeLoading(false);
    }
  }, [codeQuantity, eventId, token, notify, fetchEventCodes, fetchCodeStats]);

  const handleCancelCode = useCallback(async (codeId) => {
    if (!window.confirm('¿Estás seguro de que quieres cancelar este código?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/event-codes/${codeId}/cancel`), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al cancelar el código');
      }

      await Promise.all([fetchEventCodes(), fetchCodeStats()]);
      notify({ title: 'Éxito', message: 'Código cancelado correctamente', variant: 'success' });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [token, notify, fetchEventCodes, fetchCodeStats]);

  // Calcular códigos filtrados y paginados
  const filteredCodes = useMemo(() => {
    return eventCodes.filter((code) => codeFilter === 'all' || code.status === codeFilter);
  }, [eventCodes, codeFilter]);

  const totalPages = Math.ceil(filteredCodes.length / codesPerPage);
  const startIndex = (currentPage - 1) * codesPerPage;
  const endIndex = startIndex + codesPerPage;
  const paginatedCodes = filteredCodes.slice(startIndex, endIndex);

  // Resetear a página 1 cuando cambia el filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [codeFilter]);

  if (loading) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "events"})}<main class="admin-main"><div class="AEDP-container"><div class="AEDP-loading">${__h(Spinner, {animation: "border"})}<p>Cargando evento...</p></div></div></main></div></div>`
    );
  }

  if (!event) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "events"})}<main class="admin-main"><div class="AEDP-container"><div class="AEDP-error"><i class="bi-exclamation-triangle"></i><h3>Evento no encontrado</h3>${__h(Button, {variant: "primary", onClick: () => navigate('/admin/events'), children: __lazy(() => __html`Volver a eventos`)})}</div></div></main></div></div>`
    );
  }

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "events", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
            }
          }})}<main class="admin-main"><div class="AEDP-container"><div class="AEDP-header"><div class="AEDP-header-content">${__h(Button, {variant: "link", className: "AEDP-back-button", onClick: () => navigate(-1), children: __lazy(() => __html`<i class="bi-arrow-left-circle me-2"></i>Volver`)})}<h1 class="AEDP-title"><i class="bi-calendar-event"></i>${loading ? 'Cargando evento...' : (event?.tituloevento || event?.nombre || 'Evento sin título')}</h1><p class="AEDP-subtitle">Gestiona la información y clases del evento seleccionado.</p></div><div class="AEDP-actions">${__h(Button, {variant: "outline-secondary", onClick: refreshAll, disabled: pending, children: __lazy(() => __html`${pending ? (
                    __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Actualizando`
                  ) : (
                    __html`<i class="bi-arrow-repeat me-2"></i>Sincronizar datos`
                  )}`)})}${hasArchiveEvents && (
                  __h(Button, {variant: event.archivo ? 'success' : 'outline-secondary', onClick: handleToggleArchive, disabled: pending, children: __lazy(() => __html`<i${__attr("class", `bi-${event.archivo ? 'arrow-counterclockwise' : 'archive'} me-2`)}></i>${event.archivo ? 'Desarchivar' : 'Archivar'}`)})
                )}${hasActivateEvents && !event.activo && (
                  __h(Button, {variant: "primary", onClick: handleToggleActivate, disabled: pending, children: __lazy(() => __html`<i class="bi-play-circle me-2"></i>Activar evento`)})
                )}</div></div><div class="AEDP-event-card"><div class="AEDP-event-image-wrapper">${event.imagenevento ? (
                  __html`<div class="AEDP-image-section"><img${__attr("src", resolveImageUrl(event.imagenevento))}${__attr("alt", event.tituloevento || event.nombre)} class="AEDP-event-image">${hasEditEvents && (
                      __html`<div class="AEDP-image-overlay"><button type="button" class="AEDP-change-image-btn"${__on("click", () => setShowImageModal(true))}><i class="bi-camera-video"></i>Cambiar imagen</button></div>`
                    )}</div>`
                ) : (
                  __html`<div class="AEDP-image-placeholder"><i class="bi-calendar-event"></i><p>Sin imagen</p>${hasEditEvents && (
                      __html`<div class="AEDP-image-overlay"><button type="button" class="AEDP-change-image-btn"${__on("click", () => setShowImageModal(true))}><i class="bi-camera-video"></i>Cambiar imagen</button></div>`
                    )}</div>`
                )}</div><div class="AEDP-event-content"><div class="AEDP-badges-container">${__h(Badge, {bg: event.activo ? 'success' : 'secondary', children: __lazy(() => __html`${event.activo ? 'Activo' : 'Inactivo'}`)})}${event.archivo && __h(Badge, {bg: "dark", children: __lazy(() => __html`Archivado`)})}${__h(Badge, {bg: event.formato === 'presencial' ? 'primary' : 'info', children: __lazy(() => __html`${event.formato === 'presencial' ? 'Presencial' : 'Virtual'}`)})}</div><div class="AEDP-title-section"><div class="AEDP-title-edit">${editState.title.editing ? (
                      __html`${__h(Form.Control, {value: editState.title.value, onChange: (e) =>
                            setEditState((prev) => ({
                              ...prev,
                              title: { ...prev.title, value: e.target.value },
                            })), onKeyDown: (e) => {
                            if (e.key === 'Enter') handleSaveTitle();
                            if (e.key === 'Escape') {
                              setEditState((prev) => ({
                                ...prev,
                                title: { ...prev.title, editing: false, value: event.tituloevento || event.nombre || '' },
                              }));
                            }
                          }, autoFocus: true, className: "AEDP-title-input", maxLength: 120})}<div class="AEDP-title-actions">${__h(Button, {variant: "success", onClick: handleSaveTitle, disabled: pending, children: __lazy(() => __html`Guardar`)})}${__h(Button, {variant: "outline-secondary", onClick: () => {
                              setEditState((prev) => ({
                                ...prev,
                                title: { ...prev.title, editing: false, value: event.tituloevento || event.nombre || '' },
                              }));
                            }, children: __lazy(() => __html`Cancelar`)})}</div>`
                    ) : (
                      __html`<h2 class="AEDP-event-title-text">${event.tituloevento || event.nombre || 'Evento sin título'}</h2>${hasEditEvents && (
                          __h(Button, {variant: "outline-primary", size: "sm", onClick: () =>
                              setEditState((prev) => ({
                                ...prev,
                                title: { ...prev.title, editing: true },
                              })), children: __lazy(() => __html`<i class="bi-pencil"></i>`)})
                        )}`
                    )}</div><p class="AEDP-event-id">ID del evento: <code>${event.id}</code></p></div><div class="AEDP-description-section"><div class="AEDP-description-item"><div class="AEDP-description-header"><h3 class="AEDP-description-title">Descripción breve</h3><div class="AEDP-description-actions">${editState.shortDescription.editing ? (
                          __html`${__h(Button, {variant: "success", size: "sm", onClick: handleSaveShortDescription, disabled: pending, children: __lazy(() => __html`Guardar`)})}${__h(Button, {variant: "outline-secondary", size: "sm", onClick: () => {
                                setEditState((prev) => ({
                                  ...prev,
                                  shortDescription: {
                                    ...prev.shortDescription,
                                    editing: false,
                                    value: event.descripcionbreve || event.descripcionBreve || '',
                                  },
                                }));
                              }, children: __lazy(() => __html`Cancelar`)})}`
                        ) : (
                          hasEditEvents && (
                            __html`<button class="AEDP-description-edit-btn"${__on("click", () =>
                                setEditState((prev) => ({
                                  ...prev,
                                  shortDescription: { ...prev.shortDescription, editing: true },
                                })))} title="Editar descripción breve"><i class="bi-pencil"></i></button>`
                          )
                        )}</div></div>${editState.shortDescription.editing ? (
                      __h(Form.Control, {as: "textarea", rows: 3, maxLength: 320, value: editState.shortDescription.value, onChange: (e) =>
                          setEditState((prev) => ({
                            ...prev,
                            shortDescription: { ...prev.shortDescription, value: e.target.value },
                          })), placeholder: "Añade una descripción breve para destacar el evento."})
                    ) : (
                      __html`<p class="AEDP-description-content" data-placeholder="Añade una descripción breve para destacar el evento.">${event.descripcionbreve || event.descripcionBreve || 'Añade una descripción breve para destacar el evento.'}</p>`
                    )}</div><div class="AEDP-description-item"><div class="AEDP-description-header"><h3 class="AEDP-description-title">Descripción completa</h3><div class="AEDP-description-actions">${editState.fullDescription.editing ? (
                          __html`${__h(Button, {variant: "success", size: "sm", onClick: handleSaveFullDescription, disabled: pending, children: __lazy(() => __html`Guardar`)})}${__h(Button, {variant: "outline-secondary", size: "sm", onClick: () => {
                                setEditState((prev) => ({
                                  ...prev,
                                  fullDescription: {
                                    ...prev.fullDescription,
                                    editing: false,
                                    value: event.descripcioncompleta || event.descripcionExtendida || '',
                                  },
                                }));
                              }, children: __lazy(() => __html`Cancelar`)})}`
                        ) : (
                          hasEditEvents && (
                            __html`<button class="AEDP-description-edit-btn"${__on("click", () =>
                                setEditState((prev) => ({
                                  ...prev,
                                  fullDescription: { ...prev.fullDescription, editing: true },
                                })))} title="Editar descripción completa"><i class="bi-pencil"></i></button>`
                          )
                        )}</div></div>${editState.fullDescription.editing ? (
                      __h(Form.Control, {as: "textarea", rows: 6, maxLength: 4000, value: editState.fullDescription.value, onChange: (e) =>
                          setEditState((prev) => ({
                            ...prev,
                            fullDescription: { ...prev.fullDescription, value: e.target.value },
                          })), placeholder: "Agrega una descripción completa para informar a los participantes."})
                    ) : (
                      __html`<p class="AEDP-description-content" data-placeholder="Agrega una descripción completa para informar a los participantes.">${event.descripcioncompleta || event.descripcionExtendida || 'Agrega una descripción completa para informar a los participantes.'}</p>`
                    )}</div></div><div class="AEDP-info-section"><div class="AEDP-info-card"><div class="AEDP-info-card-header"><label class="AEDP-info-label"><i class="bi-calendar3 me-2"></i>Formato</label></div><div class="AEDP-info-card-body"><div class="AEDP-format-display"><div${__attr("class", `AEDP-format-indicator ${event.formato === 'presencial' ? 'AEDP-format-presencial' : 'AEDP-format-virtual'}`)}><i${__attr("class", `bi-${event.formato === 'presencial' ? 'geo-alt' : 'camera-video'} me-2`)}></i>${event.formato === 'presencial' ? 'Presencial' : 'Virtual'}</div>${hasEditEvents && (
                          __html`<button type="button" class="AEDP-format-toggle-btn"${__on("click", handleChangeFormat)}${__attr("disabled", pending)}><i class="bi-arrow-repeat"></i>Cambiar a ${event.formato === 'presencial' ? 'Virtual' : 'Presencial'}</button>`
                        )}</div></div></div><div class="AEDP-info-card"><div class="AEDP-info-card-header"><label class="AEDP-info-label"><i${__attr("class", `bi-${event.formato === 'presencial' ? 'geo-alt' : 'link-45deg'} me-2`)}></i>Link ${event.formato === 'presencial' ? 'Presencial' : 'Virtual'}</label></div><div class="AEDP-info-card-body">${editState.link.editing ? (
                        __html`<div class="AEDP-link-edit">${__h(Form.Control, {value: editState.link.value, onChange: (e) =>
                              setEditState((prev) => ({
                                ...prev,
                                link: { ...prev.link, value: e.target.value },
                              })), placeholder: `Ingresa el link ${event.formato === 'presencial' ? 'presencial' : 'virtual'}`, className: "AEDP-link-input"})}<div class="AEDP-link-actions"><button type="button" class="AEDP-link-save-btn"${__on("click", handleSaveLink)}${__attr("disabled", pending)}><i class="bi-check"></i>Guardar</button><button type="button" class="AEDP-link-cancel-btn"${__on("click", () => {
                                const currentLink = event.formato === 'presencial'
                                  ? (event.linkpresencial || event.linkPresencial || '')
                                  : (event.linkvirtual || event.linkVirtual || '');
                                setEditState((prev) => ({
                                  ...prev,
                                  link: { ...prev.link, editing: false, value: currentLink },
                                }));
                              })}><i class="bi-x"></i>Cancelar</button></div></div>`
                      ) : (
                        __html`<div class="AEDP-link-display"><span${__attr("class", `AEDP-link-value ${(event.formato === 'presencial' ? (event.linkpresencial || event.linkPresencial) : (event.linkvirtual || event.linkVirtual)) ? '' : 'AEDP-link-empty'}`)}>${event.formato === 'presencial'
                              ? (event.linkpresencial || event.linkPresencial || 'No especificado')
                              : (event.linkvirtual || event.linkVirtual || 'No especificado')}</span>${hasEditEvents && (
                            __html`<button type="button" class="AEDP-link-edit-btn"${__on("click", () =>
                                setEditState((prev) => ({
                                  ...prev,
                                  link: { ...prev.link, editing: true },
                                })))}><i class="bi-pencil"></i></button>`
                          )}</div>`
                      )}</div></div>${event.formato === 'presencial' && (
                    __html`<div class="AEDP-info-card"><div class="AEDP-info-card-header"><label class="AEDP-info-label"><i class="bi-geo-alt-fill me-2"></i>Dirección de Referencia</label></div><div class="AEDP-info-card-body">${editState.direccion.editing ? (
                          __html`<div class="AEDP-link-edit">${__h(Form.Control, {value: editState.direccion.value, onChange: (e) =>
                                setEditState((prev) => ({
                                  ...prev,
                                  direccion: { ...prev.direccion, value: e.target.value },
                                })), placeholder: "Ej: Av. Victorica 5557, Moreno, Buenos Aires", className: "AEDP-link-input"})}<div class="AEDP-link-actions"><button type="button" class="AEDP-link-save-btn"${__on("click", handleSaveDireccion)}${__attr("disabled", pending)}><i class="bi-check"></i>Guardar</button><button type="button" class="AEDP-link-cancel-btn"${__on("click", () => {
                                  const currentDireccion = event.direccion || '';
                                  setEditState((prev) => ({
                                    ...prev,
                                    direccion: { ...prev.direccion, editing: false, value: currentDireccion },
                                  }));
                                })}><i class="bi-x"></i>Cancelar</button></div></div>`
                        ) : (
                          __html`<div class="AEDP-link-display"><span${__attr("class", `AEDP-link-value ${event.direccion ? '' : 'AEDP-link-empty'}`)}>${event.direccion || 'No especificado'}</span>${hasEditEvents && (
                              __html`<button type="button" class="AEDP-link-edit-btn"${__on("click", () =>
                                  setEditState((prev) => ({
                                    ...prev,
                                    direccion: { ...prev.direccion, editing: true },
                                  })))}><i class="bi-pencil"></i></button>`
                            )}</div>`
                        )}</div></div>`
                  )}<div class="AEDP-info-card"><div class="AEDP-info-card-header"><label class="AEDP-info-label"><i class="bi-people me-2"></i>Cupos Disponibles</label></div><div class="AEDP-info-card-body">${editState.cupos.editing ? (
                        __html`<div class="AEDP-link-edit">${__h(Form.Control, {type: "number", value: editState.cupos.value, onChange: (e) =>
                              setEditState((prev) => ({
                                ...prev,
                                cupos: { ...prev.cupos, value: parseInt(e.target.value) || 0 },
                              })), min: "0", className: "AEDP-link-input"})}<div class="AEDP-link-actions"><button type="button" class="AEDP-link-save-btn"${__on("click", handleSaveCupos)}${__attr("disabled", pending)}><i class="bi-check"></i>Guardar</button><button type="button" class="AEDP-link-cancel-btn"${__on("click", () => {
                                setEditState((prev) => ({
                                  ...prev,
                                  cupos: {
                                    ...prev.cupos,
                                    editing: false,
                                    value: event.cuposdisponibles || event.cupos || 0,
                                  },
                                }));
                              })}><i class="bi-x"></i>Cancelar</button></div></div>`
                      ) : (
                        __html`<div class="AEDP-link-display"><span class="AEDP-link-value">${event.cuposdisponibles || event.cupos || 0}</span>${hasEditEvents && (
                            __html`<button type="button" class="AEDP-link-edit-btn"${__on("click", () =>
                                setEditState((prev) => ({
                                  ...prev,
                                  cupos: { ...prev.cupos, editing: true },
                                })))}><i class="bi-pencil"></i></button>`
                          )}</div>`
                      )}</div></div></div></div></div><section class="AEDP-days-section"><div class="AEDP-days-container"><div class="AEDP-days-header"><div${__attr("style", { display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 })}><button type="button"${__on("click", () => setIsDaysExpanded(!isDaysExpanded))}${__attr("style", {
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        color: '#495057'
                      })}><i${__attr("class", `bi-chevron-${isDaysExpanded ? 'down' : 'right'}`)}${__attr("style", { fontSize: '1.25rem' })}></i></button><div><h2 class="AEDP-days-title">Días del Evento</h2><p class="AEDP-days-subtitle">Organiza los días del evento y asigna clases a cada uno.</p></div></div>${hasEditEvents && (
                    __h(Button, {variant: "primary", onClick: () => {
                      setDayDraft({ id: null, fecha: '', titulo: '', descripcion: '', horaInicio: '', horaFin: '' });
                      setShowDayModal(true);
                    }, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Agregar Fecha`)})
                  )}</div>${isDaysExpanded && (
                __html`<div class="AEDP-days-content">${loadingDays ? (
                    __html`<div class="AEDP-loading">${__h(Spinner, {animation: "border", size: "sm"})}<span class="ms-2">Cargando días...</span></div>`
                  ) : eventDays.length === 0 ? (
                    __html`<div class="AEDP-empty-state"><i class="bi-calendar-x"></i><h5 class="AEDP-empty-title">Aún no hay días creados</h5><p>Organiza el evento creando días con sus fechas y descripciones.</p>${hasEditEvents && (
                        __html`<button class="AEDP-empty-classes-button"${__on("click", () => {
                          setDayDraft({ id: null, fecha: '', titulo: '', descripcion: '', horaInicio: '', horaFin: '' });
                          setShowDayModal(true);
                        })}><i class="bi-plus-circle"></i>Crear primer día</button>`
                      )}</div>`
                  ) : (
                    __html`<div class="AEDP-days-grid">${eventDays.map((day) => (
                        __html`<div${__attr("data-key", day.id)} class="AEDP-day-card"><div class="AEDP-day-header"><div><h5 class="AEDP-day-title">${day.titulo}</h5><div class="AEDP-day-date"><i class="bi-calendar3"></i><span>${new Date(day.fecha).toLocaleDateString('es-ES', {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                  })}</span>${(day.horaInicio || day.horaFin) && (
                                  __html`<span class="AEDP-day-time"><i class="bi-clock"></i>${day.horaInicio ? (
                                      __html`${day.horaInicio.substring(0, 5)}${day.horaFin && ` - ${day.horaFin.substring(0, 5)}`}`
                                    ) : (
                                      day.horaFin && day.horaFin.substring(0, 5)
                                    )}</span>`
                                )}</div></div>${hasEditEvents && (
                              __html`<div class="AEDP-day-actions">${__h(Button, {variant: "outline-primary", size: "sm", onClick: () => {
                                    setDayDraft({
                                      id: day.id,
                                      fecha: day.fecha,
                                      titulo: day.titulo,
                                      descripcion: day.descripcion || '',
                                      horaInicio: day.horaInicio || '',
                                      horaFin: day.horaFin || '',
                                    });
                                    setShowDayModal(true);
                                  }, children: __lazy(() => __html`<i class="bi-pencil"></i>`)})}${__h(Button, {variant: "outline-danger", size: "sm", onClick: () => handleDeleteDay(day.id), children: __lazy(() => __html`<i class="bi-trash"></i>`)})}</div>`
                            )}</div>${day.descripcion && (
                            __html`<div class="AEDP-day-body"><p class="AEDP-day-description">${day.descripcion}</p></div>`
                          )}</div>`
                      ))}</div>`
                  )}</div>`
                )}</div></section><section class="AEDP-classes-section"><div class="AEDP-classes-container"><div class="AEDP-classes-header"><div${__attr("style", { display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 })}><button type="button"${__on("click", () => setIsClassesExpanded(!isClassesExpanded))}${__attr("style", {
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        color: '#495057'
                      })}><i${__attr("class", `bi-chevron-${isClassesExpanded ? 'down' : 'right'}`)}${__attr("style", { fontSize: '1.25rem' })}></i></button><div><h2 class="AEDP-classes-title">Clases del Evento</h2><p class="AEDP-classes-subtitle">Organiza las clases del evento con sus fechas y descripciones.</p></div></div>${hasEditEvents && (
                    __h(Button, {variant: "primary", onClick: () => setShowClassModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Clase`)})
                  )}</div>${isClassesExpanded && (
                __html`<div class="AEDP-classes-content">${loadingClasses ? (
                    __html`<div class="AEDP-loading">${__h(Spinner, {animation: "border", size: "sm"})}<span class="ms-2">Cargando clases...</span></div>`
                  ) : eventClasses.length === 0 ? (
                    __html`<div class="AEDP-empty-state"><i class="bi-calendar-x"></i><h5 class="AEDP-empty-title">Aún no hay clases creadas</h5><p>Organiza el evento creando clases con sus fechas y descripciones.</p>${hasEditEvents && (
                        __html`<button class="AEDP-empty-classes-button"${__on("click", () => setShowClassModal(true))}><i class="bi-plus-circle"></i>Crear primera clase</button>`
                      )}</div>`
                  ) : (
                    __html`<div class="AEDP-classes-grid">${eventClasses
                        .slice()
                        .sort((a, b) => (a.orderIndex || a.orden || 0) - (b.orderIndex || b.orden || 0))
                        .map((classItem) => (
                          __html`<div${__attr("data-key", classItem.id)} class="AEDP-class-card"><div class="AEDP-class-header"><div class="AEDP-class-header-left"><span class="AEDP-class-order-badge">${(classItem.orderIndex !== null && classItem.orderIndex !== undefined) 
                                    ? classItem.orderIndex + 1 
                                    : (classItem.orden !== null && classItem.orden !== undefined) 
                                      ? classItem.orden + 1 
                                      : '?'}</span><h5>${classItem.tituloclaseevento || classItem.nombre || 'Clase sin título'}</h5></div>${hasEditEvents && (
                                __html`<div class="AEDP-class-actions">${__h(Button, {variant: "outline-primary", size: "sm", onClick: () => {
                                      setClassDraft({
                                        id: classItem.id,
                                        tituloclaseevento: classItem.tituloclaseevento || classItem.nombre || '',
                                        descripcionbreve: classItem.descripcionbreve || classItem.descripcionBreve || '',
                                        descripcioncompleta: classItem.descripcioncompleta || classItem.descripcionCompleta || '',
                                        diaclase: classItem.diaclase || '',
                                        orderIndex: classItem.orderIndex || classItem.orden || 0, // Mantener para compatibilidad, pero no se muestra en el formulario
                                      });
                                      setShowClassModal(true);
                                    }, children: __lazy(() => __html`<i class="bi-pencil"></i>`)})}${__h(Button, {variant: "outline-danger", size: "sm", onClick: () => handleDeleteClass(classItem.id), children: __lazy(() => __html`<i class="bi-trash"></i>`)})}</div>`
                              )}</div><div class="AEDP-class-body">${classItem.descripcionbreve || classItem.descripcionBreve ? (
                                __html`<p class="AEDP-class-description">${classItem.descripcionbreve || classItem.descripcionBreve}</p>`
                              ) : null}${classItem.diaclase && (
                                __html`<div class="AEDP-class-meta"><i class="bi-calendar3"></i>${new Date(classItem.diaclase).toLocaleDateString('es-ES', {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                  })}</div>`
                              )}</div></div>`
                        ))}</div>`
                  )}</div>`
                )}</div></section><section class="AEDP-codes-section"><div class="AEDP-codes-container"><div class="AEDP-codes-header"><div${__attr("style", { display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 })}><button type="button"${__on("click", () => setIsCodesExpanded(!isCodesExpanded))}${__attr("style", {
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        color: '#495057'
                      })}><i${__attr("class", `bi-chevron-${isCodesExpanded ? 'down' : 'right'}`)}${__attr("style", { fontSize: '1.25rem' })}></i></button><div><h2 class="AEDP-codes-title">Códigos de Acceso</h2><p class="AEDP-codes-subtitle">Gestiona los códigos de acceso que los usuarios compran para acceder al evento.</p></div></div>${hasEditEvents && (
                    __h(Button, {variant: "primary", onClick: () => setShowGenerateCodeModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Generar Códigos`)})
                  )}</div>${isCodesExpanded && (
                __html`${codeStats && (
                  __html`<div class="AEDP-codes-stats"><div class="AEDP-code-stat-card"><div class="AEDP-code-stat-icon"${__attr("style", { background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' })}><i class="bi-hash"></i></div><div class="AEDP-code-stat-content"><div class="AEDP-code-stat-value">${codeStats.total || 0}</div><div class="AEDP-code-stat-label">Total</div></div></div><div class="AEDP-code-stat-card"><div class="AEDP-code-stat-icon"${__attr("style", { background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' })}><i class="bi-check-circle"></i></div><div class="AEDP-code-stat-content"><div class="AEDP-code-stat-value">${codeStats.available || 0}</div><div class="AEDP-code-stat-label">Disponibles</div></div></div><div class="AEDP-code-stat-card"><div class="AEDP-code-stat-icon"${__attr("style", { background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' })}><i class="bi-person-check"></i></div><div class="AEDP-code-stat-content"><div class="AEDP-code-stat-value">${codeStats.assigned || 0}</div><div class="AEDP-code-stat-label">Asignados</div></div></div><div class="AEDP-code-stat-card"><div class="AEDP-code-stat-icon"${__attr("style", { background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' })}><i class="bi-check2-circle"></i></div><div class="AEDP-code-stat-content"><div class="AEDP-code-stat-value">${codeStats.used || 0}</div><div class="AEDP-code-stat-label">Usados</div></div></div><div class="AEDP-code-stat-card"><div class="AEDP-code-stat-icon"${__attr("style", { background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' })}><i class="bi-x-circle"></i></div><div class="AEDP-code-stat-content"><div class="AEDP-code-stat-value">${codeStats.cancelled || 0}</div><div class="AEDP-code-stat-label">Cancelados</div></div></div></div>`
                )}<div class="AEDP-codes-filters">${__h(Form.Select, {value: codeFilter, onChange: (e) => setCodeFilter(e.target.value), style: { maxWidth: '200px' }, children: __lazy(() => __html`<option value="all">Todos</option><option value="available">Disponibles</option><option value="assigned">Asignados</option><option value="used">Usados</option><option value="cancelled">Cancelados</option>`)})}${__h(Button, {variant: "outline-secondary", size: "sm", onClick: () => Promise.all([fetchEventCodes(), fetchCodeStats()]), children: __lazy(() => __html`<i class="bi-arrow-clockwise me-2"></i>Actualizar`)})}${filteredCodes.length > 0 && (
                    __html`<span class="AEDP-codes-count">Mostrando ${startIndex + 1}-${Math.min(endIndex, filteredCodes.length)} de ${filteredCodes.length} códigos</span>`
                  )}</div><div class="AEDP-codes-content">${loadingCodes ? (
                    __html`<div class="AEDP-loading">${__h(Spinner, {animation: "border", size: "sm"})}<span class="ms-2">Cargando códigos...</span></div>`
                  ) : filteredCodes.length === 0 ? (
                    __html`<div class="AEDP-empty-state"><i class="bi-ticket-perforated"></i><h5 class="AEDP-empty-title">${eventCodes.length === 0
                          ? 'Aún no hay códigos generados'
                          : 'No hay códigos con este filtro'}</h5><p>${eventCodes.length === 0
                          ? 'Genera códigos de acceso para que los usuarios puedan comprar acceso al evento.'
                          : 'Intenta cambiar el filtro para ver más códigos.'}</p>${hasEditEvents && eventCodes.length === 0 && (
                        __html`<button class="AEDP-empty-classes-button"${__on("click", () => setShowGenerateCodeModal(true))}><i class="bi-plus-circle"></i>Generar primeros códigos</button>`
                      )}</div>`
                  ) : (
                    __html`<div class="AEDP-codes-table-wrapper"><table class="AEDP-codes-table"><thead><tr><th>Código</th><th>Estado</th><th>Usuario</th><th>Asignado</th><th>Usado</th><th>Acciones</th></tr></thead><tbody>${paginatedCodes.map((code) => (
                              __html`<tr${__attr("data-key", code.id)}><td><code class="AEDP-code-value">${code.code}</code></td><td>${__h(Badge, {className: code.status === 'available'
                                        ? 'AEDP-badge-available'
                                        : code.status === 'assigned'
                                        ? 'AEDP-badge-assigned'
                                        : code.status === 'used'
                                        ? 'AEDP-badge-used'
                                        : 'AEDP-badge-cancelled', children: __lazy(() => __html`${code.status === 'available'
                                      ? 'Disponible'
                                      : code.status === 'assigned'
                                      ? 'Asignado'
                                      : code.status === 'used'
                                      ? 'Usado'
                                      : 'Cancelado'}`)})}</td><td>${code.assignedUser ? (
                                    __html`<span>${code.assignedUser.nombre} ${code.assignedUser.apellido}<br><small class="text-muted">${code.assignedUser.email}</small></span>`
                                  ) : (
                                    __html`<span class="text-muted">-</span>`
                                  )}</td><td>${code.assignedAt
                                    ? new Date(code.assignedAt).toLocaleDateString('es-ES', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })
                                    : '-'}</td><td>${code.usedAt
                                    ? new Date(code.usedAt).toLocaleDateString('es-ES', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })
                                    : '-'}</td><td>${code.status !== 'cancelled' && code.status !== 'used' && hasEditEvents && (
                                    __h(Button, {variant: "outline-danger", size: "sm", onClick: () => handleCancelCode(code.id), title: "Cancelar código", children: __lazy(() => __html`<i class="bi-x-circle"></i>`)})
                                  )}</td></tr>`
                            ))}</tbody></table></div>${totalPages > 1 && (
                        __html`<div class="AEDP-codes-pagination">${__h(Button, {variant: "outline-secondary", size: "sm", onClick: () => setCurrentPage((prev) => Math.max(1, prev - 1)), disabled: currentPage === 1, children: __lazy(() => __html`<i class="bi-chevron-left"></i>Anterior`)})}<div class="AEDP-codes-pagination-pages">${Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                              // Mostrar solo algunas páginas alrededor de la actual
                              if (
                                page === 1 ||
                                page === totalPages ||
                                (page >= currentPage - 1 && page <= currentPage + 1)
                              ) {
                                return (
                                  __h(Button, {variant: currentPage === page ? 'primary' : 'outline-secondary', size: "sm", onClick: () => setCurrentPage(page), className: "AEDP-codes-page-btn", children: __lazy(() => __html`${page}`)}, page)
                                );
                              } else if (page === currentPage - 2 || page === currentPage + 2) {
                                return (
                                  __html`<span${__attr("data-key", page)} class="AEDP-codes-pagination-ellipsis">...</span>`
                                );
                              }
                              return null;
                            })}</div>${__h(Button, {variant: "outline-secondary", size: "sm", onClick: () => setCurrentPage((prev) => Math.min(totalPages, prev + 1)), disabled: currentPage === totalPages, children: __lazy(() => __html`Siguiente<i class="bi-chevron-right"></i>`)})}</div>`
                      )}`
                  )}</div>`
                )}</div></section></div></main></div>${__h(Modal, {show: showImageModal, onHide: () => setShowImageModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Cambiar Imagen del Evento`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Seleccionar Imagen`)})}${__h(Form.Control, {type: "file", accept: "image/*", onChange: (e) => setImageFile(e.target.files[0])})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowImageModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleImageUpload, disabled: imageLoading || !imageFile, children: __lazy(() => __html`${imageLoading ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Subiendo...`
            ) : (
              'Subir Imagen'
            )}`)})}`)})}`)})}${__h(Modal, {show: showClassModal, onHide: () => setShowClassModal(false), centered: true, size: "lg", children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`${classDraft.id ? 'Editar Clase' : 'Crear Clase'}`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Título de la Clase *`)})}${__h(Form.Control, {value: classDraft.tituloclaseevento, onChange: (e) => setClassDraft({ ...classDraft, tituloclaseevento: e.target.value }), placeholder: "Ingresa el título de la clase", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción Breve`)})}${__h(Form.Control, {as: "textarea", rows: 3, value: classDraft.descripcionbreve, onChange: (e) => setClassDraft({ ...classDraft, descripcionbreve: e.target.value }), placeholder: "Descripción breve de la clase"})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción Completa`)})}${__h(Form.Control, {as: "textarea", rows: 5, value: classDraft.descripcioncompleta, onChange: (e) => setClassDraft({ ...classDraft, descripcioncompleta: e.target.value }), placeholder: "Descripción completa de la clase"})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Asignar a Día del Evento`)})}${__h(Form.Select, {value: classDraft.diaclase || '', onChange: (e) => setClassDraft({ ...classDraft, diaclase: e.target.value || '' }), children: __lazy(() => __html`<option value="">Sin asignar</option>${eventDays.map((day) => (
                __html`<option${__attr("data-key", day.id)}${__attr("value", day.fecha)}>${day.titulo} - ${new Date(day.fecha).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}</option>`
              ))}`)})}${eventDays.length === 0 && (
              __h(Form.Text, {className: "text-muted", children: __lazy(() => __html`No hay días creados. Crea días del evento primero para poder asignar clases.`)})
            )}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowClassModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleSaveClass, disabled: classLoading || !classDraft.tituloclaseevento.trim(), children: __lazy(() => __html`${classLoading ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Guardando...`
            ) : classDraft.id ? (
              'Actualizar'
            ) : (
              'Crear'
            )}`)})}`)})}`)})}${__h(Modal, {show: showDayModal, onHide: () => setShowDayModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`${dayDraft.id ? 'Editar Día' : 'Crear Día'}`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Fecha *`)})}${__h(Form.Control, {type: "date", value: dayDraft.fecha, onChange: (e) => setDayDraft({ ...dayDraft, fecha: e.target.value }), required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Título *`)})}${__h(Form.Control, {value: dayDraft.titulo, onChange: (e) => setDayDraft({ ...dayDraft, titulo: e.target.value }), placeholder: "Ej: Día 1, Inauguración, etc.", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 3, value: dayDraft.descripcion, onChange: (e) => setDayDraft({ ...dayDraft, descripcion: e.target.value }), placeholder: "Descripción del día del evento"})}`)})}<div class="row">${__h(Form.Group, {className: "mb-3 col-md-6", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Hora de Inicio`)})}${__h(Form.Control, {type: "time", value: dayDraft.horaInicio, onChange: (e) => setDayDraft({ ...dayDraft, horaInicio: e.target.value })})}`)})}${__h(Form.Group, {className: "mb-3 col-md-6", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Hora de Fin`)})}${__h(Form.Control, {type: "time", value: dayDraft.horaFin, onChange: (e) => setDayDraft({ ...dayDraft, horaFin: e.target.value })})}`)})}</div>`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowDayModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleSaveDay, disabled: dayLoading || !dayDraft.fecha || !dayDraft.titulo.trim() || (dayDraft.horaInicio && dayDraft.horaFin && dayDraft.horaInicio >= dayDraft.horaFin), children: __lazy(() => __html`${dayLoading ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Guardando...`
            ) : (
              dayDraft.id ? 'Actualizar' : 'Crear'
            )}`)})}`)})}`)})}${__h(Modal, {show: showGenerateCodeModal, onHide: () => setShowGenerateCodeModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Generar Códigos de Acceso`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Cantidad de códigos a generar *`)})}${__h(Form.Control, {type: "number", min: "1", max: "1000", value: codeQuantity, onChange: (e) => setCodeQuantity(parseInt(e.target.value) || 1), placeholder: "Ej: 10, 50, 100"})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`Puedes generar entre 1 y 1000 códigos a la vez. Cada código será único de 6 caracteres alfanuméricos.`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowGenerateCodeModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleGenerateCodes, disabled: codeLoading || !codeQuantity || codeQuantity <= 0 || codeQuantity > 1000, children: __lazy(() => __html`${codeLoading ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Generando...`
            ) : (
              'Generar Códigos'
            )}`)})}`)})}`)})}</div>`
  );
};

const AdminEventosDetallePage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminEventosDetalleInner, {})}`)})
);

export default AdminEventosDetallePage;

