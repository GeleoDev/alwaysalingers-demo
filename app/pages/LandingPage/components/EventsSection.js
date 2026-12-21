import { html as __html, attr as __attr, on as __on } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';
import { useState, useEffect, useCallback } from '../../../lib/runtime.js';
import { buildApiUrl, buildAssetUrl } from '../../../config/apiConfig.js';

import { logError } from '../../../utils/logger.js';
import { formatARS } from '../../../utils/currency.js';

const EventsSection = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await fetch(buildApiUrl('/api/products/events/public'));
        if (!response.ok) throw new Error('Error al cargar eventos');
        const data = await response.json();
        
        const normalizedEvents = (data.events || [])
          .map(event => {
            const eventDate = event.dateStart || event.date || event.fechaInicio;
            const parsedDate = eventDate ? new Date(eventDate) : null;
            
            const refId =
              event.referenceId != null && event.referenceId !== ''
                ? Number(event.referenceId)
                : null;
            return {
              id: event.id ?? event.referenceId,
              type: 'event',
              name: event.name || event.tituloevento || 'Evento',
              description: event.description || event.descripcionbreve || 'Descripción no disponible',
              originalPrice: parseFloat(event.price || 0),
              finalPrice: parseFloat(event.price || 0),
              discountPercent: 0,
              imageUrl: event.image ? buildAssetUrl(event.image) : (event.imagenevento ? buildAssetUrl(event.imagenevento) : ''),
              placeholderIcon: 'fas fa-calendar-alt',
              eventDate: parsedDate,
              detailUrl: Number.isFinite(refId) ? `/events/${refId}` : null,
            };
          })
          .filter(Boolean);

        setEvents(normalizedEvents);
      } catch (err) {
        logError('[EventsSection] Error cargando eventos:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
  }, []);

  const handleCardClick = useCallback((event) => {
    if (event.detailUrl) {
      hardNavigate(event.detailUrl);
    }
  }, []);

  if (loading) {
    return (
      __html`<section class="events-section section"><div class="events-section__container"><div class="events-section__loading">Cargando eventos...</div></div></section>`
    );
  }

  if (events.length === 0) {
    return (
      __html`<section class="events-section events-section--empty section"><div class="events-section__container"><div class="events-section__empty-content"><div class="events-section__empty-icon"><i class="fas fa-calendar-check" aria-hidden="true"></i></div><h2 class="events-section__empty-title">Próximamente: <span class="title-accent">Eventos Exclusivos</span></h2><p class="events-section__empty-text">Estamos preparando eventos increíbles para ti. Seminarios, talleres y conferencias con los mejores profesionales de la odontología. Mantente atento, pronto tendremos novedades que transformarán tu práctica profesional.</p><p class="events-section__empty-subtext">Suscríbete a nuestro newsletter para ser el primero en enterarte cuando lancemos nuevos eventos.</p></div></div></section>`
    );
  }

  return (
    __html`<section class="events-section section"><div class="events-section__container"><div class="events-section__header"><h2 class="events-section__title">Próximos <span class="title-accent">Eventos</span></h2><p class="events-section__subtitle">Seminarios, talleres y conferencias para profesionales</p></div><div class="events-section__cards">${events.map((event) => (
            __html`<div${__attr("data-key", event.id)} class="events-section__card"${__on("click", () => handleCardClick(event))} role="button"${__attr("tabindex", 0)}${__on("keyup", (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleCardClick(event);
                }
              })}><div class="events-section__card-image">${event.imageUrl ? (
                  __html`<img${__attr("src", event.imageUrl)}${__attr("alt", event.name)} loading="lazy"${__on("error", (e) => {
                      e.currentTarget.style.display = 'none';
                    })}>`
                ) : (
                  __html`<div class="events-section__card-placeholder"><i${__attr("class", event.placeholderIcon)} aria-hidden="true"></i></div>`
                )}${event.discountPercent > 0 && (
                  __html`<div class="events-section__card-badge">¡OFERTA!</div>`
                )}</div><div class="events-section__card-content"><h3 class="events-section__card-title">${event.name}</h3><p class="events-section__card-description">${event.description}</p>${event.eventDate && (
                  __html`<div class="events-section__card-date"><i class="fas fa-calendar" aria-hidden="true"></i><span>${event.eventDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>`
                )}<div class="events-section__card-footer"><div class="events-section__card-price">${event.discountPercent > 0 && event.originalPrice > event.finalPrice ? (
                      __html`<span class="events-section__card-price-old">${formatARS(event.originalPrice)}</span><span class="events-section__card-price-new">${formatARS(event.finalPrice)}</span>`
                    ) : (
                      __html`<span class="events-section__card-price-new">${formatARS(event.finalPrice)}</span>`
                    )}</div><button type="button" class="events-section__card-button"${__on("click", (e) => {
                      e.stopPropagation();
                      handleCardClick(event);
                    })}>Ver Detalles<i class="fas fa-arrow-right" aria-hidden="true"></i></button></div></div></div>`
          ))}</div></div></section>`
  );
};

export default EventsSection;

