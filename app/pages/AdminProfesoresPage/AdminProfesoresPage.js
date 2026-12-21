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

const ProfesorSkeleton = () => (
  __html`<div class="APP-skeleton"><div class="APP-skeleton-image"></div><div class="APP-skeleton-body"><div class="APP-skeleton-line APP-skeleton-line--short"></div><div class="APP-skeleton-line APP-skeleton-line--medium"></div><div class="APP-skeleton-line APP-skeleton-line--long"></div></div></div>`
);

const EmptyState = ({ onCreate }) => (
  __html`<div class="APP-empty-state"><i class="bi-person-badge APP-empty-icon"></i><h5 class="APP-empty-title">Aún no hay profesores</h5><p class="APP-empty-description">Crea tu primer profesor para comenzar a gestionar las asesorías.</p>${onCreate && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear profesor`)})
    )}</div>`
);

const AdminProfesoresPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasViewProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PROFESORES), [user]);
  const hasCreateProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_PROFESORES), [user]);
  const hasEditProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_PROFESORES), [user]);
  const hasDeleteProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_PROFESORES), [user]);

  // Si no tiene permiso para ver profesores, redirigir
  useEffect(() => {
    if (user && !hasViewProfesores) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de profesores.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewProfesores, navigate, notify]);

  const [profesores, setProfesores] = useState([]);
  const [search, setSearch] = useState('');
  const [filterEspecialidad, setFilterEspecialidad] = useState('');
  const [loadingProfesores, setLoadingProfesores] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createProfesorData, setCreateProfesorData] = useState({
    Nombre: '',
    apellido: '',
    Especialidad: '',
    Descripcion: '',
    Foto: '',
  });
  const [creatingProfesor, setCreatingProfesor] = useState(false);

  const fetchProfesores = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingProfesores(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filterEspecialidad) params.append('especialidad', filterEspecialidad);

      const response = await fetch(buildApiUrl(`/api/profesores?${params.toString()}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Error al cargar profesores (${response.status})`);
      }
      const data = await response.json();
      setProfesores(data.profesores || []);
    } catch (error) {
      logError('[AdminProfesoresPage] Error fetching profesores:', error);
      notify({
        title: 'No pudimos cargar los profesores',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingProfesores(false);
    }
  };

  useEffect(() => {
    fetchProfesores();
  }, [token, search, filterEspecialidad]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchProfesores(true);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'Se actualizaron los profesores exitosamente.',
      variant: 'success',
    });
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

      setShowCreateModal(false);
      setCreateProfesorData({
        Nombre: '',
        apellido: '',
        Especialidad: '',
        Descripcion: '',
        Foto: '',
      });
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

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "profesores", onNavigate: (item) => navigate(item.path)})}<main class="admin-main"><div class="APP-container"><div class="APP-header"><div><h1 class="APP-title"><i class="bi-person-badge"></i>Profesores</h1><p class="APP-subtitle">Gestiona los profesores disponibles para asesorías</p></div><div class="APP-header-actions">${__h(Button, {variant: "outline-secondary", onClick: handleRefresh, disabled: isRefreshing, children: __lazy(() => __html`<i${__attr("class", `bi-arrow-repeat ${isRefreshing ? 'spinning' : ''}`)}></i>`)})}${hasCreateProfesores && (
                  __h(Button, {variant: "primary", onClick: () => setShowCreateModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Profesor`)})
                )}</div></div><div class="APP-filters">${__h(Form.Control, {type: "text", placeholder: "Buscar profesores...", value: search, onChange: (e) => setSearch(e.target.value), className: "APP-search-input"})}${__h(Form.Select, {value: filterEspecialidad, onChange: (e) => setFilterEspecialidad(e.target.value), className: "APP-filter-select", children: __lazy(() => __html`<option value="">Todas las especialidades</option>${especialidades.map((esp) => (
                  __html`<option${__attr("data-key", esp)}${__attr("value", esp)}>${esp}</option>`
                ))}`)})}</div><div class="APP-content">${loadingProfesores ? (
                __html`<div class="APP-skeletons">${[...Array(6)].map((_, i) => (
                    __h(ProfesorSkeleton, {}, i)
                  ))}</div>`
              ) : profesores.length === 0 ? (
                __h(EmptyState, {onCreate: hasCreateProfesores ? () => setShowCreateModal(true) : null})
              ) : (
                __html`<div class="APP-profesores-grid">${profesores.map((profesor) => (
                    __html`<div${__attr("data-key", profesor.id)} class="APP-profesor-card"${__on("click", () => navigate(`/admin/profesores/${profesor.id}`))}><div class="APP-profesor-image-wrapper">${profesor.Foto ? (
                          __html`<img${__attr("src", resolveImageUrl(profesor.Foto))}${__attr("alt", `${profesor.Nombre} ${profesor.apellido}`)} class="APP-profesor-image">`
                        ) : (
                          __html`<div class="APP-profesor-image-placeholder"><i class="bi-person-badge"></i></div>`
                        )}</div><div class="APP-profesor-body"><div class="APP-profesor-header"><h3 class="APP-profesor-name">${profesor.Nombre} ${profesor.apellido}</h3>${profesor.Especialidad && (
                            __h(Badge, {bg: "primary", className: "APP-profesor-specialty", children: __lazy(() => __html`${profesor.Especialidad}`)})
                          )}</div>${profesor.Descripcion && (
                          __html`<p class="APP-profesor-description">${profesor.Descripcion.substring(0, 150)}${profesor.Descripcion.length > 150 ? '...' : ''}</p>`
                        )}<div class="APP-profesor-actions">${hasEditProfesores && (
                            __h(Button, {variant: "outline-primary", size: "sm", onClick: (e) => {
                                e.stopPropagation();
                                navigate(`/admin/profesores/${profesor.id}`);
                              }, children: __lazy(() => __html`<i class="bi-pencil me-1"></i>Editar`)})
                          )}${hasDeleteProfesores && (
                            __h(Button, {variant: "outline-danger", size: "sm", onClick: (e) => {
                                e.stopPropagation();
                                handleDeleteProfesor(profesor.id, `${profesor.Nombre} ${profesor.apellido}`);
                              }, children: __lazy(() => __html`<i class="bi-trash me-1"></i>Eliminar`)})
                          )}</div></div></div>`
                  ))}</div>`
              )}</div></div></main></div>${__h(Modal, {show: showCreateModal, onHide: () => setShowCreateModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Crear Nuevo Profesor`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre *`)})}${__h(Form.Control, {type: "text", value: createProfesorData.Nombre, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Nombre: e.target.value }), placeholder: "Nombre del profesor", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Apellido *`)})}${__h(Form.Control, {type: "text", value: createProfesorData.apellido, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, apellido: e.target.value }), placeholder: "Apellido del profesor", required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Especialidad`)})}${__h(Form.Control, {type: "text", value: createProfesorData.Especialidad, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Especialidad: e.target.value }), placeholder: "Ej: Odontología, Ortodoncia, etc."})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 4, value: createProfesorData.Descripcion, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Descripcion: e.target.value }), placeholder: "Descripción del profesor..."})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`URL de Foto`)})}${__h(Form.Control, {type: "url", value: createProfesorData.Foto, onChange: (e) =>
                  setCreateProfesorData({ ...createProfesorData, Foto: e.target.value }), placeholder: "https://ejemplo.com/foto.jpg"})}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowCreateModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleCreateProfesor, disabled: creatingProfesor || !createProfesorData.Nombre || !createProfesorData.apellido, children: __lazy(() => __html`${creatingProfesor ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Creando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Crear Profesor`
            )}`)})}`)})}`)})}</div>`
  );
};

const AdminProfesoresPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminProfesoresPageInner, {})}`)})
);

export default AdminProfesoresPage;

