import { html as __html, h as __h } from '../../../lib/runtime.js';
import SectionHeader from './SectionHeader.js';
import LoadingSkeleton from './LoadingSkeleton.js';
import EmptyState from './EmptyState.js';
import ErrorState from './ErrorState.js';
import ProductCard from './ProductCard.js';

const FeaturedCoursesSection = ({ status, courses, onCourseClick, onPrimaryAction }) => (
  __html`<section class="content-section" id="cursos"><div class="container">${__h(SectionHeader, {title: "+9 Cursos Online", subtitle: "Formate y adquirí habilidades con cursos prácticos y formaciones, sin horarios"})}${status === 'loading' ? (
        __h(LoadingSkeleton, {count: 3})
      ) : null}${status === 'error' ? (
        __h(ErrorState, {message: "Error cargando cursos"})
      ) : null}${status === 'empty' ? (
        __h(EmptyState, {icon: "fas fa-graduation-cap", message: "Cursos Próximamente"})
      ) : null}${status === 'success' ? (
        __html`<div class="cards-grid">${courses.map((course) => (
            __h(ProductCard, {item: course, primaryActionLabel: "Ver Detalles", primaryActionIcon: "fas fa-arrow-right", onPrimaryAction: onPrimaryAction, onCardClick: onCourseClick, isCardClickable: true}, course.id)
          ))}</div>`
      ) : null}</div></section>`
);

FeaturedCoursesSection.defaultProps = {
  courses: [],
  onCourseClick: () => {},
  onPrimaryAction: () => {},
};

export default FeaturedCoursesSection;





