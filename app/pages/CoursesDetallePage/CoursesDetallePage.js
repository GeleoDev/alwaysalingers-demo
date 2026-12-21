import { html as __html, on as __on, attr as __attr, raw as __raw } from '../../lib/runtime.js';
import { useEffect, useState, useMemo } from '../../lib/runtime.js';
import { useParams, useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';

import { logError, warn } from '../../utils/logger.js';
import { cleanRichText } from '../../utils/richText.js';
import { formatARS } from '../../utils/currency.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const CoursesDetallePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user, token } = useAuth();
  const { notify } = useNotifications();
  const [course, setCourse] = useState(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedModules, setExpandedModules] = useState({});
  const [acquiring, setAcquiring] = useState(false);
  const [stats, setStats] = useState({ classes: 0, modules: 0, hours: 0 });

  useEffect(() => {
    fetchCourseData();
  }, [id, user, token]);

  const fetchCourseData = async () => {
    try {
      setLoading(true);
      
      // Obtener el curso con módulos y clases
      const courseResponse = await fetch(buildApiUrl(`/api/courses/public/${id}`));
      if (!courseResponse.ok) {
        throw new Error('Curso no encontrado');
      }
      const courseData = await courseResponse.json();
      setCourse(courseData.course);

      // Calcular estadísticas
      const calculatedStats = calculateStats(courseData.course);
      setStats(calculatedStats);

      // Obtener el producto asociado para el precio
      try {
        const productResponse = await fetch(buildApiUrl(`/api/products/public/course/${id}/complete`));
        if (productResponse.ok) {
          const productData = await productResponse.json();
          setProduct(productData.product || productData);
          if (productData.stats) {
            setStats(productData.stats);
          }
        } else {
          // Fallback a ruta simple
          const simpleResponse = await fetch(buildApiUrl(`/api/products/public/course/${id}`));
          if (simpleResponse.ok) {
            const simpleData = await simpleResponse.json();
            setProduct(simpleData.product || simpleData);
          }
        }
      } catch (err) {
        warn('No se pudo obtener el producto del curso:', err);
      }
    } catch (err) {
      logError('[CoursesDetallePage] Error fetching course:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (courseData) => {
    if (!courseData?.modules) return { classes: 0, modules: 0, hours: 0 };
    
    const totalModules = courseData.modules.length;
    let totalClasses = 0;
    let totalMinutes = 0;

    courseData.modules.forEach((module) => {
      if (module.clases) {
        totalClasses += module.clases.length;
        module.clases.forEach((clase) => {
          totalMinutes += clase.minutes || 0;
        });
      }
    });

    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

    return {
      classes: totalClasses,
      modules: totalModules,
      hours: totalHours,
    };
  };

  const calculateFinalPrice = (price, discountPercent) => {
    const numPrice = parseFloat(price || 0);
    const numDiscount = parseFloat(discountPercent || 0);
    if (!numDiscount || numDiscount === 0) return numPrice;
    return numPrice * (1 - numDiscount / 100);
  };

  const handleAddToCart = async () => {
    if (!product) {
      warn('No hay producto disponible para agregar al carrito');
      return;
    }
    
    const courseImage = course?.imagen || course?.image || null;
    const imageUrl = courseImage ? resolveImageUrl(courseImage) : null;
    
    const courseId = product.referenceId || course?.id;
    
    // Calcular precio final con descuento
    const coursePrice = parseFloat(product?.price || 0);
    const discountPercent = parseFloat(product?.discountPercent || course?.discountPercent || 0);
    const finalPrice = calculateFinalPrice(coursePrice, discountPercent);
    
    const success = await addToCart(
      {
        id: courseId,
        name: course?.nombre || course?.titulo || 'Curso sin nombre',
        price: finalPrice,
        image: imageUrl || '',
        productType: 'course',
        quantity: 1,
      },
      token,
      (errorMessage) => {
        notify({
          message: errorMessage,
          type: 'warning',
        });
      }
    );
    
    if (success) {
      notify({
        message: 'El curso se agregó al carrito exitosamente.',
        type: 'success',
      });
    }
  };

  const handleBuyNow = async () => {
    await handleAddToCart();
    setTimeout(() => {
      navigate('/cart');
    }, 500);
  };

  const handleAcquireFree = async () => {
    if (!user || !token) {
      navigate('/login', { state: { from: `/courses/${id}` } });
      return;
    }

    if (!product || !product.id) {
      notify({
        message: 'No se pudo obtener la información del producto.',
        type: 'error',
      });
      return;
    }

    setAcquiring(true);
    try {
      const response = await fetch(buildApiUrl('/api/products/grant-access'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: product.id,
          productType: 'course',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al adquirir el curso (${response.status})`);
      }

      notify({
        message: '¡Curso adquirido! El curso gratuito se agregó a tu cuenta exitosamente.',
        type: 'success',
      });

      setTimeout(() => {
        navigate('/my-courses');
      }, 1500);
    } catch (err) {
      logError('[CoursesDetallePage] Error adquiriendo curso gratuito:', err);
      notify({
        message: err.message || 'No se pudo adquirir el curso. Por favor, intenta nuevamente.',
        type: 'error',
      });
    } finally {
      setAcquiring(false);
    }
  };

  const toggleModule = (moduleId) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  if (loading) {
    return (
      __html`<div class="course-detail-loading"><div class="course-detail-spinner"></div><p>Cargando curso...</p></div>`
    );
  }

  if (error || !course) {
    return (
      __html`<div class="course-detail-error"><h2>Curso no encontrado</h2><p>${error || 'El curso que buscas no existe o no está disponible.'}</p><button${__on("click", () => navigate('/courses'))} class="course-detail-back-btn">Volver a cursos</button></div>`
    );
  }

  const coursePrice = parseFloat(product?.price || 0);
  const discountPercent = parseFloat(product?.discountPercent || course?.discountPercent || 0);
  const finalPrice = calculateFinalPrice(coursePrice, discountPercent);
  const hasDiscount = discountPercent > 0;
  const isFree = finalPrice === 0 || coursePrice === 0;
  const courseImage = resolveImageUrl(course.imagen);
  const isAcquired = product?.isAcquired || false;
  const tags = course.tags || course.etiquetas || product?.tags || ['Educación'];
  const instructor = course.instructor || course.instructorName || product?.instructor || 'Instructor Certificado';

  return (
    __html`<div class="course-detail-page"><div class="course-detail-breadcrumb"><button${__on("click", () => navigate('/courses'))} class="course-detail-breadcrumb-link"><i class="fas fa-arrow-left"></i>Volver a Cursos</button></div><section class="course-detail-hero"><div class="course-detail-hero-container"><div class="course-detail-hero-content"><div class="course-detail-image-wrapper">${courseImage ? (
                __html`<img${__attr("src", courseImage)}${__attr("alt", course.nombre || 'Imagen del curso')} class="course-detail-image">`
              ) : (
                __html`<div class="course-detail-image-placeholder"><i class="fas fa-graduation-cap"></i></div>`
              )}<div class="course-detail-badge">Curso</div>${hasDiscount && (
                __html`<div class="course-detail-discount-badge-hero"><i class="fas fa-tag"></i><span>-${discountPercent}% OFF</span></div>`
              )}</div><div class="course-detail-info"><h1 class="course-detail-title">${course.nombre || 'Curso sin nombre'}</h1>${course.descripcionBreve && (
                __html`<p class="course-detail-subtitle">${course.descripcionBreve}</p>`
              )}<div class="course-detail-stats"><div class="course-detail-stat"><i class="fas fa-play-circle"></i><div><span class="course-detail-stat-number">${stats.classes}</span><span class="course-detail-stat-label">Clases</span></div></div><div class="course-detail-stat"><i class="fas fa-layer-group"></i><div><span class="course-detail-stat-number">${stats.modules}</span><span class="course-detail-stat-label">Módulos</span></div></div><div class="course-detail-stat"><i class="fas fa-clock"></i><div><span class="course-detail-stat-number">${stats.hours}h</span><span class="course-detail-stat-label">Duración</span></div></div></div></div></div></div></section><div class="course-detail-content"><div class="course-detail-main"><div class="course-detail-info-section"><div class="course-detail-info-header"><h2 class="course-detail-info-title">Información del Curso</h2><div class="course-detail-tags">${tags.map((tag, index) => (
                  __html`<span${__attr("data-key", index)} class="course-detail-tag">${tag}</span>`
                ))}</div></div><div class="course-detail-info-content">${course.descripcionExtendida && (
                __html`<div class="course-detail-description-section"><h3 class="course-detail-section-title">Descripción</h3><div class="course-detail-description-content">${__raw(({ __html: cleanRichText(course.descripcionExtendida) } || {}).__html)}</div></div>`
              )}<div class="course-detail-features-section"><h3 class="course-detail-section-title">Características</h3><div class="course-detail-features-grid"><div class="course-detail-feature"><i class="fas fa-infinity"></i><span>Acceso ilimitado</span></div><div class="course-detail-feature"><i class="fas fa-certificate"></i><span>Certificado incluido</span></div><div class="course-detail-feature"><i class="fas fa-headset"></i><span>Soporte 24/7</span></div><div class="course-detail-feature"><i class="fas fa-mobile-alt"></i><span>Acceso móvil</span></div></div></div>${course.modules && course.modules.length > 0 && (
                __html`<div class="course-detail-curriculum-section"><h3 class="course-detail-section-title">Currículum del Curso</h3><div class="course-detail-curriculum">${course.modules.map((module, moduleIndex) => {
                      const moduleId = module.id || moduleIndex;
                      const isExpanded = expandedModules[moduleId] || false;
                      const classes = module.clases || [];
                      const moduleMinutes = classes.reduce((total, clase) => total + (clase.minutes || 0), 0);
                      const moduleHours = Math.round((moduleMinutes / 60) * 10) / 10;
                      
                      return (
                        __html`<div${__attr("data-key", moduleId)} class="course-detail-module"><div class="course-detail-module-header"${__on("click", () => toggleModule(moduleId))}><div class="course-detail-module-title"><h4>Módulo ${moduleIndex + 1}: ${module.nombre || module.title || `Módulo ${moduleIndex + 1}`}</h4><span class="course-detail-module-stats">${classes.length} clases • ${moduleHours}h</span></div><i${__attr("class", `fas fa-chevron-${isExpanded ? 'up' : 'down'} course-detail-module-arrow`)}></i></div>${isExpanded && (
                            __html`<div class="course-detail-module-content">${module.descripcionBreve && (
                                __html`<p class="course-detail-module-description">${module.descripcionBreve}</p>`
                              )}${classes.length > 0 && (
                                __html`<div class="course-detail-classes-list">${classes.map((clase, classIndex) => (
                                    __html`<div${__attr("data-key", clase.id || classIndex)} class="course-detail-class"><div class="course-detail-class-icon"><i class="fas fa-play-circle"></i></div><div class="course-detail-class-content"><h5>${clase.nombre || clase.title || `Clase ${classIndex + 1}`}</h5>${clase.descripcionBreve && (
                                          __html`<p>${clase.descripcionBreve}</p>`
                                        )}</div><div class="course-detail-class-duration">${clase.minutes ? `${Math.round(clase.minutes / 60 * 10) / 10}h` : '-'}</div></div>`
                                  ))}</div>`
                              )}</div>`
                          )}</div>`
                      );
                    })}</div></div>`
              )}</div></div></div><div class="course-detail-sidebar"><div class="course-detail-purchase-card"><div class="course-detail-price-section">${hasDiscount && (
                __html`<div class="course-detail-price-original">${formatARS(coursePrice)}</div>`
              )}<div class="course-detail-price-current">${isFree ? 'Gratis' : formatARS(finalPrice)}</div>${hasDiscount && (
                __html`<div class="course-detail-price-discount">-${discountPercent}%</div>`
              )}</div><div class="course-detail-purchase-actions">${isAcquired ? (
                __html`<button class="course-detail-go-to-courses-btn"${__on("click", () => navigate('/my-courses'))}><i class="fas fa-graduation-cap"></i>Ir a mis cursos</button>`
              ) : isFree ? (
                __html`<button class="course-detail-buy-btn"${__on("click", handleAcquireFree)}${__attr("disabled", acquiring || !user)}>${acquiring ? (
                    __html`<span class="course-detail-spinner-small"></span>Adquiriendo...`
                  ) : (
                    __html`<i class="fas fa-gift"></i>Adquirir Gratis`
                  )}</button>`
              ) : (
                __html`<button class="course-detail-purchase-btn"${__on("click", handleAddToCart)}><i class="fas fa-shopping-cart"></i>Agregar al Carrito</button><button class="course-detail-buy-btn"${__on("click", handleBuyNow)}><i class="fas fa-credit-card"></i>Comprar Ahora</button>`
              )}</div><div class="course-detail-guarantee"><i class="fas fa-shield-alt"></i><span>Garantía de satisfacción</span></div></div><div class="course-detail-instructor-card"><h4 class="course-detail-instructor-title">Instructor</h4><div class="course-detail-instructor-info"><div class="course-detail-instructor-avatar"><i class="fas fa-user"></i></div><div class="course-detail-instructor-details"><span class="course-detail-instructor-name">${instructor}</span><span class="course-detail-instructor-title-text">Instructor Certificado</span></div></div></div></div></div></div>`
  );
};

export default CoursesDetallePage;
