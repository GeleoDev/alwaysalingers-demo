import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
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

const MyEventsPage = () => {
  const { user, token, isAuthenticated } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();
  
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !user || !token) {
      log('⚠️ Usuario no autenticado, redirigiendo a login...');
      navigate('/login', { 
        state: { 
          from: '/my-events',
          message: 'Debes iniciar sesión para ver tus eventos'
        } 
      });
      return;
    }

    fetchUserEvents();
  }, [isAuthenticated, user, token, navigate]);

  const fetchUserEvents = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('/api/user/events'), {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        navigate('/login', { 
          state: { 
            from: '/my-events',
            message: 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente'
          } 
        });
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al cargar eventos (${response.status})`);
      }

      const data = await response.json();
      setEvents(data.eventos || []);
    } catch (err) {
      logError('[MyEventsPage] Error cargando eventos:', err);
      setError(err.message || 'Error al cargar tus eventos');
      notify({
        message: err.message || 'Error al cargar tus eventos',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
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

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      __html`<div class="my-events-page"><div class="my-events-container"><div class="my-events-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div><p>Cargando tus eventos...</p></div></div></div>`
    );
  }

  if (error) {
    return (
      __html`<div class="my-events-page"><div class="my-events-container"><div class="my-events-error"><i class="fas fa-exclamation-triangle"></i><h2>Error al cargar eventos</h2><p>${error}</p><button class="btn btn-primary"${__on("click", fetchUserEvents)}>Reintentar</button></div></div></div>`
    );
  }

  if (events.length === 0) {
    return (
      __html`<div class="my-events-page"><div class="my-events-container"><div class="my-events-header"><h1><i class="fas fa-calendar-alt"></i>Mis Eventos</h1></div><div class="my-events-empty"><div class="my-events-empty-icon"><i class="fas fa-calendar-times"></i></div><h2>Aún no tienes eventos</h2><p>Explora nuestro catálogo y encuentra eventos que te interesen.</p><button class="btn btn-primary btn-lg"${__on("click", () => navigate('/events'))}><i class="fas fa-calendar-check"></i>Ver Catálogo de Eventos</button></div></div></div>`
    );
  }

  return (
    __html`<div class="my-events-page"><div class="my-events-container"><div class="my-events-header"><h1><i class="fas fa-calendar-alt"></i>Mis Eventos</h1><p class="my-events-subtitle">Gestiona tus eventos y accede a tus códigos y links</p></div><div class="my-events-events-wrapper"><div class="my-events-grid">${events.map((event) => {
            const detailRouteId = event.eventId ?? event.id;
            const imageUrl = resolveImageUrl(event.imagen);
            const isVirtual = event.formato === 'virtual';
            const isPresencial = event.formato === 'presencial';
            const hasCodes = event.codigos && event.codigos.length > 0;
            const primaryCode = hasCodes ? event.codigos[0] : null;

            return (
              __html`<div${__attr("data-key", `${event.eventId ?? event.id}-${event.id}`)} class="my-events-card"><div class="my-events-card-image">${imageUrl ? (
                    __html`<img${__attr("src", imageUrl)}${__attr("alt", event.titulo)}>`
                  ) : (
                    __html`<div class="my-events-card-placeholder"><i class="fas fa-calendar-alt"></i></div>`
                  )}<div class="my-events-card-badge">${isVirtual ? (
                      __html`<span class="badge-virtual"><i class="fas fa-video"></i> Virtual</span>`
                    ) : (
                      __html`<span class="badge-presencial"><i class="fas fa-map-marker-alt"></i> Presencial</span>`
                    )}</div></div><div class="my-events-card-content"><h3 class="my-events-card-title">${event.titulo}</h3>${event.descripcionBreve && (
                    __html`<p class="my-events-card-description">${event.descripcionBreve}</p>`
                  )}${event.acquiredAt && (
                    __html`<div class="my-events-card-meta"><i class="fas fa-calendar-check"></i><span>Adquirido: ${formatDate(event.acquiredAt)}</span></div>`
                  )}${isPresencial && hasCodes && primaryCode && (
                    __html`<div class="my-events-card-code"><div class="my-events-code-header"><label><i class="fas fa-ticket-alt"></i>Código de Acceso</label><button class="btn-copy-code"${__on("click", () => copyToClipboard(primaryCode.code, 'Código'))} title="Copiar código"><i class="fas fa-copy"></i></button></div><div class="my-events-code-value"><code>${primaryCode.code}</code>${primaryCode.status === 'used' && (
                          __html`<span class="code-status-used"><i class="fas fa-check-circle"></i> Usado</span>`
                        )}</div>${primaryCode.assignedAt && (
                        __html`<small class="my-events-code-date">Asignado: ${formatDate(primaryCode.assignedAt)}</small>`
                      )}</div>`
                  )}${isVirtual && event.linkVirtual && (
                    __html`<div class="my-events-card-link"><div class="my-events-link-header"><label><i class="fas fa-link"></i>Link de Acceso Virtual</label><button class="btn-copy-link"${__on("click", () => copyToClipboard(event.linkVirtual, 'Link'))} title="Copiar link"><i class="fas fa-copy"></i></button></div><a${__attr("href", event.linkVirtual)} target="_blank" rel="noopener noreferrer" class="my-events-link-value"><i class="fas fa-external-link-alt"></i>Acceder al Evento</a></div>`
                  )}${isPresencial && event.direccion && (
                    __html`<div class="my-events-card-address"><label><i class="fas fa-map-marker-alt"></i>Dirección</label><p class="my-events-address-value">${event.direccion}</p>${event.linkPresencial && (
                        __html`<a${__attr("href", event.linkPresencial)} target="_blank" rel="noopener noreferrer" class="btn btn-outline-primary btn-sm"><i class="fas fa-map"></i>Ver en Google Maps</a>`
                      )}</div>`
                  )}${event.diaseventos && Array.isArray(event.diaseventos) && event.diaseventos.length > 0 && (
                    __html`<div class="my-events-card-dates"><label><i class="fas fa-calendar-day"></i>Fechas del Evento</label><ul class="my-events-dates-list">${event.diaseventos.slice(0, 3).map((dia, idx) => (
                          __html`<li${__attr("data-key", idx)}><i class="fas fa-calendar"></i>${dia.fecha && formatDate(dia.fecha)}${dia.titulo && ` - ${dia.titulo}`}${dia.horaInicio && ` (${dia.horaInicio})`}</li>`
                        ))}${event.diaseventos.length > 3 && (
                          __html`<li class="more-dates">+${event.diaseventos.length - 3} fecha(s) más</li>`
                        )}</ul></div>`
                  )}${detailRouteId != null ? (
                    __h(Link, {className: "my-events-card-cta", to: `/my-events/${detailRouteId}`, children: __lazy(() => __html`<i class="fas fa-arrow-right" aria-hidden></i>Ver detalles del evento`)})
                  ) : (
                    __html`<span class="my-events-card-cta my-events-card-cta--disabled"><i class="fas fa-arrow-right" aria-hidden></i>Ver detalles del evento</span>`
                  )}</div></div>`
            );
          })}</div></div></div></div>`
  );
};

export default MyEventsPage;

