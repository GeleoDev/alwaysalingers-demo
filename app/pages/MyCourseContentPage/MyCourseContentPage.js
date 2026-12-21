import { html as __html, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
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

/** El backend puede enviar puntaje como string (p. ej. DECIMAL de MySQL). */
const formatExamPuntajePercent = (puntaje) => {
  const n = Number(puntaje);
  return Number.isFinite(n) ? n.toFixed(0) : '0';
};

const MyCourseContentPage = () => {
  const { courseId } = useParams();
  const { user, isAuthenticated, token } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedModules, setExpandedModules] = useState({});
  const [exams, setExams] = useState([]);
  const [loadingExams, setLoadingExams] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      notify({
        message: 'Debes iniciar sesión para ver el contenido del curso.',
        type: 'info',
      });
      navigate('/login', { state: { from: `/my-courses/${courseId}/content` } });
      return;
    }

    fetchCourseContent();
  }, [courseId, isAuthenticated, token, navigate, notify]);

  const fetchCourseContent = async () => {
    setLoading(true);
    setError(null);

    try {
      // Verificar que el usuario tiene acceso al curso
      const checkResponse = await fetch(buildApiUrl(`/api/user/check-course/${courseId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!checkResponse.ok) {
        const errorData = await checkResponse.json().catch(() => ({ message: 'Error desconocido' }));
        throw new Error(errorData.message || 'No tienes acceso a este curso');
      }

      const checkData = await checkResponse.json();
      if (!checkData.hasCourse) {
        notify({
          message: 'No tienes acceso a este curso. Puedes adquirirlo en la tienda.',
          type: 'warning',
        });
        navigate('/courses');
        return;
      }

      // Obtener el curso completo con módulos y clases
      const courseResponse = await fetch(buildApiUrl(`/api/courses/${courseId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!courseResponse.ok) {
        const errorData = await courseResponse.json().catch(() => ({ message: 'Error desconocido' }));
        throw new Error(errorData.message || `Error al cargar el curso (${courseResponse.status})`);
      }

      const courseData = await courseResponse.json();
      setCourse(courseData.course || courseData);

      // Obtener el progreso del usuario
      const progressResponse = await fetch(buildApiUrl(`/api/user/courses/progress/${courseId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (progressResponse.ok) {
        const progressData = await progressResponse.json();
        setProgress(progressData);
        
        // Si el curso está al 100%, obtener los exámenes disponibles
        const progressPercent = progressData.progressPercent || 0;
        const isCompleted = progressData.completed || progressPercent >= 100;
        
        if (isCompleted) {
          fetchCourseExams();
        }
      }
    } catch (err) {
      logError('[MyCourseContentPage] Error fetching course content:', err);
      setError(err.message || 'Error al cargar el contenido del curso.');
      notify({
        message: err.message || 'Error al cargar el contenido del curso.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleModule = (moduleId) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleClassClick = (clase) => {
    navigate(`/my-courses/${courseId}/class/${clase.id}`);
  };

  const fetchCourseExams = async () => {
    setLoadingExams(true);
    try {
      const examsResponse = await fetch(buildApiUrl(`/api/exams/courses/${courseId}/exams/user`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (examsResponse.ok) {
        const examsData = await examsResponse.json();
        setExams(examsData.exams || []);
      }
    } catch (err) {
      logError('[MyCourseContentPage] Error fetching exams:', err);
    } finally {
      setLoadingExams(false);
    }
  };

  const handleTakeExam = (examId) => {
    navigate(`/my-courses/${courseId}/exam/${examId}`);
  };

  const calculateTotalMinutes = () => {
    if (!course?.modulos) return 0;
    return course.modulos.reduce((total, modulo) => {
      const moduleMinutes = modulo.clases?.reduce((sum, clase) => sum + (clase.minutes || 0), 0) || 0;
      return total + moduleMinutes;
    }, 0);
  };

  const calculateTotalClasses = () => {
    if (!course?.modulos) return 0;
    return course.modulos.reduce((total, modulo) => total + (modulo.clases?.length || 0), 0);
  };

  const isClassCompleted = (classId) => {
    return progress?.completedClasses?.includes(classId) || false;
  };

  if (loading) {
    return (
      __html`<div class="my-course-content-page loading-state"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando contenido del curso...</span></div><p>Cargando contenido del curso...</p></div>`
    );
  }

  if (error) {
    return (
      __html`<div class="my-course-content-page error-state"><div class="alert alert-danger" role="alert"><i class="fas fa-exclamation-circle me-2"></i>${error}</div><button class="btn btn-primary mt-3"${__on("click", () => navigate('/my-courses'))}><i class="fas fa-arrow-left me-2"></i>Volver a Mis Cursos</button></div>`
    );
  }

  if (!course) {
    return (
      __html`<div class="my-course-content-page error-state"><div class="alert alert-warning" role="alert"><i class="fas fa-exclamation-triangle me-2"></i>Curso no encontrado</div><button class="btn btn-primary mt-3"${__on("click", () => navigate('/my-courses'))}><i class="fas fa-arrow-left me-2"></i>Volver a Mis Cursos</button></div>`
    );
  }

  const imageUrl = resolveImageUrl(course.imagen);
  const totalMinutes = calculateTotalMinutes();
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
  const totalClasses = calculateTotalClasses();
  const progressPercent = progress?.progressPercent || 0;
  const completedClassesCount = progress?.completedClassesCount || progress?.completedClasses?.length || 0;
  const isCourseCompleted = progress?.completed || progressPercent >= 100;

  return (
    __html`<div class="my-course-content-page"><section class="course-content-hero"><div class="course-content-hero-background"><div class="course-content-hero-overlay"></div></div><div class="course-content-hero-content"><button class="course-content-back-button"${__on("click", () => navigate('/my-courses'))}><i class="fas fa-arrow-left"></i><span>Volver a Mis Cursos</span></button><div class="course-content-hero-main"><div class="course-content-hero-image-wrapper">${imageUrl ? (
                __html`<div class="course-content-hero-image"><img${__attr("src", imageUrl)}${__attr("alt", course.titulo || course.nombre)}></div>`
              ) : (
                __html`<div class="course-content-hero-image-placeholder"><i class="fas fa-graduation-cap"></i></div>`
              )}</div><div class="course-content-hero-info"><div class="course-content-hero-badge"><span>CONTENIDO DEL CURSO</span></div><h1 class="course-content-hero-title">${course.titulo || course.nombre}</h1>${course.descripcionBreve && (
                __html`<p class="course-content-hero-description">${course.descripcionBreve}</p>`
              )}<div class="course-content-hero-stats"><div class="course-stat-card"><i class="fas fa-folder"></i><div><span class="stat-value">${course.modulos?.length || 0}</span><span class="stat-label">${course.modulos?.length === 1 ? 'Módulo' : 'Módulos'}</span></div></div><div class="course-stat-card"><i class="fas fa-play-circle"></i><div><span class="stat-value">${totalClasses}</span><span class="stat-label">${totalClasses === 1 ? 'Clase' : 'Clases'}</span></div></div><div class="course-stat-card"><i class="fas fa-clock"></i><div><span class="stat-value">${totalHours}h</span><span class="stat-label">de contenido</span></div></div></div>${progress && (
                __html`<div class="course-content-hero-progress"><div class="course-progress-header"><span class="course-progress-label">Tu Progreso</span><span class="course-progress-percent">${progressPercent.toFixed(0)}%</span></div><div class="course-progress-bar-wrapper"><div class="course-progress-bar-fill"${__attr("style", { width: `${progressPercent}%` })}></div></div><div class="course-progress-details"><span class="course-progress-text"><i class="fas fa-check-circle"></i>${completedClassesCount} de ${totalClasses} clases completadas</span>${isCourseCompleted && (
                      __html`<div class="course-completed-badge-hero"><i class="fas fa-trophy"></i><span>¡Curso Completado!</span></div>`
                    )}</div></div>`
              )}</div></div></div></section>${isCourseCompleted && exams.length > 0 && (
        __html`<section class="course-exam-section"><div class="course-content-container"><div class="course-exam-card"><div class="course-exam-header"><div class="course-exam-icon-wrapper"><i class="fas fa-clipboard-check"></i></div><div><div class="course-exam-badge"><span>EXAMEN DISPONIBLE</span></div><h2 class="course-exam-title">Examen del Curso</h2></div></div><p class="course-exam-description">Has completado todas las clases. Ahora puedes realizar el examen para obtener tu certificado.</p><div class="course-exam-list">${exams.map((exam) => (
                  __html`<div${__attr("data-key", exam.id)} class="course-exam-item"><div class="exam-item-info"><h3>${exam.titulo}</h3>${exam.descripcion && __html`<p>${exam.descripcion}</p>`}<div class="exam-item-meta"><span><i class="fas fa-question-circle me-1"></i>${exam.preguntasCount} ${exam.preguntasCount === 1 ? 'pregunta' : 'preguntas'}</span>${exam.userResult && (
                          __html`<span${__attr("class", `exam-result-badge ${exam.userResult.aprobado ? 'approved' : 'failed'}`)}><i${__attr("class", `fas fa-${exam.userResult.aprobado ? 'check' : 'times'}-circle me-1`)}></i>${formatExamPuntajePercent(exam.userResult.puntaje)}% - ${exam.userResult.aprobado ? 'Aprobado' : 'Reprobado'}</span>`
                        )}</div></div><button class="btn btn-primary exam-take-button"${__on("click", () => handleTakeExam(exam.id))}>${exam.userResult ? (
                        __html`<i class="fas fa-redo me-2"></i>Ver Resultado`
                      ) : (
                        __html`<i class="fas fa-play me-2"></i>Realizar Examen`
                      )}</button></div>`
                ))}</div></div></div></section>`
      )}<section class="course-content-body"><div class="course-content-container"><div class="course-content-section-header"><div class="course-content-section-title-wrapper"><i class="fas fa-list"></i><h2 class="course-content-section-title">Contenido del Curso</h2></div>${progress && (
              __html`<div class="course-content-section-progress"><span>Progreso General: ${progressPercent.toFixed(0)}%</span></div>`
            )}</div>${!course.modulos || course.modulos.length === 0 ? (
            __html`<div class="course-content-empty"><i class="fas fa-inbox"></i><p>Este curso aún no tiene contenido disponible.</p></div>`
          ) : (
            __html`<div class="course-content-modules">${course.modulos.map((modulo, moduleIndex) => {
                const moduleId = modulo.id || moduleIndex;
                const isExpanded = expandedModules[moduleId] || false;
                const moduleClasses = modulo.clases || modulo.clases || [];
                const moduleMinutes = moduleClasses.reduce((sum, clase) => sum + (clase.minutes || 0), 0);
                const moduleHours = Math.round((moduleMinutes / 60) * 10) / 10;
                const completedInModule = moduleClasses.filter((clase) =>
                  isClassCompleted(clase.id)
                ).length;

                return (
                  __html`<div${__attr("data-key", moduleId)} class="course-content-module"><div class="course-content-module-header"${__on("click", () => toggleModule(moduleId))}><div class="module-header-left"><i${__attr("class", `fas fa-chevron-${isExpanded ? 'down' : 'right'} module-chevron`)}></i><i class="fas fa-folder module-icon"></i><div class="module-title-info"><h3 class="module-title">${modulo.nombre || modulo.title || `Módulo ${moduleIndex + 1}`}</h3><span class="module-meta">${moduleClasses.length} ${moduleClasses.length === 1 ? 'clase' : 'clases'} • ${moduleHours}h${progress && (
                              __html`<span class="module-progress">${' • '}${completedInModule}/${moduleClasses.length} completadas</span>`
                            )}</span></div></div></div>${isExpanded && (
                      __html`<div class="course-content-module-content">${modulo.descripcionBreve && (
                          __html`<p class="module-description">${modulo.descripcionBreve}</p>`
                        )}${moduleClasses.length > 0 ? (
                          __html`<div class="module-classes-list">${moduleClasses
                              .sort((a, b) => (a.orden || 0) - (b.orden || 0))
                              .map((clase, classIndex) => {
                                const isCompleted = isClassCompleted(clase.id);
                                return (
                                  __html`<div${__attr("data-key", clase.id || classIndex)}${__attr("class", `module-class-item ${isCompleted ? 'completed' : ''}`)}${__on("click", () => handleClassClick(clase))}><div class="class-item-icon">${isCompleted ? (
                                        __html`<i class="fas fa-check-circle text-success"></i>`
                                      ) : (
                                        __html`<i class="fas fa-play-circle"></i>`
                                      )}</div><div class="class-item-content"><h4 class="class-item-title">${clase.nombre || clase.title || `Clase ${classIndex + 1}`}</h4>${clase.descripcionBreve && (
                                        __html`<p class="class-item-description">${clase.descripcionBreve}</p>`
                                      )}<div class="class-item-meta">${clase.minutes > 0 && (
                                          __html`<span class="class-duration"><i class="fas fa-clock me-1"></i>${clase.minutes} min</span>`
                                        )}${isCompleted && (
                                          __html`<span class="class-completed-badge"><i class="fas fa-check me-1"></i>Completada</span>`
                                        )}</div></div></div>`
                                );
                              })}</div>`
                        ) : (
                          __html`<div class="module-empty"><p>Este módulo aún no tiene clases.</p></div>`
                        )}</div>`
                    )}</div>`
                );
              })}</div>`
          )}</div></section></div>`
  );
};

export default MyCourseContentPage;

