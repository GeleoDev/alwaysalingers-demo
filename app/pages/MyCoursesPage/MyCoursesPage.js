import { html as __html, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';

import { log, logError } from '../../utils/logger.js';

const resolveImageUrl = (imagePath) => {
  if (!imagePath) return null;
  const clean = String(imagePath).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(clean)) return clean;
  const base = getApiBaseUrl();
  if (clean.startsWith('/')) return `${base}${clean}`;
  if (clean.startsWith('uploads/')) return `${base}/${clean}`;
  return `${base}/uploads/${clean}`;
};

const MyCoursesPage = () => {
  const { user, token, isAuthenticated } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();
  const { userId } = useParams(); // Para detectar si intenta acceder a biblioteca de otro usuario
  
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Validación 1: Usuario no logueado
    if (!isAuthenticated || !user || !token) {
      log('⚠️ Usuario no autenticado, redirigiendo a login...');
      navigate('/login', { 
        state: { 
          from: '/my-courses',
          message: 'Debes iniciar sesión para ver tus cursos'
        } 
      });
      return;
    }

    // Validación 2: Intentar acceder a biblioteca de otro usuario
    if (userId && parseInt(userId) !== user.id) {
      log('⚠️ Intento de acceder a biblioteca de otro usuario, redirigiendo a login...');
      notify({
        message: 'No tienes permiso para acceder a la biblioteca de otro usuario',
        type: 'warning',
      });
      navigate('/login', { 
        state: { 
          from: '/my-courses',
          message: 'Debes iniciar sesión con tu cuenta para ver tus cursos'
        } 
      });
      return;
    }

    // Cargar cursos del usuario
    fetchUserCourses();
    
    // Recargar cuando la página vuelve a tener foco (para actualizar progreso)
    const handleFocus = () => {
      log('🔄 Página recuperó foco, recargando cursos para actualizar progreso...');
      fetchUserCourses();
    };
    
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAuthenticated, user, token, userId, navigate]);

  const fetchUserCourses = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('/api/user/courses/progress'), {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        // Token inválido o expirado
        navigate('/login', { 
          state: { 
            from: '/my-courses',
            message: 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente'
          } 
        });
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al cargar cursos (${response.status})`);
      }

      const data = await response.json();
      setCourses(data.courses || []);
    } catch (err) {
      logError('[MyCoursesPage] Error cargando cursos:', err);
      setError(err.message || 'Error al cargar tus cursos');
      notify({
        message: err.message || 'Error al cargar tus cursos',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCourseClick = async (courseId) => {
    if (!token) {
      navigate('/login', { 
        state: { 
          from: `/courses/${courseId}`,
          message: 'Debes iniciar sesión para acceder al curso'
        } 
      });
      return;
    }

    // Validación 4: Verificar que el usuario tiene acceso al curso
    try {
      const response = await fetch(buildApiUrl(`/api/user/check-course/${courseId}`), {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.hasCourse) {
          // Usuario tiene acceso, navegar a la página de contenido del curso
          navigate(`/my-courses/${courseId}/content`);
        } else {
          // Usuario no tiene acceso, redirigir a tienda
          notify({
            message: 'No tienes acceso a este curso. Visita la tienda para adquirirlo.',
            type: 'warning',
          });
          navigate('/courses');
        }
      } else if (response.status === 404 || response.status === 401) {
        // Curso no encontrado o usuario no tiene acceso
        notify({
          message: 'No tienes acceso a este curso. Visita la tienda para adquirirlo.',
          type: 'warning',
        });
        navigate('/courses');
      } else {
        throw new Error('Error verificando acceso al curso');
      }
    } catch (err) {
      logError('[MyCoursesPage] Error verificando acceso:', err);
      // En caso de error, intentar navegar de todas formas (el backend validará)
      navigate(`/my-courses/${courseId}/content`);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-AR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const getProgressColor = (progress) => {
    if (progress >= 100) return '#28a745'; // Verde
    if (progress >= 50) return '#ffc107'; // Amarillo
    return '#17a2b8'; // Azul
  };

  // Validación 1: Usuario no logueado (ya manejado en useEffect, pero mostrar loading mientras redirige)
  if (!isAuthenticated || !user || !token) {
    return (
      __html`<div class="my-courses-page"><div class="my-courses-container"><div class="my-courses-loading"><p>Redirigiendo...</p></div></div></div>`
    );
  }

  if (loading) {
    return (
      __html`<div class="my-courses-page"><div class="my-courses-container"><div class="my-courses-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div><p>Cargando tus cursos...</p></div></div></div>`
    );
  }

  if (error) {
    return (
      __html`<div class="my-courses-page"><div class="my-courses-container"><div class="my-courses-error"><i class="fas fa-exclamation-triangle"></i><h2>Error al cargar cursos</h2><p>${error}</p><button class="btn btn-primary"${__on("click", fetchUserCourses)}>Reintentar</button></div></div></div>`
    );
  }

  // Validación 2: Usuario sin cursos
  if (courses.length === 0) {
    return (
      __html`<div class="my-courses-page"><section class="my-courses-hero"><div class="my-courses-hero-content"><div class="my-courses-hero-text"><div class="my-courses-hero-badge"><span>TU BIBLIOTECA PERSONAL</span></div><h1 class="my-courses-hero-title">Mis <span class="my-courses-hero-title-accent">Cursos</span></h1><p class="my-courses-hero-description">Continúa tu aprendizaje y completa tus cursos. Accede a todo el contenido que has adquirido y <strong>sigue avanzando en tu formación profesional</strong>.</p></div><div class="my-courses-hero-illustration"><div class="my-courses-hero-icon"><i class="fas fa-graduation-cap"></i></div></div></div></section><section class="my-courses-grid-section"><div class="my-courses-container"><div class="my-courses-empty"><div class="my-courses-empty-icon"><i class="fas fa-book-open"></i></div><h2>Aún no tienes cursos</h2><p>Explora nuestro catálogo y encuentra el curso perfecto para ti.</p><button class="my-courses-empty-button"${__on("click", () => navigate('/courses'))}><i class="fas fa-shopping-bag"></i>Ver Catálogo de Cursos</button></div></div></section></div>`
    );
  }

  return (
    __html`<div class="my-courses-page"><section class="my-courses-hero"><div class="my-courses-hero-content"><div class="my-courses-hero-text"><div class="my-courses-hero-badge"><span>TU BIBLIOTECA PERSONAL</span></div><h1 class="my-courses-hero-title">Mis <span class="my-courses-hero-title-accent">Cursos</span></h1><p class="my-courses-hero-description">Continúa tu aprendizaje y completa tus cursos. Accede a todo el contenido que has adquirido y <strong>sigue avanzando en tu formación profesional</strong>.</p><div class="my-courses-hero-stats"><div class="my-courses-stat-item"><i class="fas fa-book-open"></i><div><span class="my-courses-stat-value">${courses.length}</span><span class="my-courses-stat-label">Cursos</span></div></div><div class="my-courses-stat-item"><i class="fas fa-check-circle"></i><div><span class="my-courses-stat-value">${courses.filter((c) => c.progress?.certificateEligible === true).length}</span><span class="my-courses-stat-label">Completados</span></div></div><div class="my-courses-stat-item"><i class="fas fa-chart-line"></i><div><span class="my-courses-stat-value">${Math.round(courses.reduce((acc, c) => acc + (c.progress?.progressPercent || 0), 0) / courses.length || 0)}%</span><span class="my-courses-stat-label">Progreso Promedio</span></div></div></div></div><div class="my-courses-hero-illustration"><div class="my-courses-hero-icon"><i class="fas fa-graduation-cap"></i></div></div></div></section><section class="my-courses-grid-section"><div class="my-courses-container"><div class="my-courses-grid">${courses.map((course) => {
            // Obtener progreso de la misma forma que MyCourseContentPage
            const progressPercent = course.progress?.progressPercent || 0;
            const totalClasses = course.progress?.totalClasses || course.modulos?.reduce((sum, m) => sum + (m.clases?.length || 0), 0) || 0;
            const completedClassesCount = course.progress?.completedClassesCount || 
                                         (Array.isArray(course.progress?.completedClasses) ? course.progress.completedClasses.length : 0) || 0;
            const certificateEligible = course.progress?.certificateEligible === true;
            const allClassesDone = progressPercent >= 100;
            const imageUrl = resolveImageUrl(course.imagen || course.image);

            return (
              __html`<div${__attr("data-key", course.id)} class="my-courses-card"${__on("click", () => handleCourseClick(course.id))}><div class="my-courses-card-image">${imageUrl ? (
                    __html`<img${__attr("src", imageUrl)}${__attr("alt", course.titulo || course.nombre)}>`
                  ) : (
                    __html`<div class="my-courses-card-placeholder"><i class="fas fa-graduation-cap"></i></div>`
                  )}${certificateEligible && (
                    __html`<div class="my-courses-card-badge"><i class="fas fa-check-circle"></i>Completado</div>`
                  )}</div><div class="my-courses-card-content"><h3 class="my-courses-card-title">${course.titulo || course.nombre || 'Curso sin título'}</h3>${course.descripcionBreve && (
                    __html`<p class="my-courses-card-description">${course.descripcionBreve}</p>`
                  )}<div class="my-courses-card-progress"><div class="my-courses-progress-header"><span class="my-courses-progress-label">Progreso</span><span class="my-courses-progress-percentage">${Math.round(progressPercent)}%</span></div><div class="my-courses-progress-bar"><div class="my-courses-progress-fill"${__attr("style", {
                          width: `${Math.min(100, Math.max(0, progressPercent))}%`,
                          backgroundColor: getProgressColor(progressPercent)
                        })}></div></div>${totalClasses > 0 && (
                      __html`<div class="my-courses-progress-stats"><span><i class="fas fa-check-circle"></i>${completedClassesCount} de ${totalClasses} clases completadas</span></div>`
                    )}</div>${course.acquiredAt && (
                    __html`<div class="my-courses-card-meta"><i class="fas fa-calendar-alt"></i><span>Adquirido el ${formatDate(course.acquiredAt)}</span></div>`
                  )}<div class="my-courses-card-actions"><button type="button" class="my-courses-card-button">${allClassesDone ? (
                        __html`<i class="fas fa-redo"></i>Repasar Curso`
                      ) : (
                        __html`<i class="fas fa-play"></i>Continuar Curso`
                      )}</button>${certificateEligible && (
                      __html`<button type="button" class="my-courses-card-cert-button"${__on("click", (e) => {
                          e.stopPropagation();
                          navigate(`/my-courses/${course.id}/certificate`);
                        })}><i class="fas fa-award" aria-hidden></i>Ver certificado</button>`
                    )}</div></div></div>`
            );
          })}</div></div></section></div>`
  );
};

export default MyCoursesPage;

