import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, ref as __ref, on as __on } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { useCart } from '../../context/CartContext.js';
import { Chart as Chart } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Card,
  Form,
  Spinner,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';


import useAdminGuard from '../../hooks/useAdminGuard.js';
import { formatARS } from '../../utils/currency.js';

const PERIOD_OPTIONS = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
];

const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52"><rect width="52" height="52" rx="12" ry="12" fill="%23e5e7eb"/></svg>';

/** Debe coincidir con ADMIN_TEST_PAYMENT_CART_ID en el servidor (checkout). */
const ADMIN_TEST_PAYMENT_CART_ID = 'admin-test-payment-custom';
const ADMIN_TEST_PAYMENT_PRICE_ARS = 1000;

const parseMaybeJSON = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string') return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const resolveImageUrl = (source) => {
  if (!source) return PLACEHOLDER_IMG;
  const base = getApiBaseUrl();
  const normalised = String(source).replace(/\\/g, '/').replace(/["'<>]/g, '');
  if (/^https?:\/\//i.test(normalised)) return normalised;
  if (normalised.startsWith('/')) return `${base}${normalised}`;
  if (normalised.startsWith('uploads/')) return `${base}/${normalised}`;
  if (normalised.startsWith('items/images/')) return `${base}/uploads/${normalised}`;
  if (normalised.startsWith('heroes/')) return `${base}/uploads/${normalised}`;
  return `${base}/uploads/items/images/${normalised}`;
};

/** Slides persistidos o legado img/video (misma lógica que en HeroSection). */
const parseHeroSlides = (hero) => {
  if (!hero) return [];
  let raw = hero.slides;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .filter((s) => s && (s.type === 'image' || s.type === 'video') && s.url)
      .map((s) => ({ type: s.type, url: s.url }));
  }
  const mediaType = hero.media_type || 'image';
  if (mediaType === 'video' && hero.video) return [{ type: 'video', url: hero.video }];
  if (hero.img) return [{ type: 'image', url: hero.img }];
  return [];
};

const newHeroSlideRow = () => ({
  key: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
  type: 'image',
  url: '',
  file: null,
  preview: null,
});

const formatChartTickLabel = (text, maxLen = 26) => {
  const s = String(text || '').trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 1))}…`;
};

const fitCategoryAxisWidth = (axis) => {
  const chart = axis.chart;
  const labels = chart.data.labels || [];
  const tickFont = axis.options.ticks?.font;
  const size = typeof tickFont === 'object' && tickFont?.size ? tickFont.size : 10;
  const ctx = chart.ctx;
  ctx.save();
  ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const widest = labels.reduce((max, label) => {
    const w = ctx.measureText(String(label)).width;
    return Math.max(max, w);
  }, 0);
  ctx.restore();
  axis.width = Math.min(Math.ceil(widest) + 16, chart.width * 0.48);
};

const createHorizontalBarOptions = (fullLabels) => ({
  indexAxis: 'y',
  responsive: true,
  maintainAspectRatio: false,
  layout: { padding: { left: 4, right: 10, top: 6, bottom: 6 } },
  animation: {
    duration: 650,
    easing: 'easeOutQuart',
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      padding: 12,
      cornerRadius: 10,
      titleFont: { size: 13, weight: '600' },
      bodyFont: { size: 13 },
      displayColors: false,
      callbacks: {
        title(tooltipItems) {
          const idx = tooltipItems[0]?.dataIndex;
          return fullLabels[idx] ?? tooltipItems[0]?.label ?? '';
        },
      },
    },
  },
  scales: {
    x: {
      beginAtZero: true,
      grid: { color: 'rgba(148, 163, 184, 0.22)', drawBorder: false },
      ticks: { font: { size: 10 }, color: '#64748b', maxTicksLimit: 6 },
    },
    y: {
      grid: { display: false, drawBorder: false },
      ticks: {
        autoSkip: false,
        font: { size: 10 },
        color: '#334155',
        padding: 6,
      },
      afterFit: fitCategoryAxisWidth,
    },
  },
});

/** Chart.js + ResizeObserver: evita el error de Chrome si resize/update coinciden con el layout. */
const scheduleChartResize = (chart) => {
  if (!chart) return;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      try {
        chart.resize();
      } catch {
        /* instancia ya destruida */
      }
    });
  });
};

const ChartSection = ({ title, titleIcon, canvasId, chartRef, isEmpty, emptyMessage, barTone = 'blue' }) => {
  const toneClass = barTone === 'green' ? 'AD-chart-card--green' : 'AD-chart-card--blue';
  return (
    __h(Card, {className: `AD-card AD-chart-card ${toneClass} h-100`, children: __lazy(() => __html`${__h(Card.Header, {className: "AD-card-header", children: __lazy(() => __html`<h3 class="AD-card-title">${titleIcon ? __html`<i${__attr("class", `bi ${titleIcon} AD-card-title-icon`)} aria-hidden></i>` : null}${title}</h3>`)})}${__h(Card.Body, {className: "AD-card-body", children: __lazy(() => __html`<div class="AD-chart-wrapper">${isEmpty ? (
            __html`<div class="AD-chart-placeholder"><div class="AD-chart-placeholder-icon" aria-hidden><i class="bi bi-bar-chart-line"></i></div><p class="AD-chart-placeholder-text">${emptyMessage}</p></div>`
          ) : (
            __html`<canvas${__attr("data-key", canvasId)}${__ref(chartRef)}${__attr("id", canvasId)}></canvas>`
          )}</div>`)})}`)})
  );
};

const AdminDashboardInner = () => {
  const { user, token } = useAdminGuard();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { notify } = useAdminNotifications();
  const [period, setPeriod] = useState('month');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    buyers: 0,
  });
  const [topItems, setTopItems] = useState([]);
  const [topCourses, setTopCourses] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [heroesLoading, setHeroesLoading] = useState(false);
  const [isHeroesCollapsed, setIsHeroesCollapsed] = useState(false);
  const [showHeroModal, setShowHeroModal] = useState(false);
  const [editingHero, setEditingHero] = useState(null);
  const [heroForm, setHeroForm] = useState({ textbuttom: '', urlbuttom: '' });
  const [heroSlideRows, setHeroSlideRows] = useState(() => [newHeroSlideRow()]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const itemsChartRef = useRef(null);
  const coursesChartRef = useRef(null);
  const charts = useRef({ items: null, courses: null });
  const dashboardGridRef = useRef(null);

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  const fetchJson = useCallback(
    async (endpoint) => {
      const response = await fetch(buildApiUrl(endpoint), {
        headers: authHeaders,
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Error ${response.status}: ${errorText || response.statusText}`);
      }
      return response.json();
    },
    [authHeaders],
  );

  // Verificar si el usuario tiene el permiso para ver estadísticas (PANEL_ADMIN: 741258)
  const hasStatsPermission = useMemo(() => {
    if (!user) return false;
    return hasPermission(user, PERMISSION_IDS.PANEL_ADMIN);
  }, [user]);

  // Verificar si el usuario tiene el permiso Editor Principal
  const hasEditorPrincipalPermission = useMemo(() => {
    if (!user) return false;
    return hasPermission(user, PERMISSION_IDS.EDITOR_PRINCIPAL);
  }, [user]);

  const loadData = useCallback(async () => {
    if (!token || !hasStatsPermission) return;
    setLoading(true);

    try {
      const [itemsResponse, coursesResponse, recentResponse, usersResponse] = await Promise.all([
        fetchJson(`/api/dashboard/stats/top-items?period=${period}&limit=8`),
        fetchJson(`/api/dashboard/stats/top-courses?period=${period}&limit=8`),
        fetchJson('/api/dashboard/stats/recent-item-orders?limit=8'),
        fetchJson('/api/user/list'),
      ]);

      setTopItems(itemsResponse.items || []);
      setTopCourses(coursesResponse.courses || []);
      const orders = (recentResponse.orders || []).map((order) => {
        const images = parseMaybeJSON(order.ImagenesItems);
        const imageUrl = resolveImageUrl(images[0]);
        return {
          id: order.orderId,
          name: order.itemName,
          quantity: order.quantity,
          unitPrice: Number(order.unitPrice || 0),
          createdAt: order.createdAt,
          imageUrl,
        };
      });
      setRecentOrders(orders);

      const totalUsers = usersResponse.users?.length || 0;
      // Contar usuarios con compras basándose en órdenes reales
      const buyers = (usersResponse.users || []).filter((user) => {
        // Verificar si tiene compras (campo compras o hasPurchases o totalOrders)
        if (user.hasPurchases) return true;
        if (user.totalOrders && user.totalOrders > 0) return true;
        if (user.compras) {
          if (Array.isArray(user.compras)) return user.compras.length > 0;
          try {
            const purchases = typeof user.compras === 'string' ? JSON.parse(user.compras) : user.compras;
            return Array.isArray(purchases) && purchases.length > 0;
          } catch {
            return Boolean(user.compras);
          }
        }
        return false;
      }).length;

      setStats({ totalUsers, buyers });
    } catch (err) {
      console.error('[AdminDashboard] Error loading data', err);
      notify({
        title: 'Error al cargar datos',
        message: 'Ocurrió un problema obteniendo la información del dashboard.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [fetchJson, notify, period, token, hasStatsPermission]);

  useEffect(() => {
    if (hasStatsPermission) {
      loadData();
    }
  }, [loadData, hasStatsPermission]);

  // Cargar heroes si tiene permiso
  const loadHeroes = useCallback(async () => {
    if (!token || !hasEditorPrincipalPermission) return;
    setHeroesLoading(true);
    try {
      const response = await fetchJson('/api/heroes/admin');
      setHeroes(response.heroes || []);
    } catch (err) {
      console.error('[AdminDashboard] Error loading heroes', err);
      notify({
        title: 'Error al cargar heroes',
        message: 'Ocurrió un problema obteniendo los heroes.',
        variant: 'error',
      });
    } finally {
      setHeroesLoading(false);
    }
  }, [fetchJson, notify, token, hasEditorPrincipalPermission]);

  useEffect(() => {
    if (hasEditorPrincipalPermission) {
      loadHeroes();
    }
  }, [loadHeroes, hasEditorPrincipalPermission]);

  // Función para subir imagen
  const handleImageUpload = async (file) => {
    if (!file) return null;
    
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('heroImage', file);
      
      const response = await fetch(buildApiUrl('/api/heroes/upload-image'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al subir imagen');
      }
      
      const data = await response.json();
      return data.url;
    } catch (err) {
      console.error('[AdminDashboard] Error uploading image', err);
      notify({
        title: 'Error al subir imagen',
        message: err.message || 'Ocurrió un problema al subir la imagen.',
        variant: 'error',
      });
      return null;
    } finally {
      setUploadingImage(false);
    }
  };

  // Función para subir video
  const handleVideoUpload = async (file) => {
    if (!file) return null;
    
    setUploadingVideo(true);
    try {
      const formData = new FormData();
      formData.append('heroVideo', file);
      
      let response;
      try {
        response = await fetch(buildApiUrl('/api/heroes/upload-video'), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });
      } catch (networkErr) {
        throw new Error(
          'No se pudo conectar con la API. Si ves error de CORS y 413, el proxy (Nginx) está rechazando el archivo por tamaño. ' +
          'En el servidor donde está la API, configura client_max_body_size 250M en Nginx para el location que hace proxy a la API.'
        );
      }
      
      if (!response.ok) {
        let message = 'Error al subir video';
        const isOpaqueOrNoCors = response.type === 'opaque' || response.status === 0;
        if (isOpaqueOrNoCors) {
          message = 'El servidor rechazó el archivo por tamaño (413) o no envió CORS. En el servidor de api.alwaysaligners.com, en el bloque server { ... } que tiene server_name api.alwaysaligners.com, añade: client_max_body_size 250M; y ejecuta: sudo nginx -t && sudo systemctl reload nginx';
        } else if (response.status === 413) {
          message = 'El video es demasiado grande o Nginx rechaza el tamaño. En el servidor de la API (api.alwaysaligners.com), en el bloque de ese dominio, añade client_max_body_size 250M; y reinicia Nginx.';
        } else {
          try {
            const errorData = await response.json();
            message = errorData.error || errorData.message || message;
          } catch (_) {}
        }
        throw new Error(message);
      }
      
      const data = await response.json();
      return data.url;
    } catch (err) {
      console.error('[AdminDashboard] Error uploading video', err);
      notify({
        title: 'Error al subir video',
        message: err.message || 'Ocurrió un problema al subir el video.',
        variant: 'error',
      });
      return null;
    } finally {
      setUploadingVideo(false);
    }
  };

  const resolveSlideRowsToPayload = async (rows) => {
    const out = [];
    for (const row of rows) {
      let url = String(row.url || '').trim();
      if (row.file) {
        if (row.type === 'video') {
          const uploaded = await handleVideoUpload(row.file);
          if (!uploaded) return null;
          url = uploaded;
        } else {
          const uploaded = await handleImageUpload(row.file);
          if (!uploaded) return null;
          url = uploaded;
        }
      }
      if (url) out.push({ type: row.type, url });
    }
    return out;
  };

  const handleHeroSlideFileChange = (index, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const row = heroSlideRows[index];
    if (row.type === 'video' && !String(file.type || '').startsWith('video/')) {
      notify({
        title: 'Archivo inválido',
        message: 'Seleccioná un archivo de video.',
        variant: 'warning',
      });
      return;
    }
    if (row.type === 'image' && !String(file.type || '').startsWith('image/')) {
      notify({
        title: 'Archivo inválido',
        message: 'Seleccioná una imagen.',
        variant: 'warning',
      });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setHeroSlideRows((rows) =>
        rows.map((r, i) => (i === index ? { ...r, file, preview: reader.result } : r)),
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleHeroSlideTypeChange = (index, type) => {
    setHeroSlideRows((rows) =>
      rows.map((r, i) => (i === index ? { ...r, type, file: null, preview: null } : r)),
    );
  };

  const handleHeroSlideRemove = (index) => {
    setHeroSlideRows((rows) => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== index)));
  };

  const addHeroSlideRow = () => {
    setHeroSlideRows((rows) => [...rows, newHeroSlideRow()]);
  };

  const moveHeroSlide = (index, delta) => {
    setHeroSlideRows((rows) => {
      const j = index + delta;
      if (j < 0 || j >= rows.length) return rows;
      const copy = [...rows];
      const tmp = copy[index];
      copy[index] = copy[j];
      copy[j] = tmp;
      return copy;
    });
  };

  // Funciones para gestionar heroes
  const handleCreateHero = async () => {
    if (!heroForm.textbuttom || !heroForm.urlbuttom) {
      notify({
        title: 'Campos requeridos',
        message: 'El texto del botón y la URL son obligatorios.',
        variant: 'warning',
      });
      return;
    }
    try {
      setHeroesLoading(true);

      const slidesPayload = await resolveSlideRowsToPayload(heroSlideRows);
      if (slidesPayload === null) {
        setHeroesLoading(false);
        return;
      }
      if (!slidesPayload.length) {
        notify({
          title: 'Medios requeridos',
          message: 'Agregá al menos un slide con imagen o video (archivo o URL ya guardada).',
          variant: 'warning',
        });
        setHeroesLoading(false);
        return;
      }

      const response = await fetch(buildApiUrl('/api/heroes'), {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          textbuttom: heroForm.textbuttom,
          urlbuttom: heroForm.urlbuttom,
          slides: slidesPayload,
        }),
      });
      if (!response.ok) throw new Error('Error al crear hero');
      await loadHeroes();
      setShowHeroModal(false);
      setHeroForm({ textbuttom: '', urlbuttom: '' });
      setHeroSlideRows([newHeroSlideRow()]);
      notify({
        title: 'Hero creado',
        message: 'El hero se ha creado exitosamente.',
        variant: 'success',
      });
    } catch (err) {
      console.error('[AdminDashboard] Error creating hero', err);
      notify({
        title: 'Error al crear hero',
        message: 'Ocurrió un problema al crear el hero.',
        variant: 'error',
      });
    } finally {
      setHeroesLoading(false);
    }
  };

  const handleUpdateHero = async () => {
    if (!editingHero || !heroForm.textbuttom || !heroForm.urlbuttom) {
      notify({
        title: 'Campos requeridos',
        message: 'El texto del botón y la URL son obligatorios.',
        variant: 'warning',
      });
      return;
    }
    try {
      setHeroesLoading(true);

      const slidesPayload = await resolveSlideRowsToPayload(heroSlideRows);
      if (slidesPayload === null) {
        setHeroesLoading(false);
        return;
      }
      if (!slidesPayload.length) {
        notify({
          title: 'Medios requeridos',
          message: 'Debe haber al menos un slide con imagen o video.',
          variant: 'warning',
        });
        setHeroesLoading(false);
        return;
      }

      const response = await fetch(buildApiUrl(`/api/heroes/${editingHero.id}`), {
        method: 'PUT',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          textbuttom: heroForm.textbuttom,
          urlbuttom: heroForm.urlbuttom,
          slides: slidesPayload,
        }),
      });
      if (!response.ok) throw new Error('Error al actualizar hero');
      await loadHeroes();
      setShowHeroModal(false);
      setEditingHero(null);
      setHeroForm({ textbuttom: '', urlbuttom: '' });
      setHeroSlideRows([newHeroSlideRow()]);
      notify({
        title: 'Hero actualizado',
        message: 'El hero se ha actualizado exitosamente.',
        variant: 'success',
      });
    } catch (err) {
      console.error('[AdminDashboard] Error updating hero', err);
      notify({
        title: 'Error al actualizar hero',
        message: 'Ocurrió un problema al actualizar el hero.',
        variant: 'error',
      });
    } finally {
      setHeroesLoading(false);
    }
  };

  const handleDeleteHero = async (heroId) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este hero?')) return;
    try {
      setHeroesLoading(true);
      const response = await fetch(buildApiUrl(`/api/heroes/${heroId}`), {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!response.ok) throw new Error('Error al eliminar hero');
      await loadHeroes();
      notify({
        title: 'Hero eliminado',
        message: 'El hero se ha eliminado exitosamente.',
        variant: 'success',
      });
    } catch (err) {
      console.error('[AdminDashboard] Error deleting hero', err);
      notify({
        title: 'Error al eliminar hero',
        message: 'Ocurrió un problema al eliminar el hero.',
        variant: 'error',
      });
    } finally {
      setHeroesLoading(false);
    }
  };

  const openEditModal = (hero) => {
    setEditingHero(hero);
    setHeroForm({
      textbuttom: hero.textbuttom || '',
      urlbuttom: hero.urlbuttom || '',
    });
    const parsed = parseHeroSlides(hero);
    setHeroSlideRows(
      parsed.length
        ? parsed.map((s) => ({
            key: `slide-${Math.random().toString(36).slice(2, 11)}`,
            type: s.type,
            url: s.url,
            file: null,
            preview: null,
          }))
        : [newHeroSlideRow()],
    );
    setShowHeroModal(true);
  };

  const openCreateModal = () => {
    setEditingHero(null);
    setHeroForm({ textbuttom: '', urlbuttom: '' });
    setHeroSlideRows([newHeroSlideRow()]);
    setShowHeroModal(true);
  };

  const closeHeroModal = () => {
    setShowHeroModal(false);
    setEditingHero(null);
    setHeroForm({ textbuttom: '', urlbuttom: '' });
    setHeroSlideRows([newHeroSlideRow()]);
  };

  // Limpiar gráficos cuando el componente se desmonte
  useEffect(() => {
    return () => {
      if (charts.current.items) {
        charts.current.items.destroy();
        charts.current.items = null;
      }
      if (charts.current.courses) {
        charts.current.courses.destroy();
        charts.current.courses = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!itemsChartRef.current) return undefined;

    // Si no hay datos, destruir el gráfico existente
    if (!topItems.length) {
      if (charts.current.items) {
        charts.current.items.destroy();
        charts.current.items = null;
      }
      return undefined;
    }

    const fullLabels = topItems.map((item) => item.name);
    const labels = fullLabels.map((name) => formatChartTickLabel(name));
    const data = topItems.map((item) => item.totalQty);

    // Si ya existe un gráfico, actualizarlo en lugar de recrearlo
    if (charts.current.items) {
      charts.current.items.data.labels = labels;
      charts.current.items.data.datasets[0].data = data;
      charts.current.items.update('none');
      scheduleChartResize(charts.current.items);
      return undefined;
    }

    // Crear nuevo gráfico solo si no existe uno
    const chartInstance = new Chart(itemsChartRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Unidades vendidas',
            data,
            borderRadius: 8,
            maxBarThickness: 22,
            backgroundColor: 'rgba(59, 130, 246, 0.78)',
            hoverBackgroundColor: 'rgba(37, 99, 235, 0.92)',
          },
        ],
      },
      options: createHorizontalBarOptions(fullLabels),
    });
    charts.current.items = chartInstance;

    return () => {
      if (charts.current.items) {
        charts.current.items.destroy();
        charts.current.items = null;
      }
    };
  }, [topItems]);

  useEffect(() => {
    if (!coursesChartRef.current) return undefined;

    // Si no hay datos, destruir el gráfico existente
    if (!topCourses.length) {
      if (charts.current.courses) {
        charts.current.courses.destroy();
        charts.current.courses = null;
      }
      return undefined;
    }

    const fullLabels = topCourses.map((course) => course.name);
    const labels = fullLabels.map((name) => formatChartTickLabel(name));
    const data = topCourses.map((course) => course.totalQty);

    // Si ya existe un gráfico, actualizarlo en lugar de recrearlo
    if (charts.current.courses) {
      charts.current.courses.data.labels = labels;
      charts.current.courses.data.datasets[0].data = data;
      charts.current.courses.update('none');
      scheduleChartResize(charts.current.courses);
      return undefined;
    }

    // Crear nuevo gráfico solo si no existe uno
    const chartInstance = new Chart(coursesChartRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Cursos vendidos',
            data,
            borderRadius: 8,
            maxBarThickness: 22,
            backgroundColor: 'rgba(34, 197, 94, 0.78)',
            hoverBackgroundColor: 'rgba(22, 163, 74, 0.92)',
          },
        ],
      },
      options: createHorizontalBarOptions(fullLabels),
    });
    charts.current.courses = chartInstance;

    return () => {
      if (charts.current.courses) {
        charts.current.courses.destroy();
        charts.current.courses = null;
      }
    };
  }, [topCourses]);

  useEffect(() => {
    const gridEl = dashboardGridRef.current;
    if (!gridEl) return undefined;

    const resizeCharts = () => {
      scheduleChartResize(charts.current.items);
      scheduleChartResize(charts.current.courses);
    };

    const observer = new ResizeObserver(resizeCharts);
    observer.observe(gridEl);
    window.addEventListener('resize', resizeCharts);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resizeCharts);
    };
  }, [loading, topItems.length, topCourses.length]);

  const handlePeriodChange = (event) => {
    setPeriod(event.target.value);
  };

  const handleTestPaymentClick = useCallback(async () => {
    const ok = await addToCart(
      {
        id: ADMIN_TEST_PAYMENT_CART_ID,
        name: `Producto Custom — Test de pago (${formatARS(ADMIN_TEST_PAYMENT_PRICE_ARS)})`,
        price: ADMIN_TEST_PAYMENT_PRICE_ARS,
        image: '',
        productType: 'custom',
        quantity: 1,
      },
      token,
    );
    if (ok) {
      notify({
        title: 'Producto de prueba agregado',
        message: 'Te llevamos al carrito para que puedas probar el flujo de pago.',
        variant: 'success',
      });
      navigate('/cart');
    }
  }, [addToCart, token, notify, navigate]);

  if (!user) {
    return null;
  }

  const userName = user.name || user.nombre || 'Usuario';

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "dashboard", onNavigate: (item) => {
            if (item.path === '/admin' || item.path === '/admin/dashboard' || item.eventKey === 'dashboard') {
              navigate('/admin');
              return;
            }
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: `La sección "${item.label}" estará disponible muy pronto.`,
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AD-container">${!hasStatsPermission ? (
              // Mostrar mensaje de bienvenida si no tiene permiso para ver estadísticas
              __html`<div class="AD-welcome-container">${__h(Card, {className: "AD-welcome-card", children: __lazy(() => __html`${__h(Card.Body, {className: "AD-welcome-body", children: __lazy(() => __html`<div class="AD-welcome-icon"><i class="bi-person-circle"></i></div><h1 class="AD-welcome-title">Bienvenido ${userName}</h1><p class="AD-welcome-subtitle">Al panel administrativo</p>${__h(Button, {type: "button", variant: "outline-secondary", className: "mt-3", onClick: handleTestPaymentClick, children: __lazy(() => __html`<i class="bi-credit-card me-2" aria-hidden></i>Test de pago`)})}`)})}`)})}</div>`
            ) : (
              // Mostrar estadísticas si tiene el permiso
              __html`<div class="AD-header"><div class="AD-header-content"><p class="AD-header-eyebrow">Resumen general</p><h1 class="AD-title">Panel administrativo</h1><p class="AD-subtitle">Hola de nuevo,${' '}<span class="AD-user-name">${userName}</span>. Visualizá métricas clave y el rendimiento del ecosistema Always Aligners.</p></div><div class="AD-controls">${__h(Form.Select, {value: period, onChange: handlePeriodChange, className: "AD-period-select", "aria-label": "Periodo de las métricas", children: __lazy(() => __html`${PERIOD_OPTIONS.map((option) => (
                    __html`<option${__attr("data-key", option.value)}${__attr("value", option.value)}>${option.label}</option>`
                  ))}`)})}${__h(Button, {variant: "primary", onClick: loadData, disabled: loading, className: "AD-refresh-button", children: __lazy(() => __html`${loading ? (
                    __html`${__h(Spinner, {size: "sm", animation: "border", className: "me-2"})}Actualizando`
                  ) : (
                    __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                  )}`)})}${__h(Button, {type: "button", variant: "outline-secondary", onClick: handleTestPaymentClick, className: "AD-test-payment-button", title: "Agrega un producto Custom de $1000 ARS al carrito para probar la compra", children: __lazy(() => __html`<i class="bi-credit-card me-2" aria-hidden></i>Test de pago`)})}</div></div><section${__ref(dashboardGridRef)} class="AD-dashboard-grid" aria-label="Métricas y resumen"><div class="AD-dashboard-grid__stat AD-stat-card AD-stat-card-primary"><div class="AD-stat-content"><div class="AD-stat-icon AD-stat-icon-primary"><i class="bi-people-fill"></i></div><div class="AD-stat-info"><div class="AD-stat-value">${stats.totalUsers}</div><div class="AD-stat-label">Usuarios registrados</div></div></div></div><div class="AD-dashboard-grid__stat AD-stat-card AD-stat-card-success"><div class="AD-stat-content"><div class="AD-stat-icon AD-stat-icon-success"><i class="bi-bag-check-fill"></i></div><div class="AD-stat-info"><div class="AD-stat-value">${stats.buyers}</div><div class="AD-stat-label">Usuarios con compras</div></div></div></div><div class="AD-dashboard-grid__stat AD-stat-card AD-stat-card-warning"><div class="AD-stat-content"><div class="AD-stat-icon AD-stat-icon-warning"><i class="bi-stack"></i></div><div class="AD-stat-info"><div class="AD-stat-value">${topItems.length}</div><div class="AD-stat-label">Items analizados</div></div></div></div><div class="AD-dashboard-grid__stat AD-stat-card AD-stat-card-info"><div class="AD-stat-content"><div class="AD-stat-icon AD-stat-icon-info"><i class="bi-bar-chart-line"></i></div><div class="AD-stat-info"><div class="AD-stat-value">${topCourses.length}</div><div class="AD-stat-label">Cursos analizados</div></div></div></div><div class="AD-dashboard-grid__panel AD-dashboard-grid__panel--chart">${__h(ChartSection, {title: "Items más vendidos", titleIcon: "bi-box-seam", canvasId: "chartItems", chartRef: itemsChartRef, isEmpty: topItems.length === 0, emptyMessage: "No hay ventas de items en este periodo. Probá otro rango de fechas o esperá a que se registren pedidos.", barTone: "blue"})}</div><div class="AD-dashboard-grid__panel AD-dashboard-grid__panel--chart">${__h(ChartSection, {title: "Cursos más vendidos", titleIcon: "bi-mortarboard", canvasId: "chartCourses", chartRef: coursesChartRef, isEmpty: topCourses.length === 0, emptyMessage: "No hay cursos con ventas en este periodo. Cambiá el filtro de periodo para comparar.", barTone: "green"})}</div><div class="AD-dashboard-grid__panel AD-dashboard-grid__panel--orders">${__h(Card, {className: "AD-card AD-side-card AD-recent-orders-card h-100", children: __lazy(() => __html`${__h(Card.Header, {className: "AD-card-header", children: __lazy(() => __html`<h3 class="AD-card-title"><i class="bi bi-receipt AD-card-title-icon" aria-hidden></i>Últimos pedidos</h3>${__h(Badge, {bg: "primary", pill: true, className: "AD-card-badge", children: __lazy(() => __html`${recentOrders.length}`)})}`)})}${__h(Card.Body, {className: "AD-card-body", children: __lazy(() => __html`${loading && (
                    __html`<div class="d-flex justify-content-center py-3">${__h(Spinner, {animation: "border", size: "sm"})}</div>`
                  )}${!loading && recentOrders.length === 0 && (
                    __html`<div class="AD-empty-state"><i class="bi-inbox"></i><p>No hay pedidos recientes en el periodo seleccionado.</p></div>`
                  )}${!loading && recentOrders.length > 0 && (
                    __html`<div class="AD-orders-table-wrap"><table class="AD-orders-table"><thead><tr><th scope="col" class="AD-orders-table__col-thumb"></th><th scope="col">Producto</th><th scope="col" class="AD-orders-table__col-qty">Cant.</th><th scope="col" class="AD-orders-table__col-price">Precio</th></tr></thead><tbody>${recentOrders.slice(0, 5).map((order, orderIdx) => (
                            __html`<tr${__attr("data-key", `recent-${order.id}-${order.createdAt ?? ''}-${order.name ?? ''}-${orderIdx}`)}><td class="AD-orders-table__col-thumb"><img${__attr("src", order.imageUrl)} alt=""></td><td class="AD-orders-table__name"${__attr("title", order.name)}>${order.name}</td><td class="AD-orders-table__col-qty">×${order.quantity}</td><td class="AD-orders-table__col-price">${formatARS(order.unitPrice)}</td></tr>`
                          ))}</tbody></table></div>`
                  )}`)})}`)})}</div></section>${hasEditorPrincipalPermission && (
              __html`<div class="AD-heroes-section"><div class="AD-heroes-card"><div class="AD-heroes-header"${__on("click", () => setIsHeroesCollapsed(!isHeroesCollapsed))}><div class="AD-heroes-header-content"><i${__attr("class", `bi-chevron-${isHeroesCollapsed ? 'right' : 'down'} AD-heroes-chevron`)}></i><h3 class="AD-heroes-title"><i class="bi-image AD-heroes-icon"></i>Gestión de Heroes</h3></div><div class="AD-heroes-badge">${heroes.length}</div></div>${!isHeroesCollapsed && (
                    __html`<div class="AD-heroes-body"><div class="AD-heroes-actions"><button class="AD-heroes-create-btn"${__on("click", openCreateModal)}${__attr("disabled", heroesLoading)}><i class="bi-plus-circle"></i>Crear Hero</button></div><p class="small text-muted mb-3 px-1"${__attr("style", { maxWidth: '52rem' })}>En la página principal la secuencia une los medios de <strong>todos</strong> los heroes (el más reciente primero). También podés cargar varios slides dentro de un solo hero.</p>${heroesLoading && (
                        __html`<div class="AD-heroes-loading">${__h(Spinner, {animation: "border"})}</div>`
                      )}${!heroesLoading && heroes.length === 0 && (
                        __html`<div class="AD-heroes-empty"><i class="bi-image"></i><p>No hay heroes creados. Crea uno nuevo para comenzar.</p></div>`
                      )}${!heroesLoading && heroes.length > 0 && (
                        __html`<div class="AD-heroes-list">${heroes.map((hero) => {
                            const heroSlides = parseHeroSlides(hero);
                            const firstSlide = heroSlides[0];
                            return (
                            __html`<div${__attr("data-key", hero.id)} class="AD-hero-item">${firstSlide ? (
                                __html`<div class="AD-hero-image-wrapper">${firstSlide.type === 'video' ? (
                                    __html`<video${__attr("src", resolveImageUrl(firstSlide.url))} class="AD-hero-image"${__attr("style", { objectFit: 'cover', width: '100%', height: '100%' })} muted></video>`
                                  ) : (
                                    __html`<img${__attr("src", resolveImageUrl(firstSlide.url))} alt="Hero" class="AD-hero-image">`
                                  )}<div class="AD-hero-media-badge"><i${__attr("class", `bi ${firstSlide.type === 'video' ? 'bi-play-circle' : 'bi-image'}`)}></i>${firstSlide.type === 'video' ? 'Video' : 'Imagen'}${heroSlides.length > 1 ? ` · ${heroSlides.length} en secuencia` : ''}</div></div>`
                              ) : null}<div class="AD-hero-content"><div class="AD-hero-info"><div class="AD-hero-field"><strong class="AD-hero-label">Secuencia:</strong><p class="AD-hero-value">${heroSlides.length} medio${heroSlides.length !== 1 ? 's' : ''}</p></div><div class="AD-hero-field"><strong class="AD-hero-label">Texto del botón:</strong><p class="AD-hero-value">${hero.textbuttom || 'N/A'}</p></div><div class="AD-hero-field"><strong class="AD-hero-label">URL del botón:</strong><p class="AD-hero-url">${hero.urlbuttom || 'N/A'}</p></div></div><div class="AD-hero-actions"><button class="AD-hero-btn AD-hero-btn-edit"${__on("click", () => openEditModal(hero))}${__attr("disabled", heroesLoading)}><i class="bi-pencil"></i>Editar</button><button class="AD-hero-btn AD-hero-btn-delete"${__on("click", () => handleDeleteHero(hero.id))}${__attr("disabled", heroesLoading)}><i class="bi-trash"></i>Eliminar</button></div></div></div>`
                            );
                          })}</div>`
                      )}</div>`
                  )}</div></div>`
            )}${showHeroModal && (
              __html`<div class="AD-hero-modal-overlay"${__on("click", closeHeroModal)}><div class="AD-hero-modal"${__on("click", (e) => e.stopPropagation())}><div class="AD-hero-modal-header"><h4 class="AD-hero-modal-title">${editingHero ? 'Editar Hero' : 'Crear Hero'}</h4><button class="AD-hero-modal-close"${__on("click", closeHeroModal)}><i class="bi-x-lg"></i></button></div><div class="AD-hero-modal-body"><div class="AD-hero-form-group"><label class="AD-hero-form-label">Secuencia del hero</label><span class="AD-hero-form-help d-block mb-2">Orden de reproducción en la landing: los videos hasta que terminen; cada imagen se muestra 15 segundos. Podés mezclar tipos.</span><div class="AD-hero-slides-list">${heroSlideRows.map((row, idx) => (
                          __html`<div${__attr("data-key", row.key)} class="AD-hero-slide-row"><div class="AD-hero-slide-row-header"><span class="AD-hero-slide-row-title">Slide ${idx + 1}</span><div class="AD-hero-slide-row-tools"><button type="button" class="AD-hero-slide-icon-btn"${__on("click", () => moveHeroSlide(idx, -1))}${__attr("disabled", heroesLoading || idx === 0)} title="Mover arriba"><i class="bi bi-arrow-up"></i></button><button type="button" class="AD-hero-slide-icon-btn"${__on("click", () => moveHeroSlide(idx, 1))}${__attr("disabled", heroesLoading || idx >= heroSlideRows.length - 1)} title="Mover abajo"><i class="bi bi-arrow-down"></i></button><button type="button" class="AD-hero-slide-icon-btn AD-hero-slide-icon-btn--danger"${__on("click", () => handleHeroSlideRemove(idx))}${__attr("disabled", heroesLoading || heroSlideRows.length <= 1)} title="Quitar slide"><i class="bi bi-trash"></i></button></div></div>${__h(Form.Select, {value: row.type, onChange: (e) =>
                                handleHeroSlideTypeChange(idx, e.target.value === 'video' ? 'video' : 'image'), className: "AD-hero-form-input mb-2", disabled: heroesLoading, children: __lazy(() => __html`<option value="image">Imagen</option><option value="video">Video</option>`)})}<label class="AD-hero-form-label small text-muted mb-1">Archivo</label><input type="file"${__attr("accept", row.type === 'video' ? 'video/*' : 'image/*')}${__on("change", (e) => handleHeroSlideFileChange(idx, e))}${__attr("disabled", heroesLoading || uploadingImage || uploadingVideo)} class="AD-hero-form-input"><span class="AD-hero-form-help">${row.type === 'video'
                                ? 'MP4, WebM, etc. (mismo límite que antes en el servidor / proxy).'
                                : 'JPEG, PNG, GIF, WebP.'}</span>${row.url && !row.file && (
                              __html`<p class="AD-hero-slide-saved-url small text-muted mt-1 mb-0">Guardado: ${row.url}</p>`
                            )}${(row.preview || row.url) && (
                              __html`<div class="AD-hero-preview-wrapper mt-2">${row.type === 'video' ? (
                                  __html`<video${__attr("src", row.preview || resolveImageUrl(row.url))} controls class="AD-hero-preview-image"${__attr("style", { maxWidth: '100%', maxHeight: '220px' })}>Tu navegador no soporta videos HTML5.</video>`
                                ) : (
                                  __html`<img${__attr("src", row.preview || resolveImageUrl(row.url))}${__attr("alt", `Preview slide ${idx + 1}`)} class="AD-hero-preview-image">`
                                )}</div>`
                            )}</div>`
                        ))}</div><button type="button" class="AD-heroes-create-btn mt-2"${__on("click", addHeroSlideRow)}${__attr("disabled", heroesLoading)}><i class="bi bi-plus-lg"></i>Agregar slide</button>${(uploadingImage || uploadingVideo) && (
                        __html`<div class="AD-hero-uploading mt-2">${__h(Spinner, {size: "sm", animation: "border"})}<span>Subiendo archivos…</span></div>`
                      )}</div><div class="AD-hero-form-group"><label class="AD-hero-form-label">Texto del Botón *</label><input type="text" placeholder="Ej: Comprar ahora"${__attr("value", heroForm.textbuttom)}${__on("change", (e) => setHeroForm({ ...heroForm, textbuttom: e.target.value }))} required class="AD-hero-form-input"></div><div class="AD-hero-form-group"><label class="AD-hero-form-label">URL del Botón *</label><input type="text" placeholder="https://ejemplo.com o /ruta"${__attr("value", heroForm.urlbuttom)}${__on("change", (e) => setHeroForm({ ...heroForm, urlbuttom: e.target.value }))} required class="AD-hero-form-input"></div><div class="AD-hero-modal-actions"><button class="AD-hero-modal-btn AD-hero-modal-btn-cancel"${__on("click", closeHeroModal)}>Cancelar</button><button class="AD-hero-modal-btn AD-hero-modal-btn-submit"${__on("click", editingHero ? handleUpdateHero : handleCreateHero)}${__attr("disabled", heroesLoading)}>${heroesLoading ? (
                          __html`${__h(Spinner, {size: "sm", animation: "border"})}<span>${editingHero ? 'Actualizando...' : 'Creando...'}</span>`
                        ) : (
                          editingHero ? 'Actualizar' : 'Crear'
                        )}</button></div></div></div></div>`
            )}`
            )}</div></main></div></div>`
  );
};

const AdminDashboard = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminDashboardInner, {})}`)})
);

export default AdminDashboard;

