import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { classNames as classNames } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Spinner,
  Table,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { buildApiUrl } from '../../config/apiConfig.js';


import { log, logError } from '../../utils/logger.js';
import { formatARS } from '../../utils/currency.js';
import { invalidateStoreSettingsCache } from '../../hooks/useStoreSettings.js';

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="APP-stat-card"><div${__attr("class", classNames('APP-stat-icon', `APP-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="APP-stat-content"><div class="APP-stat-value">${value}</div><div class="APP-stat-label">${label}</div></div></div>`
);

const EmptyState = () => (
  __html`<div class="APP-empty-state"><i class="bi-cart APP-empty-icon"></i><h5 class="APP-empty-title">Aún no hay productos</h5><p class="APP-empty-description">Los productos se crean automáticamente al activar cursos, eventos o items.</p></div>`
);

const AdminProductsPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasViewPanel = useMemo(() => hasPermission(user, PERMISSION_IDS.PANEL_PRODUCTOS), [user]);
  const hasViewProducts = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PRODUCTOS), [user]);
  const hasCreateProducts = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_PRODUCTOS), [user]);
  const hasEditProducts = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_PRODUCTOS), [user]);
  const hasViewBundles = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_BUNDLES), [user]);
  const hasCreateBundles = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_BUNDLES), [user]);
  const hasEditBundles = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_BUNDLES), [user]);

  // Si no tiene permiso, redirigir
  useEffect(() => {
    if (user && !hasViewPanel && !hasViewProducts) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de productos.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewPanel, hasViewProducts, navigate, notify]);

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    draft: 0,
    byType: { courses: 0, events: 0, items: 0, consults: 0 }
  });
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Modal para activar como producto
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [activatePrice, setActivatePrice] = useState('');
  const [activateDescription, setActivateDescription] = useState('');
  const [activating, setActivating] = useState(false);
  
  // Modal para editar precio
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [selectedProductForPrice, setSelectedProductForPrice] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [updatingPrice, setUpdatingPrice] = useState(false);
  
  // Bundles section
  const [expandedBundles, setExpandedBundles] = useState(false);
  const [bundles, setBundles] = useState([]);
  const [loadingBundles, setLoadingBundles] = useState(false);
  const [bundleStats, setBundleStats] = useState({ total: 0, active: 0, inactive: 0 });
  
  // Modal para crear/editar bundle
  const [showBundleModal, setShowBundleModal] = useState(false);
  const [editingBundle, setEditingBundle] = useState(null);
  const [bundleFormData, setBundleFormData] = useState({
    nombre: '',
    descripcion: '',
    price: '',
    discountPercent: '',
    status: 'inactive'
  });
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [productQuantities, setProductQuantities] = useState({});
  const [productSearch, setProductSearch] = useState('');
  const [availableProducts, setAvailableProducts] = useState([]);
  const [savingBundle, setSavingBundle] = useState(false);
  const [showShippingSettings, setShowShippingSettings] = useState(false);
  const [freeShippingAmount, setFreeShippingAmount] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [savingShipping, setSavingShipping] = useState(false);
  const [loadingShipping, setLoadingShipping] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/products/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats(data.stats || data);
    } catch (error) {
      logError('[AdminProductsPage] Error fetching stats:', error);
      notify({
        title: 'No pudimos cargar las estadísticas',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchProducts = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingProducts(true);
    try {
      const url = buildApiUrl(`/api/products`);
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Error al cargar los productos (${response.status})`);
      }
      const data = await response.json();
      const productsList = Array.isArray(data.products) ? data.products : [];
      log('[AdminProductsPage] Products loaded:', productsList.length);
      log('[AdminProductsPage] Pending items:', productsList.filter(p => p.status === 'pending' || !p.isProduct));
      setProducts(productsList);
    } catch (error) {
      logError('[AdminProductsPage] Error fetching products:', error);
      notify({
        title: 'No pudimos cargar los productos',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchBundles = async () => {
    if (!token || !hasViewBundles) return;
    setLoadingBundles(true);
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
      logError('[AdminProductsPage] Error fetching bundles:', error);
      notify({
        title: 'Error',
        message: 'No se pudieron cargar los bundles',
        variant: 'error',
      });
    } finally {
      setLoadingBundles(false);
    }
  };

  const fetchBundleStats = async () => {
    if (!token || !hasViewBundles) return;
    try {
      const response = await fetch(buildApiUrl('/api/bundles/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas de bundles (${response.status})`);
      }
      const data = await response.json();
      setBundleStats(data.stats || { total: 0, active: 0, inactive: 0 });
    } catch (error) {
      logError('[AdminProductsPage] Error fetching bundle stats:', error);
    }
  };

  const fetchShippingSettings = async () => {
    if (!token) return;
    setLoadingShipping(true);
    try {
      const response = await fetch(buildApiUrl('/api/store-settings'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('No se pudo cargar la configuración de envío');
      const data = await response.json();
      const settings = data.settings || {};
      setFreeShippingAmount(
        settings.freeShippingThreshold != null ? String(settings.freeShippingThreshold) : '',
      );
      setWhatsappPhone(settings.whatsappPhone || '');
    } catch (error) {
      logError('[AdminProductsPage] store-settings:', error);
    } finally {
      setLoadingShipping(false);
    }
  };

  const handleSaveShippingSettings = async () => {
    if (!hasEditProducts) {
      notify({
        title: 'Sin permiso',
        message: 'Necesitás permiso para editar productos.',
        variant: 'error',
      });
      return;
    }
    setSavingShipping(true);
    try {
      const response = await fetch(buildApiUrl('/api/store-settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          freeShippingThreshold: freeShippingAmount === '' ? null : Number(freeShippingAmount),
          whatsappPhone: whatsappPhone.trim() || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'No se pudo guardar');
      }
      invalidateStoreSettingsCache();
      const settings = data.settings || {};
      setFreeShippingAmount(
        settings.freeShippingThreshold != null ? String(settings.freeShippingThreshold) : '',
      );
      setWhatsappPhone(settings.whatsappPhone || '');
      notify({
        title: 'Guardado',
        message: 'La aclaración de envío y el WhatsApp se actualizaron.',
        variant: 'success',
      });
    } catch (error) {
      notify({
        title: 'Error',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setSavingShipping(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchStats();
      fetchProducts();
      fetchShippingSettings();
      if (hasViewBundles) {
        fetchBundles();
        fetchBundleStats();
      }
    }
  }, [token, hasViewBundles]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    const promises = [fetchStats(true), fetchProducts(true), fetchShippingSettings()];
    if (hasViewBundles) {
      promises.push(fetchBundles(), fetchBundleStats());
    }
    await Promise.all(promises);
    setIsRefreshing(false);
  };

  const handleOpenBundleModal = (bundle = null) => {
    if (bundle) {
      // Editar bundle existente
      setEditingBundle(bundle);
      setBundleFormData({
        nombre: bundle.nombre || '',
        descripcion: bundle.descripcion || '',
        price: bundle.price?.toString() || '',
        discountPercent: bundle.discountPercent?.toString() || '0',
        status: bundle.status || 'inactive'
      });
      // Cargar productos del bundle
      const bundleProducts = bundle.products || [];
      setSelectedProducts(bundleProducts.map(p => p.id));
      const quantities = {};
      bundleProducts.forEach(p => {
        quantities[p.id] = p.ProductBundleItem?.quantity || 1;
      });
      setProductQuantities(quantities);
    } else {
      // Crear nuevo bundle
      setEditingBundle(null);
      setBundleFormData({
        nombre: '',
        descripcion: '',
        price: '',
        discountPercent: '',
        status: 'inactive'
      });
      setSelectedProducts([]);
      setProductQuantities({});
    }
    // Cargar productos disponibles (solo activos)
    const activeProducts = products.filter(p => p.isProduct && p.status === 'active');
    setAvailableProducts(activeProducts);
    setProductSearch('');
    setShowBundleModal(true);
  };

  const handleSaveBundle = async () => {
    if (!bundleFormData.nombre || !bundleFormData.price) {
      notify({
        title: 'Datos incompletos',
        message: 'El nombre y el precio son requeridos',
        variant: 'error',
      });
      return;
    }

    if (selectedProducts.length === 0) {
      notify({
        title: 'Productos requeridos',
        message: 'Debes seleccionar al menos un producto para el bundle',
        variant: 'error',
      });
      return;
    }

    setSavingBundle(true);
    try {
      const bundleData = {
        nombre: bundleFormData.nombre.trim(),
        descripcion: bundleFormData.descripcion.trim() || null,
        price: parseFloat(bundleFormData.price),
        discountPercent: bundleFormData.discountPercent ? parseFloat(bundleFormData.discountPercent) : 0,
        status: bundleFormData.status,
        products: selectedProducts.map(productId => ({
          productId: productId,
          quantity: productQuantities[productId] || 1
        }))
      };

      const url = editingBundle 
        ? buildApiUrl(`/api/bundles/${editingBundle.id}`)
        : buildApiUrl('/api/bundles');
      const method = editingBundle ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bundleData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al ${editingBundle ? 'actualizar' : 'crear'} bundle (${response.status})`);
      }

      notify({
        title: 'Éxito',
        message: `Bundle ${editingBundle ? 'actualizado' : 'creado'} exitosamente`,
        variant: 'success',
      });

      setShowBundleModal(false);
      setEditingBundle(null);
      await fetchBundles();
      await fetchBundleStats();
    } catch (error) {
      logError('[AdminProductsPage] Error saving bundle:', error);
      notify({
        title: 'Error',
        message: error.message || `No se pudo ${editingBundle ? 'actualizar' : 'crear'} el bundle`,
        variant: 'error',
      });
    } finally {
      setSavingBundle(false);
    }
  };

  const filteredAvailableProducts = useMemo(() => {
    if (!productSearch.trim()) {
      return availableProducts;
    }
    const term = productSearch.trim().toLowerCase();
    return availableProducts.filter(p => 
      (p.name || '').toLowerCase().includes(term) ||
      (p.description || '').toLowerCase().includes(term) ||
      (p.sku || '').toLowerCase().includes(term)
    );
  }, [availableProducts, productSearch]);

  const toggleProductSelection = (productId) => {
    if (selectedProducts.includes(productId)) {
      setSelectedProducts(selectedProducts.filter(id => id !== productId));
      const newQuantities = { ...productQuantities };
      delete newQuantities[productId];
      setProductQuantities(newQuantities);
    } else {
      setSelectedProducts([...selectedProducts, productId]);
      setProductQuantities({
        ...productQuantities,
        [productId]: 1
      });
    }
  };

  const handleActivateAsProduct = (item) => {
    setSelectedItem(item);
    setActivatePrice(item.price || '0.00');
    setActivateDescription(item.description || '');
    setShowActivateModal(true);
  };

  const handleEditPrice = (product) => {
    setSelectedProductForPrice(product);
    setEditPrice(product.price?.toString() || '0.00');
    setShowPriceModal(true);
  };

  const handleUpdatePrice = async () => {
    if (!selectedProductForPrice) return;
    
    const price = parseFloat(editPrice);
    if (isNaN(price) || price < 0) {
      notify({
        title: 'Precio inválido',
        message: 'El precio debe ser un número mayor o igual a 0',
        variant: 'error',
      });
      return;
    }

    setUpdatingPrice(true);
    try {
      const response = await fetch(buildApiUrl(`/api/products/${selectedProductForPrice.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          price: price,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al actualizar precio (${response.status})`);
      }

      notify({
        title: 'Éxito',
        message: 'Precio actualizado exitosamente',
        variant: 'success',
      });

      setShowPriceModal(false);
      setSelectedProductForPrice(null);
      setEditPrice('');
      
      // Recargar productos
      await fetchProducts(true);
      await fetchStats(true);
    } catch (error) {
      logError('[AdminProductsPage] Error updating price:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo actualizar el precio',
        variant: 'error',
      });
    } finally {
      setUpdatingPrice(false);
    }
  };

  const handleToggleProductStatus = async (productId, currentStatus) => {
    if (!hasCreateProducts) {
      notify({
        title: 'Permisos insuficientes',
        message: 'No tienes permisos para cambiar el estado de productos.',
        variant: 'error',
      });
      return;
    }

    const newStatus = currentStatus === 'draft' ? 'active' : currentStatus === 'active' ? 'inactive' : 'active';
    
    try {
      const response = await fetch(buildApiUrl(`/api/products/${productId}/toggle-status`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al cambiar estado (${response.status})`);
      }

      notify({
        title: 'Éxito',
        message: `Producto ${newStatus === 'active' ? 'activado' : 'desactivado'} exitosamente`,
        variant: 'success',
      });

      // Recargar productos
      await fetchProducts(true);
      await fetchStats(true);
    } catch (error) {
      logError('[AdminProductsPage] Error toggling product status:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo cambiar el estado del producto',
        variant: 'error',
      });
    }
  };

  const handleConfirmActivate = async () => {
    if (!selectedItem) return;
    
    const price = parseFloat(activatePrice);
    if (isNaN(price) || price < 0) {
      notify({
        title: 'Precio inválido',
        message: 'El precio debe ser un número mayor o igual a 0',
        variant: 'error',
      });
      return;
    }

    setActivating(true);
    try {
      let url, body;
      
      if (selectedItem.type === 'course') {
        url = buildApiUrl('/api/products/activate-course');
        body = {
          courseId: selectedItem.referenceId,
          price: price,
          description: activateDescription || undefined,
          status: 'active', // Activar directamente como activo
        };
      } else if (selectedItem.type === 'event') {
        url = buildApiUrl(`/api/products/events/${selectedItem.referenceId}/activate`);
        body = {
          price: price,
          description: activateDescription || undefined,
          status: 'active', // Activar directamente como activo
        };
      } else if (selectedItem.type === 'item') {
        // Para items, usar el endpoint de toggleItemActive
        url = buildApiUrl(`/api/items/${selectedItem.referenceId}/activate`);
        body = {
          isActive: true,
          productData: {
            name: selectedItem.name,
            price: price,
            description: activateDescription || undefined,
            status: 'active', // Activar directamente como activo
          },
        };
      } else {
        throw new Error('Tipo de elemento no soportado');
      }

      const response = await fetch(url, {
        method: selectedItem.type === 'item' ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al activar (${response.status})`);
      }

      notify({
        title: 'Éxito',
        message: 'Elemento activado como producto activo exitosamente',
        variant: 'success',
      });

      setShowActivateModal(false);
      setSelectedItem(null);
      setActivatePrice('');
      setActivateDescription('');
      
      // Recargar productos
      await fetchProducts(true);
      await fetchStats(true);
    } catch (error) {
      logError('[AdminProductsPage] Error activating product:', error);
      notify({
        title: 'Error',
        message: error.message || 'No se pudo activar el elemento como producto',
        variant: 'error',
      });
    } finally {
      setActivating(false);
    }
  };

  const filteredProducts = useMemo(() => {
    let filtered = [...products];

    // Filtrar por tipo
    if (typeFilter !== 'all') {
      filtered = filtered.filter((product) => {
        const type = product.type || product.productType;
        if (typeFilter === 'course') return type === 'course';
        if (typeFilter === 'event') return type === 'event';
        if (typeFilter === 'item') return ['item', 'items', 'physical'].includes(type);
        if (typeFilter === 'consult') return type === 'consult';
        if (typeFilter === 'pending') return product.status === 'pending' || !product.isProduct;
        return true;
      });
    }

    // Filtrar por estado
    if (statusFilter !== 'all') {
      filtered = filtered.filter((product) => {
        if (product.status === 'pending' || !product.isProduct) {
          return statusFilter === 'pending';
        }
        return product.status === statusFilter;
      });
    }

    // Filtrar por búsqueda
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter((product) => {
        const name = product.name || '';
        const description = product.description || '';
        return (
          name.toLowerCase().includes(term) ||
          description.toLowerCase().includes(term) ||
          String(product.id || product.referenceId).includes(term) ||
          (product.sku && product.sku.toLowerCase().includes(term))
        );
      });
    }
    
    return filtered;
  }, [products, typeFilter, statusFilter, search]);

  const getProductTypeLabel = (type) => {
    const labels = {
      course: 'Curso',
      event: 'Evento',
      item: 'Item',
      items: 'Item',
      physical: 'Item',
      consult: 'Asesoría'
    };
    return labels[type] || type;
  };

  const getProductTypeIcon = (type) => {
    const icons = {
      course: 'bi-mortarboard-fill',
      event: 'bi-calendar-event-fill',
      item: 'bi-box-seam-fill',
      items: 'bi-box-seam-fill',
      physical: 'bi-box-seam-fill',
      consult: 'bi-person-video3-fill'
    };
    return icons[type] || 'bi-cart-fill';
  };

  const getStatusBadge = (product) => {
    if (product.status === 'pending' || !product.isProduct) {
      return { label: 'Pendiente', variant: 'warning' };
    }
    const badges = {
      active: { label: 'Activo', variant: 'success' },
      inactive: { label: 'Inactivo', variant: 'secondary' },
      draft: { label: 'Borrador', variant: 'warning' }
    };
    return badges[product.status] || { label: product.status, variant: 'secondary' };
  };

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "products", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="APP-container"><div class="APP-header"><div class="APP-header-content"><h1 class="APP-title"><i class="bi-cart-fill text-primary"></i>Gestión de Productos</h1><p class="APP-subtitle">Administra todos tus productos: cursos, eventos, items y asesorías en un solo lugar.</p></div><div class="APP-actions">${__h(Button, {variant: "outline-success", onClick: () => setShowShippingSettings((open) => !open), children: __lazy(() => __html`<i class="bi-truck me-2"></i>Envío gratis a partir de:`)})}${__h(Button, {variant: "primary", onClick: handleRefresh, disabled: isRefreshing, children: __lazy(() => __html`${isRefreshing ? (
                    __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Actualizando`
                  ) : (
                    __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                  )}`)})}</div></div>${showShippingSettings && (
              __html`<section class="APP-shipping-panel"><h2 class="APP-shipping-title">Envíos coordinados por WhatsApp</h2><p class="APP-shipping-help">El monto se muestra en la tienda como “Envío gratis a partir de”. El número se usa en botones y correos para que el comprador coordine la entrega.</p>${loadingShipping ? (
                  __h(Spinner, {animation: "border", size: "sm"})
                ) : (
                  __h(Form, {className: "APP-shipping-form", onSubmit: (e) => {
                      e.preventDefault();
                      handleSaveShippingSettings();
                    }, children: __lazy(() => __html`${__h(Form.Group, {className: "APP-shipping-field", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Envío gratis a partir de ($)`)})}${__h(Form.Control, {type: "number", min: "0", step: "0.01", placeholder: "Ej: 50000", value: freeShippingAmount, onChange: (e) => setFreeShippingAmount(e.target.value), disabled: !hasEditProducts})}${__h(Form.Text, {children: __lazy(() => __html`Dejá vacío para no mostrar el umbral. Cero también lo oculta.`)})}`)})}${__h(Form.Group, {className: "APP-shipping-field", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`WhatsApp de coordinación`)})}${__h(Form.Control, {type: "tel", placeholder: "Ej: 11 1234-5678 o +54 9 11...", value: whatsappPhone, onChange: (e) => setWhatsappPhone(e.target.value), disabled: !hasEditProducts})}${__h(Form.Text, {children: __lazy(() => __html`Sin este número no aparecen los botones de WhatsApp en web ni en mails.`)})}`)})}${hasEditProducts && (
                      __h(Button, {type: "submit", variant: "success", disabled: savingShipping, children: __lazy(() => __html`${savingShipping ? 'Guardando…' : 'Guardar'}`)})
                    )}`)})
                )}</section>`
            )}<section class="APP-stats-section"><div class="APP-stats-grid">${__h(StatsCard, {icon: "bi-cart-fill", label: "Total productos", value: loadingStats ? '--' : stats.total, variant: "primary"})}${__h(StatsCard, {icon: "bi-check-circle-fill", label: "Activos", value: loadingStats ? '--' : stats.active, variant: "success"})}${__h(StatsCard, {icon: "bi-pause-circle-fill", label: "Inactivos", value: loadingStats ? '--' : stats.inactive, variant: "warning"})}${__h(StatsCard, {icon: "bi-file-earmark-text-fill", label: "Borradores", value: loadingStats ? '--' : stats.draft, variant: "muted"})}</div></section><section class="APP-filters-section"><div class="APP-filters-card"><div class="APP-filters-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por nombre, descripción, SKU o ID...", value: search, onChange: (e) => setSearch(e.target.value), className: "APP-search-input"})}${__h(Form.Select, {value: typeFilter, onChange: (e) => setTypeFilter(e.target.value), className: "APP-filter-select", children: __lazy(() => __html`<option value="all">Todos los tipos</option><option value="course">Cursos</option><option value="event">Eventos</option><option value="item">Items</option><option value="consult">Asesorías</option><option value="pending">Pendientes de activar</option>`)})}${__h(Form.Select, {value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), className: "APP-filter-select", children: __lazy(() => __html`<option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option><option value="draft">Borradores</option><option value="pending">Pendientes</option>`)})}${search && (
                    __h(Button, {variant: "outline-secondary", onClick: () => setSearch(''), size: "sm", children: __lazy(() => __html`Limpiar`)})
                  )}</div></div></section><section class="APP-products-section">${loadingProducts ? (
                __html`<div class="APP-loading">${__h(Spinner, {animation: "border", variant: "primary"})}<p>Cargando productos...</p></div>`
              ) : filteredProducts.length === 0 ? (
                __h(EmptyState, {})
              ) : (
                __html`<div class="APP-table-container">${__h(Table, {striped: true, bordered: true, hover: true, responsive: true, children: __lazy(() => __html`<thead><tr><th>Tipo</th><th>Nombre</th><th>Descripción</th><th>Precio</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${filteredProducts.map((product) => {
                        const type = product.type || product.productType || 'item';
                        const typeLabel = getProductTypeLabel(type);
                        const typeIcon = getProductTypeIcon(type);
                        const statusBadge = getStatusBadge(product);
                        // Verificar si es pendiente: tiene status 'pending' O no tiene isProduct o isProduct es false
                        const isPending = product.status === 'pending' || product.isProduct === false || product.isProduct === undefined;
                        
                        // Generar una clave única para evitar duplicados
                        const uniqueKey = product.isProduct 
                          ? `product-${product.id}` 
                          : `${product.type || 'pending'}-${product.referenceId}`;

                        return (
                          __html`<tr${__attr("data-key", uniqueKey)}><td>${__h(Badge, {className: `APP-type-badge APP-type-badge-${type}`, children: __lazy(() => __html`<i${__attr("class", `bi ${typeIcon} me-1`)}></i>${typeLabel}`)})}</td><td><strong>${product.name || 'Sin nombre'}</strong></td><td><span class="APP-description-cell">${product.description || 'Sin descripción'}</span></td><td>${isPending ? (
                                __html`<span class="text-muted">--</span>`
                              ) : (
                                __html`<strong class="text-success">${formatARS(parseFloat(product.price || 0))}</strong>`
                              )}</td><td>${__h(Badge, {bg: statusBadge.variant, children: __lazy(() => __html`${statusBadge.label}`)})}</td><td><div class="APP-actions-cell">${isPending && (
                                  __html`<button class="APP-btn-activate"${__on("click", () => {
                                      if (hasCreateProducts) {
                                        handleActivateAsProduct(product);
                                      } else {
                                        notify({
                                          title: 'Permisos insuficientes',
                                          message: 'No tienes permisos para activar productos.',
                                          variant: 'error',
                                        });
                                      }
                                    })} title="Activar como producto"><i class="bi-check-circle"></i><span>Activar</span></button>`
                                )}${!isPending && product.status === 'draft' && hasEditProducts && (
                                  __html`<button class="APP-btn-activate-draft"${__on("click", () => handleToggleProductStatus(product.id, product.status))} title="Activar producto (cambiar de borrador a activo)"><i class="bi-check-circle-fill"></i><span>Activar</span></button>`
                                )}${!isPending && product.status === 'active' && hasEditProducts && (
                                  __html`<button class="APP-btn-deactivate"${__on("click", () => handleToggleProductStatus(product.id, product.status))} title="Desactivar producto"><i class="bi-pause-circle-fill"></i><span>Desactivar</span></button>`
                                )}${!isPending && product.status === 'inactive' && hasEditProducts && (
                                  __html`<button class="APP-btn-activate"${__on("click", () => handleToggleProductStatus(product.id, product.status))} title="Activar producto"><i class="bi-play-circle-fill"></i><span>Activar</span></button>`
                                )}${!isPending && hasEditProducts && (
                                  __html`<button class="APP-btn-price"${__on("click", () => handleEditPrice(product))} title="Editar precio del producto"><i class="bi-cash-coin"></i><span>Precio</span></button>`
                                )}<button class="APP-btn-detail"${__on("click", () => {
                                    const type = product.type || product.productType;
                                    const refId = product.referenceId || product.id;
                                    if (type === 'course') {
                                      navigate(`/admin/courses/${refId}`);
                                    } else if (type === 'event') {
                                      navigate(`/admin/events/${refId}`);
                                    } else if (['item', 'items', 'physical'].includes(type)) {
                                      navigate(`/admin/items/${refId}`);
                                    } else {
                                      navigate(`/admin/products/${product.id}`);
                                    }
                                  })} title="Ver detalle"><i class="bi-box-arrow-in-right"></i><span>Ver detalle</span></button></div></td></tr>`
                        );
                      })}</tbody>`)})}</div>`
              )}</section>${hasViewBundles && (
              __html`<section class="APP-bundles-section"><div class="APP-bundles-container"><div class="APP-bundles-header"${__on("click", () => setExpandedBundles(!expandedBundles))}><div><h2 class="APP-bundles-title"><i${__attr("class", `bi-chevron-${expandedBundles ? 'down' : 'right'} APP-bundles-chevron`)}></i>Bundles de Productos</h2>${expandedBundles && (
                        __html`<p class="APP-bundles-subtitle">Combina múltiples productos en paquetes con descuentos especiales.</p>`
                      )}</div>${expandedBundles && hasCreateBundles && (
                      __h(Button, {variant: "primary", onClick: (e) => { 
                          e.stopPropagation(); 
                          handleOpenBundleModal(); 
                        }, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Bundle`)})
                    )}</div>${expandedBundles && (
                    __html`<div class="APP-bundles-content"><div class="APP-bundles-stats"><div class="APP-bundles-stat-item"><span class="APP-bundles-stat-label">Total:</span><span class="APP-bundles-stat-value">${bundleStats.total}</span></div><div class="APP-bundles-stat-item"><span class="APP-bundles-stat-label">Activos:</span><span class="APP-bundles-stat-value text-success">${bundleStats.active}</span></div><div class="APP-bundles-stat-item"><span class="APP-bundles-stat-label">Inactivos:</span><span class="APP-bundles-stat-value text-muted">${bundleStats.inactive}</span></div></div>${loadingBundles ? (
                        __html`<div class="APP-loading">${__h(Spinner, {animation: "border", variant: "primary"})}<p>Cargando bundles...</p></div>`
                      ) : bundles.length === 0 ? (
                        __html`<div class="APP-empty-state"><i class="bi-boxes APP-empty-icon"></i><h5 class="APP-empty-title">Aún no hay bundles</h5><p class="APP-empty-description">Crea tu primer bundle combinando múltiples productos con descuentos especiales.</p></div>`
                      ) : (
                        __html`<div class="APP-table-container">${__h(Table, {striped: true, bordered: true, hover: true, responsive: true, children: __lazy(() => __html`<thead><tr><th>Nombre</th><th>Descripción</th><th>Precio</th><th>Descuento</th><th>Productos</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${bundles.map((bundle) => (
                                __html`<tr${__attr("data-key", bundle.id)}><td><strong>${bundle.nombre}</strong></td><td><span class="APP-description-cell">${bundle.descripcion || 'Sin descripción'}</span></td><td><strong class="text-success">${formatARS(parseFloat(bundle.price || 0))}</strong></td><td>${bundle.discountPercent > 0 ? (
                                      __h(Badge, {bg: "info", children: __lazy(() => __html`-${bundle.discountPercent}%`)})
                                    ) : (
                                      __html`<span class="text-muted">Sin descuento</span>`
                                    )}</td><td>${__h(Badge, {bg: "secondary", children: __lazy(() => __html`${bundle.productsCount || bundle.products?.length || 0} productos`)})}</td><td>${__h(Badge, {bg: bundle.status === 'active' ? 'success' : 'secondary', children: __lazy(() => __html`${bundle.status === 'active' ? 'Activo' : 'Inactivo'}`)})}</td><td><div class="APP-actions-cell">${hasEditBundles && (
                                        __html`<button class="APP-btn-edit"${__on("click", () => handleOpenBundleModal(bundle))} title="Editar bundle"><i class="bi-pencil"></i><span>Editar</span></button>`
                                      )}</div></td></tr>`
                              ))}</tbody>`)})}</div>`
                      )}</div>`
                  )}</div></section>`
            )}</div></main></div>${__h(Modal, {show: showActivateModal, onHide: () => !activating && setShowActivateModal(false), children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-check-circle me-2"></i>Activar como producto`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${selectedItem && (
            __html`<div class="mb-3"><strong>Elemento:</strong> ${selectedItem.name}</div><div class="mb-3"><strong>Tipo:</strong> ${getProductTypeLabel(selectedItem.type)}</div>${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Precio <span class="text-danger">*</span>`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", value: activatePrice, onChange: (e) => setActivatePrice(e.target.value), placeholder: "0.00", disabled: activating})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`Ingresa el precio del producto en pesos argentinos (ARS)`)})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 3, value: activateDescription, onChange: (e) => setActivateDescription(e.target.value), placeholder: "Descripción del producto (opcional)", disabled: activating})}`)})}`
          )}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowActivateModal(false), disabled: activating, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "success", onClick: handleConfirmActivate, disabled: activating || !activatePrice, children: __lazy(() => __html`${activating ? (
              __html`${__h(Spinner, {as: "span", animation: "border", size: "sm", role: "status", "aria-hidden": "true", className: "me-2"})}Activando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Activar`
            )}`)})}`)})}`)})}${__h(Modal, {show: showPriceModal, onHide: () => !updatingPrice && setShowPriceModal(false), children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-cash-coin me-2"></i>Editar Precio`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${selectedProductForPrice && (
            __html`<div class="mb-3"><strong>Producto:</strong> ${selectedProductForPrice.name}</div><div class="mb-3"><strong>Precio actual:</strong> ${formatARS(parseFloat(selectedProductForPrice.price || 0))}</div>${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nuevo Precio <span class="text-danger">*</span>`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", value: editPrice, onChange: (e) => setEditPrice(e.target.value), placeholder: "0.00", disabled: updatingPrice})}${__h(Form.Text, {className: "text-muted", children: __lazy(() => __html`Ingresa el nuevo precio del producto en pesos argentinos (ARS)`)})}`)})}`
          )}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowPriceModal(false), disabled: updatingPrice, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleUpdatePrice, disabled: updatingPrice || !editPrice, children: __lazy(() => __html`${updatingPrice ? (
              __html`${__h(Spinner, {as: "span", animation: "border", size: "sm", role: "status", "aria-hidden": "true", className: "me-2"})}Actualizando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Actualizar Precio`
            )}`)})}`)})}`)})}${__h(Modal, {show: showBundleModal, onHide: () => !savingBundle && setShowBundleModal(false), size: "lg", children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-boxes me-2"></i>${editingBundle ? 'Editar Bundle' : 'Crear Bundle'}`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre del Bundle <span class="text-danger">*</span>`)})}${__h(Form.Control, {type: "text", value: bundleFormData.nombre, onChange: (e) => setBundleFormData({ ...bundleFormData, nombre: e.target.value }), placeholder: "Ej: Paquete Premium", disabled: savingBundle})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 3, value: bundleFormData.descripcion, onChange: (e) => setBundleFormData({ ...bundleFormData, descripcion: e.target.value }), placeholder: "Descripción del bundle...", disabled: savingBundle})}`)})}<div class="row">${__h(Form.Group, {className: "mb-3 col-md-6", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Precio <span class="text-danger">*</span>`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", value: bundleFormData.price, onChange: (e) => setBundleFormData({ ...bundleFormData, price: e.target.value }), placeholder: "0.00", disabled: savingBundle})}`)})}${__h(Form.Group, {className: "mb-3 col-md-6", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descuento (%)`)})}${__h(Form.Control, {type: "number", step: "0.01", min: "0", max: "100", value: bundleFormData.discountPercent, onChange: (e) => setBundleFormData({ ...bundleFormData, discountPercent: e.target.value }), placeholder: "0", disabled: savingBundle})}`)})}</div>${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Estado`)})}${__h(Form.Select, {value: bundleFormData.status, onChange: (e) => setBundleFormData({ ...bundleFormData, status: e.target.value }), disabled: savingBundle, children: __lazy(() => __html`<option value="inactive">Inactivo</option><option value="active">Activo</option>`)})}`)})}<hr>${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Seleccionar Productos <span class="text-danger">*</span>`)})}${__h(Form.Control, {type: "text", placeholder: "Buscar productos por nombre, descripción o SKU...", value: productSearch, onChange: (e) => setProductSearch(e.target.value), className: "mb-3", disabled: savingBundle})}<div class="APP-products-selection"${__attr("style", { maxHeight: '300px', overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: '0.375rem', padding: '0.5rem' })}>${filteredAvailableProducts.length === 0 ? (
                  __html`<p class="text-muted text-center mb-0">No hay productos disponibles</p>`
                ) : (
                  filteredAvailableProducts.map((product) => {
                    const isSelected = selectedProducts.includes(product.id);
                    return (
                      __html`<div${__attr("data-key", product.id)}${__attr("class", `APP-product-selection-item ${isSelected ? 'selected' : ''}`)}${__on("click", () => !savingBundle && toggleProductSelection(product.id))}${__attr("style", {
                          padding: '0.75rem',
                          marginBottom: '0.5rem',
                          border: `2px solid ${isSelected ? '#2563eb' : '#dee2e6'}`,
                          borderRadius: '0.375rem',
                          cursor: 'pointer',
                          backgroundColor: isSelected ? '#eff6ff' : 'white',
                          transition: 'all 0.2s'
                        })}><div class="d-flex justify-content-between align-items-center"><div class="flex-grow-1"><div class="d-flex align-items-center gap-2">${__h(Form.Check, {type: "checkbox", checked: isSelected, onChange: () => {}, onClick: (e) => e.stopPropagation()})}<div><strong>${product.name}</strong><div class="text-muted small">${formatARS(parseFloat(product.price || 0))} • ${getProductTypeLabel(product.type)}</div></div></div></div>${isSelected && (
                            __h(Form.Control, {type: "number", min: "1", value: productQuantities[product.id] || 1, onChange: (e) => {
                                const qty = parseInt(e.target.value) || 1;
                                setProductQuantities({
                                  ...productQuantities,
                                  [product.id]: qty
                                });
                              }, onClick: (e) => e.stopPropagation(), style: { width: '80px' }, disabled: savingBundle})
                          )}</div></div>`
                    );
                  })
                )}</div>${selectedProducts.length > 0 && (
                __html`<div class="mt-2"><small class="text-muted">${selectedProducts.length} producto(s) seleccionado(s)</small></div>`
              )}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowBundleModal(false), disabled: savingBundle, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleSaveBundle, disabled: savingBundle || !bundleFormData.nombre || !bundleFormData.price || selectedProducts.length === 0, children: __lazy(() => __html`${savingBundle ? (
              __html`${__h(Spinner, {as: "span", animation: "border", size: "sm", role: "status", "aria-hidden": "true", className: "me-2"})}${editingBundle ? 'Actualizando...' : 'Creando...'}`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>${editingBundle ? 'Actualizar Bundle' : 'Crear Bundle'}`
            )}`)})}`)})}`)})}</div>`
  );
};

const AdminProductsPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminProductsPageInner, {})}`)})
);

export default AdminProductsPage;
