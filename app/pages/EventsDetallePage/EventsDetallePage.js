import { html as __html, on as __on, attr as __attr, raw as __raw } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useParams, useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';

import { logError, warn } from '../../utils/logger.js';
import { cleanRichText } from '../../utils/richText.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const EventsDetallePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user, token } = useAuth();
  const { notify } = useNotifications();
  const [event, setEvent] = useState(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [expandedDay, setExpandedDay] = useState(null);

  useEffect(() => {
    fetchEventData();
  }, [id]);

  const fetchEventData = async () => {
    try {
      setLoading(true);
      
      // Obtener el producto del evento con toda la información (incluye días con clases)
      const productResponse = await fetch(buildApiUrl(`/api/products/public/event/${id}`));
      if (!productResponse.ok) {
        throw new Error('Evento no encontrado');
      }
      const productData = await productResponse.json();
      
      setProduct(productData.product);
      setEvent(productData.product?.event);
    } catch (err) {
      logError('[EventsDetallePage] Error fetching event:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
    
    if (!user || !token) {
      notify({
        message: 'Debes iniciar sesión para agregar eventos al carrito',
        type: 'info',
      });
      navigate('/login', { state: { from: `/events/${id}` } });
      return;
    }
    
    const eventImage = event?.imagen || event?.imagenevento || null;
    const imageUrl = eventImage ? resolveImageUrl(eventImage) : null;
    
    setAddingToCart(true);
    const success = await addToCart(
      {
        id: product.id,
        name: event?.nombre || event?.tituloevento || 'Evento sin nombre',
        price: parseFloat(product.price || 0),
        image: imageUrl || '',
        type: 'event',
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
        message: 'El evento se agregó al carrito exitosamente.',
        type: 'success',
      });
    }
    setAddingToCart(false);
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(price);
  };

  const formatTime = (time) => {
    if (!time) return '';
    if (typeof time === 'string') {
      const parts = time.split(':');
      return `${parts[0]}:${parts[1]}`;
    }
    return time;
  };

  const formatEventDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-AR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      __html`<div class="event-detail-loading"><div class="event-detail-spinner"></div><p>Cargando evento...</p></div>`
    );
  }

  if (error || !event) {
    return (
      __html`<div class="event-detail-error"><h2>Evento no encontrado</h2><p>${error || 'El evento que buscas no existe o no está disponible.'}</p><button${__on("click", () => navigate('/events'))} class="event-detail-back-btn">Volver a eventos</button></div>`
    );
  }

  const eventPrice = parseFloat(product?.price || 0);
  const discountPercent = parseFloat(product?.discountPercent || 0);
  const finalPrice = calculateFinalPrice(eventPrice, discountPercent);
  const hasDiscount = discountPercent > 0;
  const isFree = finalPrice === 0 || eventPrice === 0;
  const eventImage = resolveImageUrl(event.imagen || event.imagenevento);
  const diaseventos = event.dias || event.diaseventos || [];
  const hasAvailableSlots = (event.cupos || event.cuposdisponibles || 0) > 0;

  return (
    __html`<div class="event-detail-page"><section class="event-detail-hero"><div class="event-detail-hero-container"><div class="event-detail-hero-content"><div class="event-detail-image-wrapper">${eventImage ? (
                __html`<img${__attr("src", eventImage)}${__attr("alt", event.nombre || 'Imagen del evento')} class="event-detail-image">`
              ) : (
                __html`<div class="event-detail-image-placeholder"><i class="fas fa-calendar-alt"></i></div>`
              )}</div><div class="event-detail-info"><div class="event-detail-header"><h1 class="event-detail-title">${event.nombre || event.tituloevento || 'Evento sin nombre'}</h1>${event.formato && (
                  __html`<span${__attr("class", `event-format-badge-detail ${event.formato === 'virtual' ? 'virtual' : 'presencial'}`)}><i${__attr("class", `fas fa-${event.formato === 'virtual' ? 'video' : 'map-marker-alt'}`)}></i>${event.formato === 'virtual' ? 'Virtual' : 'Presencial'}</span>`
                )}</div>${event.descripcionBreve && (
                __html`<p class="event-detail-subtitle">${event.descripcionBreve}</p>`
              )}<div class="event-detail-price-section">${hasDiscount ? (
                  __html`<div class="event-detail-price-original">${formatPrice(eventPrice)}</div><div class="event-detail-price-final">${formatPrice(finalPrice)}</div><div class="event-detail-discount-badge">-${discountPercent}% OFF</div>`
                ) : (
                  __html`<div class="event-detail-price-final">${isFree ? 'Gratis' : formatPrice(eventPrice)}</div>`
                )}</div><div class="event-detail-meta">${event.cupos !== undefined && (
                  __html`<div class="event-detail-meta-item"><i class="fas fa-users"></i><span>${event.cupos || event.cuposdisponibles || 0} cupos disponibles</span></div>`
                )}${diaseventos.length > 0 && (
                  __html`<div class="event-detail-meta-item"><i class="fas fa-calendar-check"></i><span>${diaseventos.length} ${diaseventos.length === 1 ? 'día' : 'días'}</span></div>`
                )}</div><button class="event-detail-cart-btn"${__on("click", handleAddToCart)}${__attr("disabled", addingToCart || !hasAvailableSlots)}>${addingToCart ? (
                  __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Agregando...`
                ) : !hasAvailableSlots ? (
                  __html`<i class="fas fa-times-circle"></i>Sin cupos disponibles`
                ) : (
                  __html`<i class="fas fa-shopping-cart"></i>Agregar al carrito`
                )}</button></div></div></div></section>${event.descripcionExtendida && (
        __html`<section class="event-detail-description"><div class="event-detail-container"><h2 class="event-detail-section-title">Descripción</h2><div class="event-detail-description-content">${__raw(({ __html: cleanRichText(event.descripcionExtendida) } || {}).__html)}</div></div></section>`
      )}${diaseventos.length > 0 && (
        __html`<section class="event-detail-days"><div class="event-detail-container"><h2 class="event-detail-section-title"><i class="fas fa-calendar-alt me-2"></i>Días del Evento</h2><div class="event-detail-days-list">${diaseventos.map((dia, index) => {
                const dayId = dia.id || index;
                const isExpanded = expandedDay === dayId;
                const clases = dia.clases || [];
                const hasClasses = clases.length > 0;
                
                return (
                  __html`<div${__attr("data-key", dayId)}${__attr("class", `event-day-card ${isExpanded ? 'expanded' : ''} ${hasClasses ? 'has-classes' : ''}`)}${__on("click", () => hasClasses && setExpandedDay(isExpanded ? null : dayId))}${__attr("style", { cursor: hasClasses ? 'pointer' : 'default' })}><div class="event-day-header"><div class="event-day-date"><i class="fas fa-calendar"></i><span>${formatEventDate(dia.fecha)}</span>${hasClasses && (
                          __html`<span class="event-day-classes-count">(${clases.length} ${clases.length === 1 ? 'clase' : 'clases'})</span>`
                        )}</div>${dia.titulo && (
                        __html`<h3 class="event-day-title">${dia.titulo}</h3>`
                      )}${hasClasses && (
                        __html`<i${__attr("class", `fas fa-chevron-${isExpanded ? 'up' : 'down'} event-day-toggle`)}></i>`
                      )}</div>${(dia.horaInicio || dia.horaFin) && (
                      __html`<div class="event-day-time"><i class="fas fa-clock"></i><span>${dia.horaInicio && formatTime(dia.horaInicio)}${dia.horaInicio && dia.horaFin && ' - '}${dia.horaFin && formatTime(dia.horaFin)}</span></div>`
                    )}${dia.descripcion && (
                      __html`<p class="event-day-description">${dia.descripcion}</p>`
                    )}${isExpanded && hasClasses && (
                      __html`<div class="event-day-classes"><h4 class="event-day-classes-title"><i class="fas fa-list"></i>Clases del día</h4><div class="event-day-classes-list">${clases.map((clase, claseIndex) => (
                            __html`<div${__attr("data-key", clase.id || claseIndex)} class="event-day-class-item"><div class="event-day-class-header"><span class="event-day-class-order">${claseIndex + 1}</span><h5 class="event-day-class-title">${clase.tituloclaseevento || clase.titulo || 'Clase sin título'}</h5></div>${clase.descripcionbreve && (
                                __html`<p class="event-day-class-description">${clase.descripcionbreve}</p>`
                              )}${clase.descripcioncompleta && (
                                __html`<div class="event-day-class-full-description">${__raw(({ __html: cleanRichText(clase.descripcioncompleta) } || {}).__html)}</div>`
                              )}</div>`
                          ))}</div></div>`
                    )}</div>`
                );
              })}</div></div></section>`
      )}${event.formato === 'presencial' && (event.direccion || event.linkPresencial || event.linkpresencial) && (
        __html`<section class="event-detail-location"><div class="event-detail-container"><h2 class="event-detail-section-title"><i class="fas fa-map-marker-alt me-2"></i>Ubicación</h2><div class="event-detail-location-content">${event.direccion && (
                __html`<div class="event-location-address"><i class="fas fa-map-pin"></i><p>${event.direccion}</p></div>`
              )}${(event.direccion || event.linkPresencial || event.linkpresencial) && (
                __html`<div class="event-location-map"><iframe${__attr("src", (() => {
                      const linkPresencial = event.linkPresencial || event.linkpresencial;
                      
                      // Si hay linkPresencial, intentar extraer coordenadas
                      if (linkPresencial) {
                        // Intentar extraer coordenadas de la URL de Google Maps (formato @lat,lng)
                        const coordMatch = linkPresencial.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
                        if (coordMatch) {
                          const lat = coordMatch[1];
                          const lng = coordMatch[2];
                          // Usar embed de Google Maps con coordenadas
                          return `https://www.google.com/maps?q=${lat},${lng}&output=embed`;
                        }
                        
                        // Si la URL contiene "place", extraer el lugar
                        const placeMatch = linkPresencial.match(/place\/([^/@]+)/);
                        if (placeMatch) {
                          const place = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
                          return `https://www.google.com/maps?q=${encodeURIComponent(place)}&output=embed`;
                        }
                      }
                      
                      // Si hay dirección, usarla directamente
                      if (event.direccion) {
                        const encodedAddress = encodeURIComponent(event.direccion);
                        return `https://www.google.com/maps?q=${encodedAddress}&output=embed`;
                      }
                      
                      return '';
                    })())} width="100%" height="450"${__attr("style", { border: 0, borderRadius: '0.5rem' })} allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Ubicación del evento"></iframe></div>`
              )}${(event.linkPresencial || event.linkpresencial) && (
                __html`<a${__attr("href", event.linkPresencial || event.linkpresencial)} target="_blank" rel="noopener noreferrer" class="event-location-link"><i class="fas fa-external-link-alt"></i>Ver en Google Maps</a>`
              )}</div></div></section>`
      )}${event.formato === 'virtual' && (event.linkVirtual || event.linkvirtual) && (
        __html`<section class="event-detail-virtual"><div class="event-detail-container"><h2 class="event-detail-section-title"><i class="fas fa-video me-2"></i>Link Virtual</h2><div class="event-detail-virtual-content"><a${__attr("href", event.linkVirtual || event.linkvirtual)} target="_blank" rel="noopener noreferrer" class="event-virtual-link"><i class="fas fa-external-link-alt"></i>Acceder al evento virtual</a></div></div></section>`
      )}</div>`
  );
};

export default EventsDetallePage;

