import { html as __html, h as __h, on as __on, attr as __attr } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';
import { useState, useEffect, useCallback } from '../../../lib/runtime.js';
import { buildApiUrl, buildAssetUrl } from '../../../config/apiConfig.js';
import ProductCard from './ProductCard.js';

import { logError } from '../../../utils/logger.js';

const CoursesSection = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await fetch(buildApiUrl('/api/products/public/courses'));
        if (!response.ok) throw new Error('Error al cargar cursos');
        const data = await response.json();
        
        const normalizedCourses = (data.products || [])
          .filter((p) => p.status === 'active')
          .map((course) => {
            const routeId =
              course.referenceId ??
              course.reference_id ??
              course.course?.id ??
              course.id ??
              course.productId;
            return {
              id: course.id || course.productId || course.referenceId,
              type: 'course',
              name: course.name || course.nombre || course.course?.nombre || course.course?.titulo || 'Curso',
              description:
                course.description || course.descripcionBreve || course.course?.descripcionBreve || 'Descripción no disponible',
              originalPrice: parseFloat(course.price || course.precio || 0),
              finalPrice:
                parseFloat(course.price || course.precio || 0) *
                (1 - parseFloat(course.discount || course.discountPercent || 0) / 100),
              discountPercent: parseFloat(course.discount || course.discountPercent || 0),
              imageUrl: course.image
                ? buildAssetUrl(course.image)
                : course.imagen
                  ? buildAssetUrl(course.imagen)
                  : course.course?.imagen
                    ? buildAssetUrl(course.course.imagen)
                    : '',
              placeholderIcon: 'fas fa-graduation-cap',
              detailUrl: routeId != null && routeId !== '' ? `/courses/${routeId}` : null,
            };
          })
          .filter(Boolean);

        setCourses(normalizedCourses);
      } catch (err) {
        logError('[CoursesSection] Error cargando cursos:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  const handlePrev = useCallback(() => {
    if (courses.length <= 3) return;
    
    setCurrentIndex(prev => {
      if (prev === 0) {
        return courses.length - 1;
      }
      return prev - 1;
    });
  }, [courses.length]);

  const handleNext = useCallback(() => {
    if (courses.length <= 3) return;
    
    setCurrentIndex(prev => {
      return (prev + 1) % courses.length;
    });
  }, [courses.length]);

  const handleCardClick = useCallback((course) => {
    if (course.detailUrl) {
      hardNavigate(course.detailUrl);
    }
  }, []);

  if (loading) {
    return (
      __html`<section class="courses-section section"><div class="courses-section__container"><div class="courses-section__loading">Cargando cursos...</div></div></section>`
    );
  }

  if (courses.length === 0) {
    return null;
  }

  // Calcular índices para el carousel infinito
  const getVisibleCourses = () => {
    if (courses.length <= 3) {
      return courses;
    }
    
    const result = [];
    for (let i = 0; i < 3; i++) {
      const index = (currentIndex + i) % courses.length;
      result.push(courses[index]);
    }
    return result;
  };

  const visibleCourses = getVisibleCourses();
  const showArrows = courses.length > 3;

  return (
    __html`<section class="courses-section section"><div class="courses-section__container"><div class="courses-section__header"><h2 class="courses-section__title">Nuestros <span class="title-accent">Cursos</span></h2><p class="courses-section__subtitle">Formación especializada para profesionales de la odontología</p></div><div class="courses-section__carousel">${showArrows && (
            __html`<button type="button" class="courses-section__arrow courses-section__arrow--prev"${__on("click", handlePrev)} aria-label="Anterior"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>`
          )}<div class="courses-section__cards-wrapper"><div class="courses-section__cards">${visibleCourses.map((course, idx) => (
                __html`<div${__attr("data-key", `${course.id}-${currentIndex}-${idx}`)} class="courses-section__card-item">${__h(ProductCard, {item: course, onCardClick: handleCardClick, primaryActionLabel: "Ver Curso", primaryActionIcon: "fas fa-arrow-right", isCardClickable: true})}</div>`
              ))}</div></div>${showArrows && (
            __html`<button type="button" class="courses-section__arrow courses-section__arrow--next"${__on("click", handleNext)} aria-label="Siguiente"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>`
          )}</div></div></section>`
  );
};

export default CoursesSection;

