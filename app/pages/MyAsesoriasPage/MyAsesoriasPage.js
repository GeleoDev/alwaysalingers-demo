import { html as __html, h as __h, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';

import { logError } from '../../utils/logger.js';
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

const formatDateTime = (dateString) => {
  if (!dateString) return 'Fecha por definir';
  const date = new Date(dateString);
  return date.toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getStatusBadge = (asesoria) => {
  const now = new Date();
  const startTime = asesoria.start_time ? new Date(asesoria.start_time) : null;
  const endTime = asesoria.end_time ? new Date(asesoria.end_time) : null;

  if (!startTime) {
    return { label: 'Pendiente', variant: 'pending', color: '#f59e0b' };
  }

  if (endTime && endTime < now) {
    return { label: 'Finalizada', variant: 'completed', color: '#10b981' };
  }

  if (startTime <= now && endTime && endTime >= now) {
    return { label: 'En curso', variant: 'active', color: '#3b82f6' };
  }

  if (startTime > now) {
    return { label: 'Programada', variant: 'scheduled', color: '#8b5cf6' };
  }

  return { label: 'Pendiente', variant: 'pending', color: '#f59e0b' };
};

const AsesoriaCard = ({ asesoria }) => {
  const profesor = asesoria.profesor || {};
  const profesorNombre = `${profesor.Nombre || ''} ${profesor.apellido || ''}`.trim() || 'Profesor';
  const profesorFoto = resolveImageUrl(profesor.Foto);
  const especialidad = profesor.Especialidad || 'Sin especialidad';
  const status = getStatusBadge(asesoria);

  return (
    __html`<div class="my-asesoria-card"><div class="my-asesoria-card-header">${profesorFoto ? (
          __html`<img${__attr("src", profesorFoto)}${__attr("alt", profesorNombre)} class="my-asesoria-profesor-img">`
        ) : (
          __html`<div class="my-asesoria-profesor-placeholder"><i class="bi-person-circle"></i></div>`
        )}<div class="my-asesoria-profesor-info"><h3 class="my-asesoria-profesor-name">${profesorNombre}</h3><p class="my-asesoria-profesor-especialidad">${especialidad}</p></div><div class="my-asesoria-status-badge"${__attr("style", { backgroundColor: `${status.color}20`, color: status.color, borderColor: status.color })}>${status.label}</div></div><div class="my-asesoria-card-body"><div class="my-asesoria-time-info"><div class="my-asesoria-time-item"><i class="bi-calendar-event"${__attr("style", { color: '#10b981' })}></i><div><strong>Inicio:</strong><span>${formatDateTime(asesoria.start_time)}</span></div></div>${asesoria.end_time && (
            __html`<div class="my-asesoria-time-item"><i class="bi-calendar-x"${__attr("style", { color: '#ef4444' })}></i><div><strong>Fin:</strong><span>${formatDateTime(asesoria.end_time)}</span></div></div>`
          )}</div>${asesoria.text && (
          __html`<div class="my-asesoria-description"><p>${asesoria.text}</p></div>`
        )}${asesoria.Zoom && (
          __html`<div class="my-asesoria-zoom"><i class="bi-camera-video"></i><div><strong>Vía Zoom:</strong><a${__attr("href", asesoria.Zoom)} target="_blank" rel="noopener noreferrer">${asesoria.Zoom}</a></div></div>`
        )}<div class="my-asesoria-price"><span class="my-asesoria-price-label">Precio pagado:</span><span class="my-asesoria-price-value">${formatARS(parseFloat(asesoria.Precio || 0))}</span></div></div></div>`
  );
};

const MyAsesoriasPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { notify } = useNotifications();
  const [asesorias, setAsesorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, scheduled, active, completed

  useEffect(() => {
    if (!user || !token) {
      navigate('/login', { state: { from: '/my-asesorias' } });
      return;
    }
    fetchAsesorias();
  }, [user, token, navigate]);

  const fetchAsesorias = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        buildApiUrl(`/api/asesorias?usuario_id=${user.id}`),
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (!response.ok) throw new Error('Error al cargar asesorías');
      const data = await response.json();
      setAsesorias(data.asesorias || []);
    } catch (error) {
      logError('[MyAsesoriasPage] Error fetching asesorías:', error);
      notify({ message: 'Error al cargar asesorías', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const filteredAsesorias = asesorias.filter(asesoria => {
    if (filter === 'all') return true;
    const status = getStatusBadge(asesoria);
    return status.variant === filter;
  });

  const stats = {
    total: asesorias.length,
    scheduled: asesorias.filter(a => getStatusBadge(a).variant === 'scheduled').length,
    active: asesorias.filter(a => getStatusBadge(a).variant === 'active').length,
    completed: asesorias.filter(a => getStatusBadge(a).variant === 'completed').length
  };

  return (
    __html`<div class="my-asesorias-page"><div class="my-asesorias-hero"><div class="my-asesorias-hero-content"><h1 class="my-asesorias-title">Mis Asesorías</h1><p class="my-asesorias-subtitle">Gestiona y visualiza todas tus asesorías contratadas</p></div></div><div class="my-asesorias-stats"><div class="my-asesorias-stats-container"><div class="my-asesorias-stat-card"><div class="my-asesorias-stat-icon"${__attr("style", { backgroundColor: '#e0f2fe', color: '#0ea5e9' })}><i class="bi-calendar-check"></i></div><div class="my-asesorias-stat-content"><div class="my-asesorias-stat-value">${stats.total}</div><div class="my-asesorias-stat-label">Total</div></div></div><div class="my-asesorias-stat-card"><div class="my-asesorias-stat-icon"${__attr("style", { backgroundColor: '#f3e8ff', color: '#8b5cf6' })}><i class="bi-calendar-event"></i></div><div class="my-asesorias-stat-content"><div class="my-asesorias-stat-value">${stats.scheduled}</div><div class="my-asesorias-stat-label">Programadas</div></div></div><div class="my-asesorias-stat-card"><div class="my-asesorias-stat-icon"${__attr("style", { backgroundColor: '#dbeafe', color: '#3b82f6' })}><i class="bi-play-circle"></i></div><div class="my-asesorias-stat-content"><div class="my-asesorias-stat-value">${stats.active}</div><div class="my-asesorias-stat-label">En curso</div></div></div><div class="my-asesorias-stat-card"><div class="my-asesorias-stat-icon"${__attr("style", { backgroundColor: '#d1fae5', color: '#10b981' })}><i class="bi-check-circle"></i></div><div class="my-asesorias-stat-content"><div class="my-asesorias-stat-value">${stats.completed}</div><div class="my-asesorias-stat-label">Finalizadas</div></div></div></div></div><div class="my-asesorias-filters"><div class="my-asesorias-filters-container"><button${__attr("class", `my-asesorias-filter-btn ${filter === 'all' ? 'active' : ''}`)}${__on("click", () => setFilter('all'))}>Todas</button><button${__attr("class", `my-asesorias-filter-btn ${filter === 'scheduled' ? 'active' : ''}`)}${__on("click", () => setFilter('scheduled'))}>Programadas</button><button${__attr("class", `my-asesorias-filter-btn ${filter === 'active' ? 'active' : ''}`)}${__on("click", () => setFilter('active'))}>En curso</button><button${__attr("class", `my-asesorias-filter-btn ${filter === 'completed' ? 'active' : ''}`)}${__on("click", () => setFilter('completed'))}>Finalizadas</button></div></div><div class="my-asesorias-content"><div class="my-asesorias-container">${loading ? (
            __html`<div class="my-asesorias-loading"><div class="my-asesorias-spinner"></div><p>Cargando asesorías...</p></div>`
          ) : filteredAsesorias.length === 0 ? (
            __html`<div class="my-asesorias-empty"><i class="bi-calendar-x"></i><h3>${asesorias.length === 0 
                  ? 'No tienes asesorías contratadas'
                  : `No hay asesorías ${filter === 'all' ? '' : filter === 'scheduled' ? 'programadas' : filter === 'active' ? 'en curso' : 'finalizadas'}`}</h3><p>${asesorias.length === 0
                  ? 'Cuando contrates una asesoría, aparecerá aquí.'
                  : 'Intenta cambiar el filtro para ver más resultados.'}</p>${asesorias.length === 0 && (
                __html`<button class="my-asesorias-browse-btn"${__on("click", () => navigate('/shop/asesorias'))}><i class="bi-search"></i>Explorar Asesorías</button>`
              )}</div>`
          ) : (
            __html`<div class="my-asesorias-grid">${filteredAsesorias.map((asesoria) => (
                __h(AsesoriaCard, {asesoria: asesoria}, asesoria.id)
              ))}</div>`
          )}</div></div></div>`
  );
};

export default MyAsesoriasPage;


