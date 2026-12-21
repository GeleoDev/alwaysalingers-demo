import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { classNames as classNames } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Stack,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { useAuth } from '../../context/AuthContext.js';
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

const CourseSkeleton = () => (
  __html`<div class="AC-skeleton"><div class="AC-skeleton-image"></div><div class="AC-skeleton-body"><div class="AC-skeleton-line AC-skeleton-line--short"></div><div class="AC-skeleton-line AC-skeleton-line--medium"></div><div class="AC-skeleton-line AC-skeleton-line--long"></div><div class="AC-skeleton-line AC-skeleton-line--medium"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="AC-stat-card"><div${__attr("class", classNames('AC-stat-icon', `AC-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="AC-stat-content"><div class="AC-stat-value">${value}</div><div class="AC-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate, showArchived }) => (
  __html`<div class="AC-empty-state"><i class="bi-journal-text AC-empty-icon"></i><h5 class="AC-empty-title">${showArchived ? 'Aún no hay cursos archivados' : 'Aún no hay cursos'}</h5><p class="AC-empty-description">${showArchived
        ? 'No hay cursos archivados en este momento.'
        : 'Crea tu primer curso o importa contenidos existentes para comenzar a vender de inmediato.'}</p>${!showArchived && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear curso`)})
    )}</div>`
);

const AdminCoursesInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos específicos de cursos
  const hasViewPanel = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PANEL_CURSOS), [user]);
  const hasViewCourses = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_CURSOS), [user]);
  const hasEditContent = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_CONTENIDO_CURSOS), [user]);
  const hasActivateCourses = useMemo(() => hasPermission(user, PERMISSION_IDS.ACTIVAR_CURSOS), [user]);
  const hasArchiveCourse = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_CURSO), [user]);

  // Si no tiene permiso para ver el panel, redirigir
  useEffect(() => {
    if (user && !hasViewPanel && !hasViewCourses) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de cursos.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewPanel, hasViewCourses, navigate, notify]);

  const [stats, setStats] = useState({ activeCourses: 0, inactiveCourses: 0, archivedCourses: 0 });
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createCourseName, setCreateCourseName] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [createCategoryName, setCreateCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/courses/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (response.status === 429) {
        // Rate limit - esperar un poco y reintentar
        await new Promise(resolve => setTimeout(resolve, 2000));
        const retryResponse = await fetch(buildApiUrl('/api/courses/stats'), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!retryResponse.ok) {
          throw new Error(`Error al cargar estadísticas (${retryResponse.status})`);
        }
        const data = await retryResponse.json();
        setStats({
          activeCourses: data.activeCourses ?? 0,
          inactiveCourses: data.inactiveCourses ?? 0,
          archivedCourses: data.archivedCourses ?? 0,
        });
        return;
      }
      
      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats({
        activeCourses: data.activeCourses ?? 0,
        inactiveCourses: data.inactiveCourses ?? 0,
        archivedCourses: data.archivedCourses ?? 0,
      });
    } catch (err) {
      logError('[AdminCourses] Error fetching stats:', err);
      if (err.message && !err.message.includes('429')) {
        notify({
          title: 'No pudimos obtener las estadísticas',
          message: err.message,
          variant: 'error',
        });
      }
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchCategories = async () => {
    if (!token) return;
    setLoadingCategories(true);
    try {
      const response = await fetch(buildApiUrl('/api/courses/categories'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Error al cargar categorías (${response.status})`);
      }
      const data = await response.json();
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch (err) {
      logError('[AdminCourses] Error fetching categories:', err);
    } finally {
      setLoadingCategories(false);
    }
  };

  const fetchCourses = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingCourses(true);
    try {
      const url = buildApiUrl(`/api/courses?archived=${showArchived}`);
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (response.status === 429) {
        // Rate limit - esperar un poco y reintentar
        await new Promise(resolve => setTimeout(resolve, 2000));
        const retryResponse = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!retryResponse.ok) {
          throw new Error(`Error al cargar los cursos (${retryResponse.status})`);
        }
        const data = await retryResponse.json();
        const coursesList = Array.isArray(data.courses) ? data.courses : [];
        const normalizedCourses = coursesList.map((course) => ({
          ...course,
          estado: course.estado || 'inactivo',
          archivado: course.archivado || false,
          titulo: course.titulo || course.title || 'Curso sin título',
        }));
        setCourses(normalizedCourses);
        return;
      }
      
      if (!response.ok) {
        throw new Error(`Error al cargar los cursos (${response.status})`);
      }
      const data = await response.json();
      const coursesList = Array.isArray(data.courses) ? data.courses : [];
      // Asegurar que todos los cursos tengan un estado válido
      const normalizedCourses = coursesList.map((course) => ({
        ...course,
        estado: course.estado || 'inactivo',
        archivado: course.archivado || false,
        titulo: course.titulo || course.title || 'Curso sin título',
      }));
      setCourses(normalizedCourses);
    } catch (err) {
      logError('[AdminCourses] Error fetching courses:', err);
      if (err.message && !err.message.includes('429')) {
        notify({
          title: 'No pudimos cargar los cursos',
          message: err.message,
          variant: 'error',
        });
      }
    } finally {
      setLoadingCourses(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    
    const loadData = async () => {
      if (isMounted) {
        await Promise.all([fetchStats(), fetchCourses(), fetchCategories()]);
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
    await Promise.all([fetchStats(true), fetchCourses(true)]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'La lista de cursos y estadísticas se sincronizaron correctamente.',
      variant: 'success',
    });
  };

  const filteredCourses = useMemo(() => {
    if (!search.trim()) return courses;
    const term = search.trim().toLowerCase();
    return courses.filter((course) => {
      const title = course.titulo || course.title || '';
      const description = course.descripcionBreve || course.descripcion || '';
      return (
        title.toLowerCase().includes(term) ||
        description.toLowerCase().includes(term) ||
        String(course.id).includes(term)
      );
    });
  }, [courses, search]);

  const handleCreateCourse = () => {
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    setCreateCourseName('');
    setSelectedCategoryId('');
  };

  const handleSubmitCreateCourse = async (event) => {
    event.preventDefault();
    if (!createCourseName.trim()) {
      notify({
        title: 'Nombre requerido',
        message: 'Por favor ingresa un nombre para el curso.',
        variant: 'warning',
      });
      return;
    }

    setCreatingCourse(true);
    try {
      const response = await fetch(buildApiUrl('/api/courses'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          titulo: createCourseName.trim(),
          categoriaId: selectedCategoryId || null
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al crear curso (${response.status})`);
      }

      const data = await response.json();
      notify({
        title: 'Curso creado',
        message: 'El curso se creó exitosamente. Redirigiendo al detalle...',
        variant: 'success',
      });

      handleCloseCreateModal();
      await Promise.all([fetchStats(true), fetchCourses(true)]);
      
      if (data.courseId) {
        setTimeout(() => {
          navigate(`/admin/courses/${data.courseId}`);
        }, 1000);
      }
    } catch (err) {
      notify({
        title: 'Error al crear curso',
        message: err.message,
        variant: 'error',
      });
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleViewArchived = () => {
    setShowArchived(!showArchived);
  };

  const handleCreateCategory = () => {
    setShowCreateCategoryModal(true);
  };

  const handleCloseCreateCategoryModal = () => {
    setShowCreateCategoryModal(false);
    setCreateCategoryName('');
  };

  const handleSubmitCreateCategory = async (event) => {
    event.preventDefault();
    if (!createCategoryName.trim()) {
      notify({
        title: 'Nombre requerido',
        message: 'Por favor ingresa un nombre para la categoría.',
        variant: 'warning',
      });
      return;
    }

    setCreatingCategory(true);
    try {
      const response = await fetch(buildApiUrl('/api/courses/categories'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          nombre: createCategoryName.trim()
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al crear categoría (${response.status})`);
      }

      notify({
        title: 'Categoría creada',
        message: 'La categoría se creó exitosamente.',
        variant: 'success',
      });

      handleCloseCreateCategoryModal();
      await fetchCategories();
    } catch (err) {
      notify({
        title: 'Error al crear categoría',
        message: err.message,
        variant: 'error',
      });
    } finally {
      setCreatingCategory(false);
    }
  };

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "courses", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AC-container"><div class="AC-header"><div class="AC-header-content"><h1 class="AC-title"><i class="bi-mortarboard-fill text-primary"></i>Gestión de Cursos</h1><p class="AC-subtitle">Administra tus cursos, controla sus estados y accede rápidamente a sus contenidos.</p></div><div class="AC-actions">${hasArchiveCourse && (
              __h(Button, {variant: showArchived ? 'secondary' : 'outline-secondary', onClick: handleViewArchived, children: __lazy(() => __html`<i class="bi-archive me-2"></i>${showArchived ? 'Ver activos' : 'Ver archivados'}`)})
              )}${hasEditContent && (
              __h(Button, {variant: "primary", onClick: handleCreateCourse, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear curso`)})
              )}</div></div><section class="AC-stats-section"><div class="AC-stats-grid">${__h(StatsCard, {icon: "bi-check-circle-fill", label: "Cursos activos", value: loadingStats ? '--' : stats.activeCourses, variant: "success"})}${__h(StatsCard, {icon: "bi-pause-circle-fill", label: "Cursos inactivos", value: loadingStats ? '--' : stats.inactiveCourses, variant: "warning"})}${__h(StatsCard, {icon: "bi-archive-fill", label: "Cursos archivados", value: loadingStats ? '--' : stats.archivedCourses, variant: "muted"})}</div></section><section class="AC-categories-section"><div class="AC-categories-header"${__on("click", () => setExpandedCategories(!expandedCategories))}><div><h2 class="AC-categories-title"><i${__attr("class", `bi-chevron-${expandedCategories ? 'down' : 'right'} AC-categories-chevron me-2`)}></i><i class="bi-folder-fill me-2"></i>Categorías de Cursos</h2>${expandedCategories && (
                  __html`<p class="AC-categories-subtitle">Gestiona las categorías para organizar tus cursos.</p>`
                )}</div>${expandedCategories && hasEditContent && (
                __h(Button, {variant: "primary", onClick: (e) => {
                    e.stopPropagation();
                    handleCreateCategory();
                  }, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Categoría`)})
              )}</div>${expandedCategories && (
              __html`<div class="AC-categories-content">${loadingCategories ? (
                  __html`<div class="AC-loading"><div class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></div><span>Cargando categorías...</span></div>`
                ) : categories.length === 0 ? (
                  __html`<div class="AC-empty-state"><i class="bi-folder-x AC-empty-icon"></i><h5 class="AC-empty-title">Aún no hay categorías</h5><p class="AC-empty-description">Crea tu primera categoría para organizar tus cursos.</p>${hasEditContent && (
                      __h(Button, {variant: "primary", onClick: handleCreateCategory, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear categoría`)})
                    )}</div>`
                ) : (
                  __html`<div class="AC-categories-grid">${categories.map((category) => (
                      __html`<div${__attr("data-key", category.id)} class="AC-category-card"><div class="AC-category-icon"><i class="bi-folder-fill"></i></div><div class="AC-category-content"><h3 class="AC-category-name">${category.nombre}</h3></div></div>`
                    ))}</div>`
                )}</div>`
            )}</section><section class="AC-search-section"><div class="AC-search-card"><div class="AC-search-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por nombre, descripción o ID...", value: search, onChange: (event) => setSearch(event.target.value), className: "AC-search-input"})}<div class="AC-search-actions">${__h(Button, {variant: "outline-primary", onClick: () => setSearch(''), disabled: !search, size: "sm", children: __lazy(() => __html`Limpiar`)})}${__h(Button, {variant: "primary", onClick: handleRefresh, disabled: isRefreshing, size: "sm", children: __lazy(() => __html`${isRefreshing ? (
                      __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Actualizando`
                    ) : (
                      __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                    )}`)})}</div></div></div></section><section class="AC-courses-section">${loadingCourses ? (
              __html`<div class="AC-courses-grid">${Array.from({ length: 6 }).map((_, index) => (
                  __h(CourseSkeleton, {}, index)
                ))}</div>`
            ) : filteredCourses.length === 0 ? (
              __h(EmptyState, {onCreate: handleCreateCourse, showArchived: showArchived})
            ) : (
              __html`<div class="AC-courses-grid">${filteredCourses.map((course) => {
                    const imageUrl = resolveImageUrl(course.imagen);
                    const status =
                      course.estado === 'activo'
                        ? { label: 'Activo', variant: 'success' }
                        : course.estado === 'pendiente'
                        ? { label: 'Pendiente', variant: 'warning' }
                        : { label: 'Inactivo', variant: 'secondary' };

                    return (
                      __html`<div${__attr("data-key", course.id)} class="AC-course-card">${imageUrl ? (
                          __html`<img${__attr("src", imageUrl)}${__attr("alt", course.titulo || 'Curso')} class="AC-course-image">`
                        ) : (
                          __html`<div class="AC-course-image-placeholder"><i class="bi-journal-album"></i></div>`
                        )}<div class="AC-course-body"><div class="AC-course-badges">${__h(Badge, {bg: status.variant, children: __lazy(() => __html`${status.label}`)})}${course.archivado && __h(Badge, {bg: "dark", children: __lazy(() => __html`Archivado`)})}${course.discountPercent > 0 && (
                              __h(Badge, {bg: "info", children: __lazy(() => __html`- ${course.discountPercent}%`)})
                            )}</div><h3 class="AC-course-title">${course.titulo || 'Curso sin título'}</h3><p class="AC-course-description">${course.descripcionBreve || 'Sin descripción disponible.'}</p><div class="AC-course-stats"><span class="AC-course-stat-item"><i class="bi-diagram-3"></i>${course.moduleCount ?? 0} módulos</span><span class="AC-course-stat-item"><i class="bi-play-circle"></i>${course.classCount ?? 0} clases</span><span class="AC-course-stat-item"><i class="bi-clock-history"></i>${course.totalMinutes ?? 0} min</span></div>${__h(Button, {variant: "primary", className: "AC-course-action", onClick: () => navigate(`/admin/courses/${course.id}`), children: __lazy(() => __html`<i class="bi-box-arrow-in-right me-2"></i>Ver detalle`)})}</div></div>`
                    );
                  })}</div>`
            )}</section></div></main></div>${__h(Modal, {show: showCreateModal, onHide: handleCloseCreateModal, centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Nuevo Curso`)})}`)})}${__h(Form, {onSubmit: handleSubmitCreateCourse, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre del Curso *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el nombre del curso", value: createCourseName, onChange: (event) => setCreateCourseName(event.target.value), required: true, autoFocus: true, maxLength: 100, disabled: creatingCourse})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`El curso se creará en estado inactivo. Podrás configurarlo después.`)})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`<div class="d-flex justify-content-between align-items-center mb-2">${__h(Form.Label, {children: __lazy(() => __html`Categoría (opcional)`)})}${hasEditContent && (
                  __h(Button, {variant: "link", size: "sm", className: "p-0 text-primary", onClick: (e) => {
                      e.preventDefault();
                      handleCreateCategory();
                    }, disabled: creatingCourse, children: __lazy(() => __html`<i class="bi-plus-circle me-1"></i>Crear categoría`)})
                )}</div>${__h(Form.Select, {value: selectedCategoryId, onChange: (e) => setSelectedCategoryId(e.target.value), disabled: creatingCourse || loadingCategories, children: __lazy(() => __html`<option value="">Sin categoría</option>${categories.map((category) => (
                  __html`<option${__attr("data-key", category.id)}${__attr("value", category.id)}>${category.nombre}</option>`
                ))}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: handleCloseCreateModal, disabled: creatingCourse, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingCourse || !createCourseName.trim(), children: __lazy(() => __html`${creatingCourse ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear Curso`
              )}`)})}`)})}`)})}`)})}${__h(Modal, {show: showCreateCategoryModal, onHide: handleCloseCreateCategoryModal, centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-folder-plus me-2"></i>Crear Nueva Categoría`)})}`)})}${__h(Form, {onSubmit: handleSubmitCreateCategory, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre de la Categoría *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el nombre de la categoría", value: createCategoryName, onChange: (event) => setCreateCategoryName(event.target.value), required: true, autoFocus: true, maxLength: 100, disabled: creatingCategory})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`El nombre debe ser único y descriptivo.`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: handleCloseCreateCategoryModal, disabled: creatingCategory, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingCategory || !createCategoryName.trim(), children: __lazy(() => __html`${creatingCategory ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear categoría`
              )}`)})}`)})}`)})}`)})}</div>`
  );
};

const AdminCoursesPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminCoursesInner, {})}`)})
);

export default AdminCoursesPage;

