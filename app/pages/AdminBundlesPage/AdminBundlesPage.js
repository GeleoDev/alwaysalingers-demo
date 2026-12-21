import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { classNames as classNames } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Form,
  Modal,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { buildApiUrl } from '../../config/apiConfig.js';


import { logError } from '../../utils/logger.js';
import { formatARS } from '../../utils/currency.js';

const BundleSkeleton = () => (
  __html`<div class="ABP-skeleton"><div class="ABP-skeleton-body"><div class="ABP-skeleton-line ABP-skeleton-line--short"></div><div class="ABP-skeleton-line ABP-skeleton-line--medium"></div><div class="ABP-skeleton-line ABP-skeleton-line--long"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="ABP-stat-card"><div${__attr("class", classNames('ABP-stat-icon', `ABP-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="ABP-stat-content"><div class="ABP-stat-value">${value}</div><div class="ABP-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate }) => (
  __html`<div class="ABP-empty-state"><i class="bi-boxes ABP-empty-icon"></i><h5 class="ABP-empty-title">Aún no hay bundles</h5><p class="ABP-empty-description">Crea tu primer bundle combinando múltiples productos con descuentos especiales.</p>${onCreate && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear bundle`)})
    )}</div>`
);

const AdminBundlesPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasViewBundles = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_BUNDLES), [user]);
  const hasCreateBundles = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_BUNDLES), [user]);

  // Si no tiene permiso, redirigir
  useEffect(() => {
    if (user && !hasViewBundles) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de bundles.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewBundles, navigate, notify]);

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });
  const [bundles, setBundles] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingBundles, setLoadingBundles] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createBundleData, setCreateBundleData] = useState({
    nombre: '',
    descripcion: '',
    price: '',
    discountPercent: '',
    status: 'inactive'
  });
  const [creatingBundle, setCreatingBundle] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/bundles/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats(data.stats || stats);
    } catch (error) {
      logError('[AdminBundlesPage] Error fetching stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchBundles = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingBundles(true);
    try {
      const response = await fetch(buildApiUrl('/api/bundles'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Error al cargar bundles (${response.status})`);
      }
      const data = await response.json();
      setBundles(Array.isArray(data.bundles) ? data.bundles : []);
    } catch (error) {
      logError('[AdminBundlesPage] Error fetching bundles:', error);
    } finally {
      setLoadingBundles(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    
    const loadData = async () => {
      if (isMounted) {
        await Promise.all([fetchStats(), fetchBundles()]);
      }
    };
    
    loadData();
    
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchStats(true), fetchBundles(true)]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'La lista de bundles se sincronizó correctamente.',
      variant: 'success',
    });
  };

  const handleCreateBundle = async (e) => {
    e.preventDefault();
    if (!createBundleData.nombre.trim() || !createBundleData.price) {
      notify({
        title: 'Datos incompletos',
        message: 'Nombre y precio son requeridos.',
        variant: 'warning',
      });
      return;
    }

    setCreatingBundle(true);
    try {
      const response = await fetch(buildApiUrl('/api/bundles'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombre: createBundleData.nombre.trim(),
          descripcion: createBundleData.descripcion || null,
          price: parseFloat(createBundleData.price),
          discountPercent: createBundleData.discountPercent ? parseFloat(createBundleData.discountPercent) : 0,
          status: createBundleData.status
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al crear bundle (${response.status})`);
      }

      notify({
        title: 'Bundle creado',
        message: 'El bundle se creó exitosamente.',
        variant: 'success',
      });

      setShowCreateModal(false);
      setCreateBundleData({ nombre: '', descripcion: '', price: '', discountPercent: '', status: 'inactive' });
      await Promise.all([fetchStats(true), fetchBundles(true)]);
    } catch (error) {
      notify({
        title: 'Error al crear bundle',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setCreatingBundle(false);
    }
  };

  const filteredBundles = useMemo(() => {
    let filtered = bundles;
    
    if (statusFilter !== 'all') {
      filtered = filtered.filter(b => b.status === statusFilter);
    }
    
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter((bundle) => {
        const nombre = bundle.nombre || '';
        const descripcion = bundle.descripcion || '';
        return (
          nombre.toLowerCase().includes(term) ||
          descripcion.toLowerCase().includes(term) ||
          String(bundle.id).includes(term)
        );
      });
    }
    
    return filtered;
  }, [bundles, statusFilter, search]);

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "bundles", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
          }})}<main class="admin-main"><div class="ABP-container"><div class="ABP-header"><div class="ABP-header-content"><h1 class="ABP-title"><i class="bi-boxes text-primary"></i>Gestión de Bundles</h1><p class="ABP-subtitle">Crea paquetes de productos con descuentos especiales para tus clientes.</p></div><div class="ABP-actions">${hasCreateBundles && (
                  __h(Button, {variant: "primary", onClick: () => setShowCreateModal(true), children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear bundle`)})
                )}${__h(Button, {variant: "outline-primary", onClick: handleRefresh, disabled: isRefreshing, children: __lazy(() => __html`${isRefreshing ? (
                    __html`<span class="spinner-border spinner-border-sm me-2"></span>Actualizando`
                  ) : (
                    __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                  )}`)})}</div></div><section class="ABP-stats-section"><div class="ABP-stats-grid">${__h(StatsCard, {icon: "bi-boxes", label: "Total bundles", value: loadingStats ? '--' : stats.total, variant: "primary"})}${__h(StatsCard, {icon: "bi-check-circle-fill", label: "Activos", value: loadingStats ? '--' : stats.active, variant: "success"})}${__h(StatsCard, {icon: "bi-pause-circle-fill", label: "Inactivos", value: loadingStats ? '--' : stats.inactive, variant: "warning"})}</div></section><section class="ABP-filters-section"><div class="ABP-filters-card"><div class="ABP-filters-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por nombre o descripción...", value: search, onChange: (e) => setSearch(e.target.value), className: "ABP-search-input"})}${__h(Form.Select, {value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), className: "ABP-filter-select", children: __lazy(() => __html`<option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>`)})}${search && (
                    __h(Button, {variant: "outline-secondary", onClick: () => setSearch(''), size: "sm", children: __lazy(() => __html`Limpiar`)})
                  )}</div></div></section><section class="ABP-bundles-section">${loadingBundles ? (
                __html`<div class="ABP-bundles-grid">${Array.from({ length: 6 }).map((_, index) => (
                    __h(BundleSkeleton, {}, index)
                  ))}</div>`
              ) : filteredBundles.length === 0 ? (
                __h(EmptyState, {onCreate: hasCreateBundles ? () => setShowCreateModal(true) : null})
              ) : (
                __html`<div class="ABP-bundles-grid">${filteredBundles.map((bundle) => (
                    __html`<div${__attr("data-key", bundle.id)} class="ABP-bundle-card"><div class="ABP-bundle-header">${__h(Badge, {bg: bundle.status === 'active' ? 'success' : 'secondary', children: __lazy(() => __html`${bundle.status === 'active' ? 'Activo' : 'Inactivo'}`)})}</div><div class="ABP-bundle-body"><h3 class="ABP-bundle-title">${bundle.nombre || 'Sin nombre'}</h3><p class="ABP-bundle-description">${bundle.descripcion || 'Sin descripción disponible.'}</p><div class="ABP-bundle-info"><div class="ABP-bundle-price"><span class="ABP-price-label">Precio:</span><span class="ABP-price-value">${formatARS(parseFloat(bundle.price || 0))}</span></div>${bundle.discountPercent > 0 && (
                            __h(Badge, {bg: "info", className: "ABP-discount-badge", children: __lazy(() => __html`-${bundle.discountPercent}% descuento`)})
                          )}${bundle.productsCount !== undefined && (
                            __html`<div class="ABP-bundle-products"><i class="bi-box-seam me-1"></i>${bundle.productsCount} producto${bundle.productsCount !== 1 ? 's' : ''}</div>`
                          )}</div></div><div class="ABP-bundle-footer">${__h(Button, {variant: "primary", className: "ABP-bundle-action", onClick: () => navigate(`/admin/bundles/${bundle.id}`), children: __lazy(() => __html`<i class="bi-box-arrow-in-right me-2"></i>Ver detalle`)})}</div></div>`
                  ))}</div>`
              )}</section></div></main></div>${__h(Modal, {show: showCreateModal, onHide: () => setShowCreateModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Nuevo Bundle`)})}`)})}${__h(Form, {onSubmit: handleCreateBundle, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre del Bundle *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el nombre del bundle", value: createBundleData.nombre, onChange: (e) => setCreateBundleData({ ...createBundleData, nombre: e.target.value }), required: true, autoFocus: true, maxLength: 100, disabled: creatingBundle})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 3, placeholder: "Descripción del bundle", value: createBundleData.descripcion, onChange: (e) => setCreateBundleData({ ...createBundleData, descripcion: e.target.value }), disabled: creatingBundle})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Precio *`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", placeholder: "0.00", value: createBundleData.price, onChange: (e) => setCreateBundleData({ ...createBundleData, price: e.target.value }), required: true, disabled: creatingBundle})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descuento (%)`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", max: "100", placeholder: "0", value: createBundleData.discountPercent, onChange: (e) => setCreateBundleData({ ...createBundleData, discountPercent: e.target.value }), disabled: creatingBundle})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Estado`)})}${__h(Form.Select, {value: createBundleData.status, onChange: (e) => setCreateBundleData({ ...createBundleData, status: e.target.value }), disabled: creatingBundle, children: __lazy(() => __html`<option value="inactive">Inactivo</option><option value="active">Activo</option>`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowCreateModal(false), disabled: creatingBundle, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingBundle || !createBundleData.nombre.trim() || !createBundleData.price, children: __lazy(() => __html`${creatingBundle ? (
                __html`<span class="spinner-border spinner-border-sm me-2"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear Bundle`
              )}`)})}`)})}`)})}`)})}</div>`
  );
};

const AdminBundlesPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminBundlesPageInner, {})}`)})
);

export default AdminBundlesPage;

