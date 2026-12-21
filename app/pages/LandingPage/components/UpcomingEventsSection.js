import { html as __html, h as __h } from '../../../lib/runtime.js';
import SectionHeader from './SectionHeader.js';
import LoadingSkeleton from './LoadingSkeleton.js';
import EmptyState from './EmptyState.js';
import ErrorState from './ErrorState.js';
import ProductCard from './ProductCard.js';

const UpcomingEventsSection = ({ status, events, onEventClick, onPrimaryAction }) => (
  __html`<section class="content-section content-section--alt" id="eventos"><div class="container">${__h(SectionHeader, {title: "+8 Formaciones Online", subtitle: "Eventos exclusivos y formaciones especializadas para potenciar tu carrera"})}${status === 'loading' ? __h(LoadingSkeleton, {count: 3}) : null}${status === 'error' ? __h(ErrorState, {message: "Error cargando eventos"}) : null}${status === 'empty' ? (
        __h(EmptyState, {icon: "fas fa-calendar-alt", message: "No hay eventos próximos"})
      ) : null}${status === 'success' ? (
        __html`<div class="cards-grid">${events.map((event) => (
            __h(ProductCard, {item: event, primaryActionLabel: "Ver Detalles", primaryActionIcon: "fas fa-arrow-right", onPrimaryAction: onPrimaryAction, onCardClick: onEventClick, isCardClickable: true}, event.id)
          ))}</div>`
      ) : null}</div></section>`
);

UpcomingEventsSection.defaultProps = {
  events: [],
  onEventClick: () => {},
  onPrimaryAction: () => {},
};

export default UpcomingEventsSection;





