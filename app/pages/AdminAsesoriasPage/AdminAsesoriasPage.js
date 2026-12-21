import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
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

const AsesoriaSkeleton = () => (
  __html`<div class="AAP-skeleton"><div class="AAP-skeleton-body"><div class="AAP-skeleton-line AAP-skeleton-line--short"></div><div class="AAP-skeleton-line AAP-skeleton-line--medium"></div><div class="AAP-skeleton-line AAP-skeleton-line--long"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="AAP-stat-card"><div${__attr("class", classNames('AAP-stat-icon', `AAP-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="AAP-stat-content"><div class="AAP-stat-value">${value}</div><div class="AAP-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate }) => (
  __html`<div class="AAP-empty-state"><i class="bi-chat-dots AAP-empty-icon"></i><h5 class="AAP-empty-title">Aún no hay asesorías</h5><p class="AAP-empty-description">Crea tu primera asesoría para comenzar a gestionar las consultas de los usuarios.</p>${onCreate && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear asesoría`)})
    )}</div>`
);

const AdminAsesoriasPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasViewAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_ASESORIAS), [user]);
  const hasCreateAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_ASESORIAS), [user]);
  const hasEditAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_ASESORIAS), [user]);
  const hasDeleteAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_ASESORIAS), [user]);
  const hasViewStats = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_ESTADISTICAS_ASESORIAS), [user]);
  const hasViewProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PROFESORES), [user]);
  const hasCreateProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_PROFESORES), [user]);
  const hasEditProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_PROFESORES), [user]);
  const hasDeleteProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_PROFESORES), [user]);

  // Si no tiene permiso para ver asesorías, redirigir
  useEffect(() => {
    if (user && !hasViewAsesorias) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de asesorías.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewAsesorias, navigate, notify]);

  const [stats, setStats] = useState({ 
    total: 0, 
    disponibles: 0, 
    noDisponibles: 0 
  });
  const [asesorias, setAsesorias] = useState([]);
  const [profesores, setProfesores] = useState([]);
  const [search, setSearch] = useState('');
  const [filterProfesor, setFilterProfesor] = useState('');
  const [filterDisponible, setFilterDisponible] = useState('');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingAsesorias, setLoadingAsesorias] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createAsesoriaData, setCreateAsesoriaData] = useState({
    profesor_id: '',
    Zoom: '',
    disponible: true,
    text: '',
    start_time: '',
    end_time: '',
    Precio: '',
  });
  const [creatingAsesoria, setCreatingAsesoria] = useState(false);
  
  // Estados para profesores
  const [expandedProfesores, setExpandedProfesores] = useState(false);
  const [searchProfesores, setSearchProfesores] = useState('');
  const [filterEspecialidad, setFilterEspecialidad] = useState('');
  const [loadingProfesores, setLoadingProfesores] = useState(false);
  const [showCreateProfesorModal, setShowCreateProfesorModal] = useState(false);
  const [createProfesorData, setCreateProfesorData] = useState({
    Nombre: '',
    apellido: '',
    Especialidad: '',
    Descripcion: '',
    Foto: '',
  });
  const [profesorImageFile, setProfesorImageFile] = useState(null);
  const [profesorImagePreview, setProfesorImagePreview] = useState(null);
  const [uploadingProfesorImage, setUploadingProfesorImage] = useState(false);
  const [creatingProfesor, setCreatingProfesor] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token || !hasViewStats) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/asesorias/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats({
        total: data.stats?.total ?? 0,
        disponibles: data.stats?.disponibles ?? 0,
        noDisponibles: data.stats?.noDisponibles ?? 0,
      });
    } catch (error) {
      logError('[AdminAsesoriasPage] Error fetching stats:', error);
      notify({
        title: 'No pudimos obtener las estadísticas',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchProfesores = async (isRefresh = false) => {
    if (!token || !hasViewProfesores) return;
    if (!isRefresh) setLoadingProfesores(true);
    try {
      const params = new URLSearchParams();
      if (searchProfesores) params.append('search', searchProfesores);
      if (filterEspecialidad) params.append('especialidad', filterEspecialidad);

      const response = await fetch(buildApiUrl(`/api/profesores?${params.toString()}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al cargar profesores');
      }
      const data = await response.json();
      setProfesores(data.profesores || []);
    } catch (error) {
      logError('[AdminAsesoriasPage] Error fetching profesores:', error);
      notify({
        title: 'No pudimos cargar los profesores',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingProfesores(false);
    }
  };

  const fetchAsesorias = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingAsesorias(true);
    try {
      const params = new URLSearchParams();
      if (filterProfesor) params.append('profesor_id', filterProfesor);
      if (filterDisponible !== '') params.append('disponible', filterDisponible);
      if (search) params.append('search', search);

      const response = await fetch(buildApiUrl(`/api/asesorias?${params.toString()}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Error al cargar asesorías (${response.status})`);
      }
      const data = await response.json();
      setAsesorias(data.asesorias || []);
    } catch (error) {
      logError('[AdminAsesoriasPage] Error fetching asesorias:', error);
      notify({
        title: 'No pudimos cargar las asesorías',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingAsesorias(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchProfesores();
  }, [token, hasViewStats, hasViewProfesores]);

  useEffect(() => {
    fetchAsesorias();
  }, [token, filterProfesor, filterDisponible, search]);

  useEffect(() => {
    if (expandedProfesores) {
      fetchProfesores();
    }
  }, [token, searchProfesores, filterEspecialidad, expandedProfesores, hasViewProfesores]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchStats(true), fetchAsesorias(true), fetchProfesores(true)]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'Se actualizaron las asesorías exitosamente.',
      variant: 'success',
    });
  };

  const handleProfesorImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfesorImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfesorImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadProfesorImage = async () => {
    if (!profesorImageFile) {
      notify({ title: 'Error', message: 'Selecciona una imagen', variant: 'error' });
      return;
    }

    setUploadingProfesorImage(true);
    try {
      const formData = new FormData();
      formData.append('profesorImage', profesorImageFile);

      const uploadResponse = await fetch(buildApiUrl('/api/profesores/upload-image'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json().catch(() => ({ error: 'Error desconocido al subir la imagen' }));
        throw new Error(errorData.error || `Error al subir la imagen (${uploadResponse.status})`);
      }

      const uploadData = await uploadResponse.json();
      const imageUrl = uploadData.imageUrl || uploadData.url;

      if (!imageUrl) {
        throw new Error('No se recibió la URL de la imagen');
      }

      setCreateProfesorData(prev => ({ ...prev, Foto: imageUrl }));
      setProfesorImageFile(null);
      setProfesorImagePreview(null);
      notify({
        title: 'Éxito',
        message: 'Foto subida correctamente',
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setUploadingProfesorImage(false);
    }
  };

  const handleCreateProfesor = async () => {
    if (!createProfesorData.Nombre || !createProfesorData.apellido) {
      notify({
        title: 'Campos requeridos',
        message: 'Nombre y Apellido son obligatorios',
        variant: 'warning',
      });
      return;
    }

    setCreatingProfesor(true);
    try {
      const response = await fetch(buildApiUrl('/api/profesores'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(createProfesorData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear profesor');
      }

      notify({
        title: 'Profesor creado',
        message: 'El profesor se creó exitosamente.',
        variant: 'success',
      });

      setShowCreateProfesorModal(false);
      setCreateProfesorData({
        Nombre: '',
        apellido: '',
        Especialidad: '',
        Descripcion: '',
        Foto: '',
      });
      setProfesorImageFile(null);
      setProfesorImagePreview(null);
      await fetchProfesores(true);
    } catch (error) {
      notify({
        title: 'Error al crear profesor',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setCreatingProfesor(false);
    }
  };

  const handleDeleteProfesor = async (profesorId, profesorName) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar al profesor "${profesorName}"?`)) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/profesores/${profesorId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar profesor');
      }

      notify({
        title: 'Éxito',
        message: 'Profesor eliminado exitosamente.',
        variant: 'success',
      });

      await fetchProfesores(true);
    } catch (error) {
      logError('Error eliminando profesor:', error);
      notify({
        title: 'Error',
        message: 'No se pudo eliminar el profesor.',
        variant: 'error',
      });
    }
  };

  // Obtener especialidades únicas para el filtro
  const especialidades = useMemo(() => {
    const unique = [...new Set(profesores.map(p => p.Especialidad).filter(Boolean))];
    return unique.sort();
  }, [profesores]);

  const handleCreateAsesoria = async () => {
    if (!createAsesoriaData.profesor_id || !createAsesoriaData.Precio) {
      notify({
        title: 'Campos requeridos',
        message: 'Profesor y Precio son obligatorios',
        variant: 'warning',
      });
      return;
    }

    setCreatingAsesoria(true);
    try {
      const response = await fetch(buildApiUrl('/api/asesorias'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(createAsesoriaData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear asesoría');
      }

      notify({
        title: 'Asesoría creada',
        message: 'La asesoría se creó exitosamente.',
        variant: 'success',
      });

      setShowCreateModal(false);
      setCreateAsesoriaData({
        profesor_id: '',
        Zoom: '',
        disponible: true,
        text: '',
        start_time: '',
        end_time: '',
        Precio: '',
      });
      await fetchAsesorias(true);
      await fetchStats(true);
    } catch (error) {
      notify({
        title: 'Error al crear asesoría',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setCreatingAsesoria(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'No definida';
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(price || 0);
  };

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "asesorias", onNavigate: (item) => navigate(item.path)})}<main class="admin-main"><div class="AAP-container"><div class="AAP-header"><div><h1 class="AAP-title"><i class="bi-chat-dots"></i>Asesorías</h1><p class="AAP-subtitle">Gestiona las asesorías disponibles para los usuarios</p></div><div class="AAP-header-actions">${__h(Button, {variant: "outline-secondary", onClick: handleRefresh, disabled: isRefreshing, children: __lazy(() => __html`<i${__attr("class", `bi-arrow-repeat ${isRefreshing ? 'spinning' : ''}`)}></i>`)})}${hasCreateAsesorias && (
                  __h(Button, {variant: "primary", onClick: () => setShowCreateModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Asesoría`)})
                )}</div></div>${hasViewStats && (
              __html`<div class="AAP-stats">${loadingStats ? (
                  __h(Spinner, {animation: "border", size: "sm"})
                ) : (
                  __html`${__h(StatsCard, {icon: "bi-chat-dots", label: "Total", value: stats.total, variant: "primary"})}${__h(StatsCard, {icon: "bi-check-circle", label: "Disponibles", value: stats.disponibles, variant: "success"})}${__h(StatsCard, {icon: "bi-x-circle", label: "No Disponibles", value: stats.noDisponibles, variant: "secondary"})}`
                )}</div>`
            )}<div class="AAP-filters">${__h(Form.Control, {type: "text", placeholder: "Buscar asesorías...", value: search, onChange: (e) => setSearch(e.target.value), className: "AAP-search-input"})}${__h(Form.Select, {value: filterProfesor, onChange: (e) => setFilterProfesor(e.target.value), className: "AAP-filter-select", children: __lazy(() => __html`<option value="">Todos los profesores</option>${profesores.map((prof) => (
                  __html`<option${__attr("data-key", prof.id)}${__attr("value", prof.id)}>${prof.Nombre} ${prof.apellido}</option>`
                ))}`)})}${__h(Form.Select, {value: filterDisponible, onChange: (e) => setFilterDisponible(e.target.value), className: "AAP-filter-select", children: __lazy(() => __html`<option value="">Todas</option><option value="true">Disponibles</option><option value="false">No Disponibles</option>`)})}</div>${hasViewProfesores && (
              __html`<section class="AAP-profesores-section"><div class="AAP-profesores-header"${__on("click", () => setExpandedProfesores(!expandedProfesores))}><h2 class="AAP-profesores-title"><i${__attr("class", `bi-chevron-${expandedProfesores ? 'down' : 'right'} AAP-profesores-chevron`)}></i>Profesores</h2>${expandedProfesores && hasCreateProfesores && (
                    __h(Button, {variant: "primary", size: "sm", onClick: (e) => {
                        e.stopPropagation();
                        setShowCreateProfesorModal(true);
                      }, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Profesor`)})
                  )}</div>${expandedProfesores && (
                  __html`<div class="AAP-profesores-content"><div class="AAP-profesores-filters">${__h(Form.Control, {type: "text", placeholder: "Buscar profesores...", value: searchProfesores, onChange: (e) => setSearchProfesores(e.target.value), className: "AAP-profesores-search-input"})}${__h(Form.Select, {value: filterEspecialidad, onChange: (e) => setFilterEspecialidad(e.target.value), className: "AAP-profesores-filter-select", children: __lazy(() => __html`<option value="">Todas las especialidades</option>${especialidades.map((esp) => (
                          __html`<option${__attr("data-key", esp)}${__attr("value", esp)}>${esp}</option>`
                        ))}`)})}</div>${loadingProfesores ? (
                      __html`<div class="AAP-profesores-skeletons">${[...Array(6)].map((_, i) => (
                          __html`<div${__attr("data-key", i)} class="AAP-profesor-skeleton"><div class="AAP-profesor-skeleton-image"></div><div class="AAP-profesor-skeleton-body"><div class="AAP-profesor-skeleton-line AAP-profesor-skeleton-line--short"></div><div class="AAP-profesor-skeleton-line AAP-profesor-skeleton-line--medium"></div></div></div>`
                        ))}</div>`
                    ) : profesores.length === 0 ? (
                      __html`<div class="AAP-profesores-empty"><i class="bi-person-badge"></i><p>No hay profesores creados.</p>${hasCreateProfesores && (
                          __h(Button, {variant: "outline-primary", size: "sm", onClick: () => setShowCreateProfesorModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear primer profesor`)})
                        )}</div>`
                    ) : (
                      __html`<div class="AAP-profesores-grid">${profesores.map((profesor) => (
                          __html`<div${__attr("data-key", profesor.id)} class="AAP-profesor-card"><div class="AAP-profesor-image-wrapper">${profesor.Foto ? (
                                __html`<img${__attr("src", resolveImageUrl(profesor.Foto))}${__attr("alt", `${profesor.Nombre} ${profesor.apellido}`)} class="AAP-profesor-image">`
                              ) : (
                                __html`<div class="AAP-profesor-image-placeholder"><i class="bi-person-badge"></i></div>`
                              )}</div><div class="AAP-profesor-body"><div class="AAP-profesor-header"><h3 class="AAP-profesor-name">${profesor.Nombre} ${profesor.apellido}</h3>${profesor.Especialidad && (
                                  __h(Badge, {bg: "primary", className: "AAP-profesor-specialty", children: __lazy(() => __html`${profesor.Especialidad}`)})
                                )}</div>${profesor.Descripcion && (
                                __html`<p class="AAP-profesor-description">${profesor.Descripcion.substring(0, 150)}${profesor.Descripcion.length > 150 ? '...' : ''}</p>`
                              )}<div class="AAP-profesor-actions">${hasEditProfesores && (
                                  __h(Button, {variant: "outline-primary", size: "sm", onClick: () => navigate(`/admin/profesores/${profesor.id}`), children: __lazy(() => __html`<i class="bi-pencil me-1"></i>Editar`)})
                                )}${hasDeleteProfesores && (
                                  __h(Button, {variant: "outline-danger", size: "sm", onClick: () => handleDeleteProfesor(profesor.id, `${profesor.Nombre} ${profesor.apellido}`), children: __lazy(() => __html`<i class="bi-trash me-1"></i>Eliminar`)})
                                )}</div></div></div>`
                        ))}</div>`
                    )}</div>`
                )}</section>`
            )}<div class="AAP-content">${loadingAsesorias ? (
                __html`<div class="AAP-skeletons">${[...Array(6)].map((_, i) => (
                    __h(AsesoriaSkeleton, {}, i)
                  ))}</div>`
              ) : asesorias.length === 0 ? (
                __h(EmptyState, {onCreate: hasCreateAsesorias ? () => setShowCreateModal(true) : null})
              ) : (
                __html`<div class="AAP-asesorias-grid">${asesorias.map((asesoria) => (
                    __html`<div${__attr("data-key", asesoria.id)} class="AAP-asesoria-card"${__on("click", () => navigate(`/admin/asesorias/${asesoria.id}`))}><div class="AAP-asesoria-header"><div class="AAP-asesoria-title"><h3>${asesoria.profesor
                              ? `${asesoria.profesor.Nombre} ${asesoria.profesor.apellido}`
                              : 'Profesor no asignado'}</h3>${asesoria.profesor?.Especialidad && (
                            __html`<span class="AAP-asesoria-specialty">${asesoria.profesor.Especialidad}</span>`
                          )}</div>${__h(Badge, {bg: asesoria.disponible ? 'success' : 'secondary', className: asesoria.disponible ? 'AAP-badge-disponible' : 'AAP-badge-no-disponible', children: __lazy(() => __html`${asesoria.disponible ? 'Disponible' : 'No Disponible'}`)})}</div><div class="AAP-asesoria-body">${asesoria.usuario && (
                          __html`<div class="AAP-asesoria-info"><i class="bi-person"></i><span>${asesoria.usuario.nombre} ${asesoria.usuario.apellido}</span></div>`
                        )}${asesoria.start_time && (
                          __html`<div class="AAP-asesoria-info"><i class="bi-calendar-event"></i><span>${formatDate(asesoria.start_time)}</span></div>`
                        )}${asesoria.end_time && (
                          __html`<div class="AAP-asesoria-info"><i class="bi-clock"></i><span>Hasta: ${formatDate(asesoria.end_time)}</span></div>`
                        )}<div class="AAP-asesoria-info"><i class="bi-cash-coin"></i><span class="AAP-asesoria-price">${formatPrice(asesoria.Precio)}</span></div>${asesoria.text && (
                          __html`<div class="AAP-asesoria-text"><p>${asesoria.text.substring(0, 100)}...</p></div>`
                        )}</div></div>`
                  ))}</div>`
              )}</div></div></main></div>${__h(Modal, {show: showCreateModal, onHide: () => setShowCreateModal(false), size: "lg", centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Crear Nueva Asesoría`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Profesor *`)})}${__h(Form.Select, {value: createAsesoriaData.profesor_id, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, profesor_id: e.target.value }), required: true, children: __lazy(() => __html`<option value="">Selecciona un profesor</option>${profesores.map((prof) => (
                  __html`<option${__attr("data-key", prof.id)}${__attr("value", prof.id)}>${prof.Nombre} ${prof.apellido} ${prof.Especialidad ? `- ${prof.Especialidad}` : ''}</option>`
                ))}`)})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Link de Zoom`)})}${__h(Form.Control, {type: "url", value: createAsesoriaData.Zoom, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, Zoom: e.target.value }), placeholder: "https://zoom.us/j/..."})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Precio (€) *`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", value: createAsesoriaData.Precio, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, Precio: e.target.value }), required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Fecha y Hora de Inicio`)})}${__h(Form.Control, {type: "datetime-local", value: createAsesoriaData.start_time, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, start_time: e.target.value })})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Fecha y Hora de Fin`)})}${__h(Form.Control, {type: "datetime-local", value: createAsesoriaData.end_time, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, end_time: e.target.value })})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Texto de Referencia`)})}${__h(Form.Control, {as: "textarea", rows: 3, value: createAsesoriaData.text, onChange: (e) =>
                  setCreateAsesoriaData({ ...createAsesoriaData, text: e.target.value }), placeholder: "Información adicional sobre la asesoría..."})}`)})}${__h(Form.Check, {type: "switch", id: "disponible-switch", label: "Disponible", checked: createAsesoriaData.disponible, onChange: (e) =>
                setCreateAsesoriaData({ ...createAsesoriaData, disponible: e.target.checked })})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowCreateModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleCreateAsesoria, disabled: creatingAsesoria || !createAsesoriaData.profesor_id || !createAsesoriaData.Precio, children: __lazy(() => __html`${creatingAsesoria ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Creando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Crear Asesoría`
            )}`)})}`)})}`)})}${__h(Modal, {show: showCreateProfesorModal, onHide: () => setShowCreateProfesorModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Crear Nuevo Profesor`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Foto del Profesor`)})}${profesorImagePreview ? (
                __html`<div class="mb-2"><img${__attr("src", profesorImagePreview)} alt="Preview"${__attr("style", { maxHeight: '200px', maxWidth: '100%', objectFit: 'contain', borderRadius: '0.5rem', marginBottom: '0.5rem' })}>${__h(Button, {variant: "outline-danger", size: "sm", onClick: () => {
                      setProfesorImageFile(null);
                      setProfesorImagePreview(null);
                      setCreateProfesorData(prev => ({ ...prev, Foto: '' }));
                    }, children: __lazy(() => __html`<i class="bi-trash me-1"></i>Eliminar`)})}</div>`
              ) : createProfesorData.Foto ? (
                __html`<div class="mb-2"><img${__attr("src", resolveImageUrl(createProfesorData.Foto))} alt="Foto actual"${__attr("style", { maxHeight: '200px', maxWidth: '100%', objectFit: 'contain', borderRadius: '0.5rem', marginBottom: '0.5rem' })}></div>`
              ) : null}${__h(Form.Control, {type: "file", accept: "image/*", onChange: handleProfesorImageChange, disabled: uploadingProfesorImage})}${profesorImageFile && !createProfesorData.Foto && (
                __h(Button, {variant: "outline-primary", size: "sm", className: "mt-2", onClick: handleUploadProfesorImage, disabled: uploadingProfesorImage, children: __lazy(() => __html`${uploadingProfesorImage ? (
                    __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Subiendo...`
                  ) : (
                    __html`<i class="bi-upload me-1"></i>Subir Foto`
                  )}`)})
              )}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre *`)})}${__h(Form.Control, {type: "text", value: createProfesorData.Nombre, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Nombre: e.target.value }), placeholder: "Nombre del profesor", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Apellido *`)})}${__h(Form.Control, {type: "text", value: createProfesorData.apellido, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, apellido: e.target.value }), placeholder: "Apellido del profesor", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Especialidad`)})}${__h(Form.Control, {type: "text", value: createProfesorData.Especialidad, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Especialidad: e.target.value }), placeholder: "Ej: Odontología, Ortodoncia, etc."})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 4, value: createProfesorData.Descripcion, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Descripcion: e.target.value }), placeholder: "Descripción del profesor..."})}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => {
            setShowCreateProfesorModal(false);
            setCreateProfesorData({
              Nombre: '',
              apellido: '',
              Especialidad: '',
              Descripcion: '',
              Foto: '',
            });
            setProfesorImageFile(null);
            setProfesorImagePreview(null);
          }, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleCreateProfesor, disabled: creatingProfesor || !createProfesorData.Nombre || !createProfesorData.apellido, children: __lazy(() => __html`${creatingProfesor ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Creando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Crear Profesor`
            )}`)})}`)})}`)})}</div>`
  );
};

const AdminAsesoriasPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminAsesoriasPageInner, {})}`)})
);

export default AdminAsesoriasPage;

