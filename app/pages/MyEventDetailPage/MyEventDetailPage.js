import { html as __html, h as __h, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useLayoutEffect, useState } from '../../lib/runtime.js';
import { useParams, useNavigate } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';

import { logError } from '../../utils/logger.js';

const resolveImageUrl = (imagePath) => {
  if (!imagePath) return null;
  const clean = String(imagePath).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(clean)) return clean;
  const base = getApiBaseUrl();
  if (clean.startsWith('/')) return `${base}${clean}`;
  if (clean.startsWith('uploads/')) return `${base}/${clean}`;
  return `${base}/uploads/${clean}`;
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const formatTime = (timeString) => {
  if (!timeString) return '';
  // Si viene en formato HH:MM:SS, tomar solo HH:MM
  return timeString.substring(0, 5);
};

// Componente de calendario mini
const MiniCalendar = ({ eventDates, selectedDate, onDateSelect }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  // Obtener fechas del evento
  const dates = eventDates.map(d => {
    const dateStr = d.fecha || d;
    return new Date(dateStr + 'T00:00:00');
  }).filter(d => !isNaN(d.getTime()));
  
  const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
  const startDate = new Date(monthStart);
  startDate.setDate(startDate.getDate() - startDate.getDay());
  
  const days = [];
  const day = new Date(startDate);
  
  while (day <= monthEnd || days.length < 42) {
    days.push(new Date(day));
    day.setDate(day.getDate() + 1);
    if (days.length >= 42) break;
  }
  
  const isEventDate = (date) => {
    return dates.some(d => 
      d.getFullYear() === date.getFullYear() &&
      d.getMonth() === date.getMonth() &&
      d.getDate() === date.getDate()
    );
  };
  
  const isSelected = (date) => {
    if (!selectedDate) return false;
    return date.getFullYear() === selectedDate.getFullYear() &&
           date.getMonth() === selectedDate.getMonth() &&
           date.getDate() === selectedDate.getDate();
  };
  
  const isCurrentMonth = (date) => {
    return date.getMonth() === currentMonth.getMonth();
  };
  
  const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
                      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  
  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };
  
  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };
  
  return (
    __html`<div class="mini-calendar"><div class="mini-calendar-header"><button class="mini-calendar-nav"${__on("click", prevMonth)}><i class="fas fa-chevron-left"></i></button><h3 class="mini-calendar-month">${monthNames[currentMonth.getMonth()]} ${currentMonth.getFullYear()}</h3><button class="mini-calendar-nav"${__on("click", nextMonth)}><i class="fas fa-chevron-right"></i></button></div><div class="mini-calendar-weekdays">${dayNames.map(day => (
          __html`<div${__attr("data-key", day)} class="mini-calendar-weekday">${day}</div>`
        ))}</div><div class="mini-calendar-days">${days.map((date, idx) => {
          const eventDate = isEventDate(date);
          const selected = isSelected(date);
          const currentMonthDay = isCurrentMonth(date);
          
          return (
            __html`<button${__attr("data-key", idx)}${__attr("class", `mini-calendar-day ${!currentMonthDay ? 'other-month' : ''} ${eventDate ? 'has-event' : ''} ${selected ? 'selected' : ''}`)}${__on("click", () => currentMonthDay && onDateSelect(date))}${__attr("disabled", !currentMonthDay || !eventDate)}>${date.getDate()}</button>`
          );
        })}</div><div class="mini-calendar-legend"><div class="legend-item"><span class="legend-dot has-event"></span><span>Fechas del evento</span></div></div></div>`
  );
};

const MyEventDetailPage = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { user, token, isAuthenticated } = useAuth();
  const { notify } = useNotifications();
  
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);

  const resolvedEventId = parseInt(String(eventId ?? ''), 10);

  useLayoutEffect(() => {
    setEvent(null);
    setSelectedDate(null);
    setSelectedDay(null);
    setError(null);
    setLoading(true);
    window.scrollTo(0, 0);
  }, [eventId]);
  
  useEffect(() => {
    if (!isAuthenticated || !user || !token) {
      navigate('/login', { 
        state: { 
          from: `/my-events/${eventId}`,
          message: 'Debes iniciar sesión para ver los detalles del evento'
        } 
      });
      return;
    }
    
    fetchEventDetail();
  }, [eventId, isAuthenticated, user, token, navigate]);
  
  const fetchEventDetail = async () => {
    if (!token) return;

    if (!Number.isFinite(resolvedEventId) || resolvedEventId <= 0) {
      setError('Identificador de evento no válido');
      setLoading(false);
      setEvent(null);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(buildApiUrl(`/api/user/events/${resolvedEventId}`), {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.status === 401) {
        navigate('/login', { 
          state: { 
            from: `/my-events/${resolvedEventId}`,
            message: 'Tu sesión ha expirado'
          } 
        });
        return;
      }
      
      if (response.status === 403) {
        setError('No tienes acceso a este evento');
        return;
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al cargar evento (${response.status})`);
      }
      
      const data = await response.json();
      setEvent(data.event);
      
      // Seleccionar el primer día por defecto
      if (data.event.dias && data.event.dias.length > 0) {
        const firstDay = data.event.dias[0];
        const firstDate = new Date(firstDay.fecha + 'T00:00:00');
        setSelectedDate(firstDate);
        setSelectedDay(firstDay);
      }
    } catch (err) {
      logError('[MyEventDetailPage] Error cargando evento:', err);
      setError(err.message || 'Error al cargar los detalles del evento');
      notify({
        message: err.message || 'Error al cargar los detalles del evento',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };
  
  const handleDateSelect = (date) => {
    setSelectedDate(date);
    // Buscar el día correspondiente
    const day = event.dias.find(d => {
      const dayDate = new Date(d.fecha + 'T00:00:00');
      return dayDate.getFullYear() === date.getFullYear() &&
             dayDate.getMonth() === date.getMonth() &&
             dayDate.getDate() === date.getDate();
    });
    setSelectedDay(day || null);
  };
  
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text).then(() => {
      notify({
        message: `${label} copiado al portapapeles`,
        type: 'success',
      });
    }).catch(() => {
      notify({
        message: `Error al copiar ${label}`,
        type: 'error',
      });
    });
  };
  
  if (loading) {
    return (
      __html`<div class="my-event-detail-page"><div class="my-event-detail-container"><div class="my-event-detail-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div><p>Cargando detalles del evento...</p></div></div></div>`
    );
  }
  
  if (error || !event) {
    return (
      __html`<div class="my-event-detail-page"><div class="my-event-detail-container"><div class="my-event-detail-error"><i class="fas fa-exclamation-triangle"></i><h2>Error al cargar evento</h2><p>${error || 'Evento no encontrado'}</p><button class="btn btn-primary"${__on("click", () => navigate('/my-events'))}>Volver a Mis Eventos</button></div></div></div>`
    );
  }
  
  const imageUrl = resolveImageUrl(event.imagen);
  const isVirtual = event.formato === 'virtual';
  const isPresencial = event.formato === 'presencial';
  const eventDates = event.dias || event.diaseventos || [];
  
  return (
    __html`<div class="my-event-detail-page"><div class="my-event-detail-container"><div class="my-event-detail-header"><button class="btn-back"${__on("click", () => navigate('/my-events'))}><i class="fas fa-arrow-left"></i>Volver a Mis Eventos</button></div><div class="my-event-detail-hero">${imageUrl && (
            __html`<div class="my-event-detail-hero-image"><img${__attr("src", imageUrl)}${__attr("alt", event.titulo)}><div class="my-event-detail-hero-overlay"><div class="my-event-detail-badge">${isVirtual ? (
                    __html`<span class="badge-virtual"><i class="fas fa-video"></i> Virtual</span>`
                  ) : (
                    __html`<span class="badge-presencial"><i class="fas fa-map-marker-alt"></i> Presencial</span>`
                  )}</div></div></div>`
          )}<div class="my-event-detail-hero-content"><h1 class="my-event-detail-title">${event.titulo}</h1>${event.descripcionBreve && (
              __html`<p class="my-event-detail-subtitle">${event.descripcionBreve}</p>`
            )}${event.acquiredAt && (
              __html`<div class="my-event-detail-meta"><i class="fas fa-calendar-check"></i><span>Adquirido: ${formatDate(event.acquiredAt)}</span></div>`
            )}</div></div><div class="my-event-detail-main-grid"><div class="my-event-detail-calendar-section"><h2 class="section-title"><i class="fas fa-calendar-alt"></i>Calendario del Evento</h2>${__h(MiniCalendar, {eventDates: eventDates, selectedDate: selectedDate, onDateSelect: handleDateSelect})}</div><div class="my-event-detail-days-section"><h2 class="section-title"><i class="fas fa-calendar-day"></i>Días del Evento</h2>${eventDates.length > 0 ? (
              __html`<div class="event-days-list">${eventDates.map((day, idx) => {
                  const dayDate = new Date((day.fecha || day) + 'T00:00:00');
                  const isSelected = selectedDay && (
                    (selectedDay.fecha || selectedDay) === (day.fecha || day)
                  );
                  
                  return (
                    __html`<div${__attr("data-key", idx)}${__attr("class", `event-day-card ${isSelected ? 'selected' : ''}`)}${__on("click", () => {
                        setSelectedDate(dayDate);
                        setSelectedDay(day);
                      })}><div class="event-day-header"><div class="event-day-date"><i class="fas fa-calendar"></i><div><strong>${formatDate(day.fecha || day)}</strong>${(day.horaInicio || day.horaInicio) && (
                              __html`<span class="event-day-time">${formatTime(day.horaInicio || day.horaInicio)}${day.horaFin && ` - ${formatTime(day.horaFin)}`}</span>`
                            )}</div></div>${isSelected && (
                          __html`<i class="fas fa-check-circle selected-indicator"></i>`
                        )}</div>${day.titulo && (
                        __html`<h3 class="event-day-title">${day.titulo}</h3>`
                      )}${day.descripcion && (
                        __html`<p class="event-day-description">${day.descripcion}</p>`
                      )}</div>`
                  );
                })}</div>`
            ) : (
              __html`<div class="empty-state"><i class="fas fa-calendar-times"></i><p>No hay días programados para este evento</p></div>`
            )}</div></div><div class="my-event-detail-access-section"><h2 class="section-title"><i class="fas fa-key"></i>Información de Acceso</h2><div class="access-info-grid">${isPresencial && event.codigo && (
              __html`<div class="access-info-card"><div class="access-info-header"><label><i class="fas fa-ticket-alt"></i>Código de Acceso</label><button class="btn-copy"${__on("click", () => copyToClipboard(event.codigo.code, 'Código'))} title="Copiar código"><i class="fas fa-copy"></i></button></div><div class="access-info-value"><code>${event.codigo.code}</code>${event.codigo.status === 'used' && (
                    __html`<span class="status-badge used"><i class="fas fa-check-circle"></i> Usado</span>`
                  )}</div>${event.codigo.assignedAt && (
                  __html`<small class="access-info-meta">Asignado: ${formatDate(event.codigo.assignedAt)}</small>`
                )}</div>`
            )}${isVirtual && event.linkVirtual && (
              __html`<div class="access-info-card"><div class="access-info-header"><label><i class="fas fa-link"></i>Link de Acceso Virtual</label><button class="btn-copy"${__on("click", () => copyToClipboard(event.linkVirtual, 'Link'))} title="Copiar link"><i class="fas fa-copy"></i></button></div><a${__attr("href", event.linkVirtual)} target="_blank" rel="noopener noreferrer" class="access-info-link"><i class="fas fa-external-link-alt"></i>Acceder al Evento Virtual</a></div>`
            )}${isPresencial && event.direccion && (
              __html`<div class="access-info-card"><div class="access-info-header"><label><i class="fas fa-map-marker-alt"></i>Dirección</label></div><p class="access-info-address">${event.direccion}</p>${event.linkPresencial && (
                  __html`<a${__attr("href", event.linkPresencial)} target="_blank" rel="noopener noreferrer" class="btn btn-outline-primary btn-sm"><i class="fas fa-map"></i>Ver en Google Maps</a>`
                )}</div>`
            )}</div></div>${event.clases && event.clases.length > 0 && (
          __html`<div class="my-event-detail-classes-section"><h2 class="section-title"><i class="fas fa-chalkboard-teacher"></i>Clases del Evento</h2><div class="event-classes-grid">${event.clases.map((clase, idx) => (
                __html`<div${__attr("data-key", idx)} class="event-class-card"><div class="event-class-header"><h3 class="event-class-title"><i class="fas fa-play-circle"></i>${clase.tituloclaseevento || `Clase ${idx + 1}`}</h3>${clase.diaclase && (
                      __html`<span class="event-class-day">${clase.diaclase}</span>`
                    )}</div>${clase.descripcionbreve && (
                    __html`<p class="event-class-description">${clase.descripcionbreve}</p>`
                  )}${clase.descripcioncompleta && (
                    __html`<p class="event-class-full-description">${clase.descripcioncompleta}</p>`
                  )}</div>`
              ))}</div></div>`
        )}${event.descripcionCompleta && (
          __html`<div class="my-event-detail-description-section"><h2 class="section-title"><i class="fas fa-info-circle"></i>Descripción Completa</h2><div class="description-content"><p>${event.descripcionCompleta}</p></div></div>`
        )}</div></div>`
  );
};

export default MyEventDetailPage;

