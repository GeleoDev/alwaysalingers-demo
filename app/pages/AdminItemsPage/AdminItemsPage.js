import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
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
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';


import { logError } from '../../utils/logger.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const ItemSkeleton = () => (
  __html`<div class="AIP-skeleton"><div class="AIP-skeleton-image"></div><div class="AIP-skeleton-body"><div class="AIP-skeleton-line AIP-skeleton-line--short"></div><div class="AIP-skeleton-line AIP-skeleton-line--medium"></div><div class="AIP-skeleton-line AIP-skeleton-line--long"></div></div></div>`
);

const StatsCard = ({ icon, label, value, variant }) => (
  __html`<div class="AIP-stat-card"><div${__attr("class", classNames('AIP-stat-icon', `AIP-stat-icon--${variant}`))}><i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i></div><div class="AIP-stat-content"><div class="AIP-stat-value">${value}</div><div class="AIP-stat-label">${label}</div></div></div>`
);

const EmptyState = ({ onCreate, showArchived }) => (
  __html`<div class="AIP-empty-state"><i class="bi-box-seam AIP-empty-icon"></i><h5 class="AIP-empty-title">${showArchived ? 'Aún no hay items archivados' : 'Aún no hay items'}</h5><p class="AIP-empty-description">${showArchived
        ? 'No hay items archivados en este momento.'
        : 'Crea tu primer item para comenzar a gestionar tu inventario.'}</p>${!showArchived && (
      __h(Button, {variant: "primary", onClick: onCreate, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear item`)})
    )}</div>`
);

const AdminItemsPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos específicos de items
  const hasViewPanel = useMemo(() => hasPermission(user, PERMISSION_IDS.PANEL_ITEMS), [user]);
  const hasViewItems = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_ITEMS), [user]);
  const hasCreateItems = useMemo(() => hasPermission(user, PERMISSION_IDS.CREAR_ITEMS), [user]);
  const hasArchiveItems = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_ITEMS), [user]);

  // Si no tiene permiso para ver el panel, redirigir
  useEffect(() => {
    if (user && !hasViewPanel && !hasViewItems) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de items.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewPanel, hasViewItems, navigate, notify]);

  const [stats, setStats] = useState({ 
    totalItems: 0, 
    activeItems: 0, 
    archivedItems: 0,
    totalStock: 0 
  });
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingItems, setLoadingItems] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createItemName, setCreateItemName] = useState('');
  const [createItemCategory, setCreateItemCategory] = useState('');
  const [creatingItem, setCreatingItem] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState(false);

  const fetchStats = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingStats(true);
    try {
      const response = await fetch(buildApiUrl('/api/items/stats'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Error al cargar estadísticas (${response.status})`);
      }
      const data = await response.json();
      setStats({
        totalItems: data.totalItems ?? 0,
        activeItems: data.activeItems ?? 0,
        archivedItems: data.archivedItems ?? 0,
        totalStock: data.totalStock ?? 0,
      });
    } catch (error) {
      logError('[AdminItemsPage] Error fetching stats:', error);
      notify({
        title: 'No pudimos obtener las estadísticas',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchCategories = async () => {
    if (!token) return;
    try {
      const response = await fetch(buildApiUrl('/api/categorias'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Error al cargar categorías (${response.status})`);
      }
      const data = await response.json();
      setCategories(Array.isArray(data.categorias) ? data.categorias : []);
    } catch (error) {
      logError('[AdminItemsPage] Error fetching categories:', error);
      notify({
        title: 'Error al cargar categorías',
        message: error.message,
        variant: 'error',
      });
    }
  };

  const fetchItems = async (isRefresh = false) => {
    if (!token) return;
    if (!isRefresh) setLoadingItems(true);
    try {
      const url = buildApiUrl(`/api/items?archived=${showArchived}`);
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`Error al cargar los items (${response.status})`);
      }
      const data = await response.json();
      const itemsList = Array.isArray(data.items) ? data.items : [];
      setItems(itemsList);
    } catch (error) {
      logError('[AdminItemsPage] Error fetching items:', error);
      notify({
        title: 'No pudimos cargar los items',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoadingItems(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    
    const loadData = async () => {
      if (isMounted) {
        await Promise.all([fetchStats(), fetchItems(), fetchCategories()]);
      }
    };
    
    loadData();
    
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, showArchived]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchStats(true), fetchItems(true), fetchCategories()]);
    setIsRefreshing(false);
    notify({
      title: 'Datos actualizados',
      message: 'La lista de items y estadísticas se sincronizaron correctamente.',
      variant: 'success',
    });
  };

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      const name = item.NombreItem || '';
      const sku = item.sku || '';
      return (
        name.toLowerCase().includes(term) ||
        sku.toLowerCase().includes(term) ||
        String(item.id).includes(term)
      );
    });
  }, [items, search]);

  const handleCreateItem = () => {
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    setCreateItemName('');
    setCreateItemCategory('');
  };

  const handleSubmitCreateItem = async (event) => {
    event.preventDefault();
    if (!createItemName.trim() || !createItemCategory) {
      notify({
        title: 'Campos requeridos',
        message: 'Por favor ingresa un nombre y selecciona una categoría.',
        variant: 'warning',
      });
      return;
    }

    setCreatingItem(true);
    try {
      const response = await fetch(buildApiUrl('/api/items'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          NombreItem: createItemName.trim(),
          IDCategoria: parseInt(createItemCategory)
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al crear item (${response.status})`);
      }

      const data = await response.json();
      notify({
        title: 'Item creado',
        message: 'El item se creó exitosamente. Redirigiendo al detalle...',
        variant: 'success',
      });

      handleCloseCreateModal();
      await Promise.all([fetchStats(true), fetchItems(true)]);
      
      if (data.item?.id) {
        setTimeout(() => {
          navigate(`/admin/items/${data.item.id}`);
        }, 1000);
      }
    } catch (error) {
      notify({
        title: 'Error al crear item',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setCreatingItem(false);
    }
  };

  const handleCreateCategory = () => {
    setShowCategoryModal(true);
  };

  const handleCloseCategoryModal = () => {
    setShowCategoryModal(false);
    setCategoryName('');
    setCategoryDescription('');
  };

  const handleSubmitCreateCategory = async (event) => {
    event.preventDefault();
    if (!categoryName.trim()) {
      notify({
        title: 'Nombre requerido',
        message: 'Por favor ingresa un nombre para la categoría.',
        variant: 'warning',
      });
      return;
    }

    setCreatingCategory(true);
    try {
      const response = await fetch(buildApiUrl('/api/categorias'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          NombreCategoria: categoryName.trim(),
          descripcion: categoryDescription.trim() || null
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al crear categoría (${response.status})`);
      }

      notify({
        title: 'Categoría creada',
        message: 'La categoría se creó exitosamente.',
        variant: 'success',
      });

      handleCloseCategoryModal();
      await fetchCategories();
    } catch (error) {
      notify({
        title: 'Error al crear categoría',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleViewArchived = () => {
    setShowArchived(!showArchived);
  };

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "items", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AIP-container"><div class="AIP-header"><div class="AIP-header-content"><h1 class="AIP-title"><i class="bi-box-seam-fill text-primary"></i>Gestión de Items</h1><p class="AIP-subtitle">Administra tu inventario, controla el stock y gestiona tus productos.</p></div><div class="AIP-actions">${hasArchiveItems && (
              __h(Button, {variant: showArchived ? 'secondary' : 'outline-secondary', onClick: handleViewArchived, children: __lazy(() => __html`<i class="bi-archive me-2"></i>${showArchived ? 'Ver activos' : 'Ver archivados'}`)})
              )}${hasCreateItems && (
              __h(Button, {variant: "primary", onClick: handleCreateItem, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear item`)})
              )}</div></div><section class="AIP-stats-section"><div class="AIP-stats-grid">${__h(StatsCard, {icon: "bi-box-seam-fill", label: "Total items", value: loadingStats ? '--' : stats.totalItems, variant: "primary"})}${__h(StatsCard, {icon: "bi-check-circle-fill", label: "Items activos", value: loadingStats ? '--' : stats.activeItems, variant: "success"})}${__h(StatsCard, {icon: "bi-archive-fill", label: "Items archivados", value: loadingStats ? '--' : stats.archivedItems, variant: "muted"})}${__h(StatsCard, {icon: "bi-stack", label: "Stock total", value: loadingStats ? '--' : stats.totalStock, variant: "info"})}</div></section><section class="AIP-search-section"><div class="AIP-search-card"><div class="AIP-search-content">${__h(Form.Control, {type: "search", placeholder: "Buscar por nombre, SKU o ID...", value: search, onChange: (event) => setSearch(event.target.value), className: "AIP-search-input"})}<div class="AIP-search-actions">${__h(Button, {variant: "outline-primary", onClick: () => setSearch(''), disabled: !search, size: "sm", children: __lazy(() => __html`Limpiar`)})}${__h(Button, {variant: "primary", onClick: handleRefresh, disabled: isRefreshing, size: "sm", children: __lazy(() => __html`${isRefreshing ? (
                      __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Actualizando`
                    ) : (
                      __html`<i class="bi-arrow-repeat me-2"></i>Actualizar`
                    )}`)})}</div></div></div></section><section class="AIP-categories-section"><div class="AIP-categories-header"${__on("click", () => setExpandedCategories(!expandedCategories))}><h2 class="AIP-categories-title"><i${__attr("class", `bi-chevron-${expandedCategories ? 'down' : 'right'} me-2`)}></i>Categorías</h2>${hasPermission(user, PERMISSION_IDS.CREAR_CATEGORIA) && (
                __h(Button, {variant: "outline-primary", size: "sm", onClick: (e) => {
                    e.stopPropagation();
                    handleCreateCategory();
                  }, children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear categoría`)})
              )}</div>${expandedCategories && (
              __html`<div class="AIP-categories-grid">${categories.length === 0 ? (
                  __html`<p class="text-muted">No hay categorías creadas.</p>`
                ) : (
                  categories.map((category) => (
                    __html`<div${__attr("data-key", category.id)} class="AIP-category-card"><h5>${category.NombreCategoria}</h5>${category.descripcion && __html`<p class="text-muted small">${category.descripcion}</p>`}</div>`
                  ))
                )}</div>`
            )}</section><section class="AIP-items-section">${loadingItems ? (
              __html`<div class="AIP-items-grid">${Array.from({ length: 6 }).map((_, index) => (
                  __h(ItemSkeleton, {}, index)
                ))}</div>`
            ) : filteredItems.length === 0 ? (
              __h(EmptyState, {onCreate: handleCreateItem, showArchived: showArchived})
            ) : (
              __html`<div class="AIP-items-grid">${filteredItems.map((item) => {
                    const imageUrl = item.images && item.images.length > 0 
                      ? resolveImageUrl(item.images[0].image_url)
                      : resolveImageUrl(item.ImagenesItems);

                    return (
                      __html`<div${__attr("data-key", item.id)} class="AIP-item-card">${imageUrl ? (
                          __html`<img${__attr("src", imageUrl)}${__attr("alt", item.NombreItem || 'Item')} class="AIP-item-image">`
                        ) : (
                          __html`<div class="AIP-item-image-placeholder"><i class="bi-box-seam"></i></div>`
                        )}<div class="AIP-item-body"><div class="AIP-item-badges">${__h(Badge, {bg: item.is_active ? 'success' : 'secondary', children: __lazy(() => __html`${item.is_active ? 'Activo' : 'Inactivo'}`)})}${item.archivado && __h(Badge, {bg: "dark", children: __lazy(() => __html`Archivado`)})}${item.Oferta && __h(Badge, {bg: "info", children: __lazy(() => __html`En oferta`)})}</div><h3 class="AIP-item-title">${item.NombreItem || 'Item sin nombre'}</h3><p class="AIP-item-sku">SKU: ${item.sku || 'N/A'}</p><div class="AIP-item-stats"><span class="AIP-item-stat-item"><i class="bi-stack"></i>Stock: ${item.stockdisponible ?? 0}</span>${item.categoria && (
                              __html`<span class="AIP-item-stat-item"><i class="bi-tag"></i>${item.categoria.NombreCategoria}</span>`
                            )}</div>${__h(Button, {variant: "primary", className: "AIP-item-action", onClick: () => navigate(`/admin/items/${item.id}`), children: __lazy(() => __html`<i class="bi-box-arrow-in-right me-2"></i>Ver detalle`)})}</div></div>`
                    );
                  })}</div>`
            )}</section></div></main></div>${__h(Modal, {show: showCreateModal, onHide: handleCloseCreateModal, centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-plus-circle me-2"></i>Crear Nuevo Item`)})}`)})}${__h(Form, {onSubmit: handleSubmitCreateItem, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre del Item *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el nombre del item", value: createItemName, onChange: (event) => setCreateItemName(event.target.value), required: true, autoFocus: true, maxLength: 100, disabled: creatingItem})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Categoría *`)})}${__h(Form.Select, {value: createItemCategory, onChange: (event) => setCreateItemCategory(event.target.value), required: true, disabled: creatingItem, children: __lazy(() => __html`<option value="">Selecciona una categoría</option>${categories.map((cat) => (
                  __html`<option${__attr("data-key", cat.id)}${__attr("value", cat.id)}>${cat.NombreCategoria}</option>`
                ))}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: handleCloseCreateModal, disabled: creatingItem, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingItem || !createItemName.trim() || !createItemCategory, children: __lazy(() => __html`${creatingItem ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear Item`
              )}`)})}`)})}`)})}`)})}${__h(Modal, {show: showCategoryModal, onHide: handleCloseCategoryModal, centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`<i class="bi-tag me-2"></i>Crear Nueva Categoría`)})}`)})}${__h(Form, {onSubmit: handleSubmitCreateCategory, children: __lazy(() => __html`${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre de la Categoría *`)})}${__h(Form.Control, {type: "text", placeholder: "Ingresa el nombre de la categoría", value: categoryName, onChange: (event) => setCategoryName(event.target.value), required: true, autoFocus: true, maxLength: 100, disabled: creatingCategory})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Descripción`)})}${__h(Form.Control, {as: "textarea", rows: 3, placeholder: "Ingresa una descripción (opcional)", value: categoryDescription, onChange: (event) => setCategoryDescription(event.target.value), maxLength: 500, disabled: creatingCategory})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: handleCloseCategoryModal, disabled: creatingCategory, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", type: "submit", disabled: creatingCategory || !categoryName.trim(), children: __lazy(() => __html`${creatingCategory ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creando...`
              ) : (
                __html`<i class="bi-check-circle me-2"></i>Crear Categoría`
              )}`)})}`)})}`)})}`)})}</div>`
  );
};

const AdminItemsPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminItemsPageInner, {})}`)})
);

export default AdminItemsPage;

