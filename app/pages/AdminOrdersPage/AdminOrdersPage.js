import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useMemo, useState, Fragment } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { classNames as classNames } from '../../lib/vendor.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Table,
  Dropdown,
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

const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatPrice = (price, currency = 'ARS') => {
  if (!price && price !== 0) return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(0);
  const numPrice = parseFloat(price);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: currency || 'ARS'
  }).format(numPrice);
};

const getStatusBadge = (status) => {
  const statusMap = {
    'pending': { label: 'Pendiente', variant: 'warning' },
    'processing': { label: 'Procesando', variant: 'info' },
    'paid': { label: 'Pagado', variant: 'success' },
    'completed': { label: 'Completado', variant: 'success' },
    'canceled': { label: 'Cancelado', variant: 'danger' },
    'refunded': { label: 'Reembolsado', variant: 'secondary' },
    'failed': { label: 'Fallido', variant: 'danger' },
  };
  const statusInfo = statusMap[status] || { label: status, variant: 'secondary' };
  return __h(Badge, {bg: statusInfo.variant, children: __lazy(() => __html`${statusInfo.label}`)});
};

const getFulfillmentBadge = (status) => {
  if (!status) return null;
  const statusLower = status.toLowerCase();
  let variant = 'secondary';
  let icon = 'bi-box';
  
  if (statusLower.includes('tomando') || statusLower.includes('preparando')) {
    variant = 'warning';
    icon = 'bi-hourglass-split';
  } else if (statusLower.includes('despachado') || statusLower.includes('enviado')) {
    variant = 'info';
    icon = 'bi-truck';
  } else if (statusLower.includes('camino') || statusLower.includes('transito')) {
    variant = 'primary';
    icon = 'bi-geo-alt';
  } else if (statusLower.includes('entregado') || statusLower.includes('recibido')) {
    variant = 'success';
    icon = 'bi-check-circle';
  }
  
  return (
    __h(Badge, {bg: variant, className: "d-flex align-items-center gap-1 order-fulfillment-badge", children: __lazy(() => __html`<i${__attr("class", `bi ${icon}`)} aria-hidden="true"></i>${status}`)})
  );
};

const getProductTypeLabel = (type) => {
  const typeMap = {
    'course': 'Curso',
    'event': 'Evento',
    'item': 'Item',
    'items': 'Item',
    'physical': 'Item',
    'asesoria': 'Asesoría',
    'consult': 'Asesoría'
  };
  return typeMap[type] || 'Producto';
};

const isPhysicalLine = (item) =>
  item.productType === 'item' || item.productType === 'items' || item.productType === 'physical';

const fulfillmentRank = (status) => {
  const s = (status || '').toLowerCase();
  if (s.includes('tomando') || s.includes('preparando')) return 0;
  if (s.includes('despachado') || s.includes('enviado')) return 1;
  if (s.includes('camino') || s.includes('transito')) return 2;
  if (s.includes('entregado') || s.includes('recibido')) return 3;
  return 0;
};

/** Un solo estado logístico por pedido (vista admin). */
const resolveOrderFulfillment = (items) => {
  const physical = (items || []).filter((it) => isPhysicalLine(it) && it.fulfillmentStatus);
  if (physical.length === 0) return null;

  const uniqueStatuses = [...new Set(physical.map((it) => String(it.fulfillmentStatus).trim()))];
  const status = uniqueStatuses.reduce((prev, curr) =>
    fulfillmentRank(prev) <= fulfillmentRank(curr) ? prev : curr,
  );

  const trackingNumbers = [...new Set(physical.map((it) => it.trackingNumber).filter(Boolean))];

  return {
    status,
    trackingNumber:
      trackingNumbers.length === 1
        ? trackingNumbers[0]
        : trackingNumbers.length > 1
          ? trackingNumbers.join(' · ')
          : null,
    physicalCount: physical.length,
  };
};

const AdminOrdersPageInner = () => {
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();
  const navigate = useNavigate();

  // Verificar permisos
  const hasViewOrders = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PEDIDOS), [user]);
  const hasManageOrders = useMemo(() => hasPermission(user, PERMISSION_IDS.GESTIONAR_PEDIDOS), [user]);
  const hasUpdateFulfillment = useMemo(() => hasPermission(user, PERMISSION_IDS.ACTUALIZAR_ESTADO_PEDIDO), [user]);

  // Si no tiene permiso, redirigir
  useEffect(() => {
    if (user && !hasViewOrders && !hasManageOrders) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para acceder a la gestión de pedidos.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewOrders, hasManageOrders, navigate, notify]);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [showFulfillmentModal, setShowFulfillmentModal] = useState(false);
  const [fulfillmentOrder, setFulfillmentOrder] = useState(null);
  const [fulfillmentStatus, setFulfillmentStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [updating, setUpdating] = useState(false);
  const [filter, setFilter] = useState('all'); // all, physical, pending

  const fetchOrders = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl('/api/orders/admin/list'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Error al cargar pedidos (${response.status})`);
      }

      const data = await response.json();
      setOrders(data.orders || []);
    } catch (error) {
      logError('[AdminOrdersPage] Error fetching orders:', error);
      notify({
        title: 'Error al cargar pedidos',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [token]);

  const closeFulfillmentModal = () => {
    setShowFulfillmentModal(false);
    setFulfillmentOrder(null);
    setFulfillmentStatus('');
    setTrackingNumber('');
  };

  const handleUpdateFulfillment = async () => {
    if (!fulfillmentOrder || !fulfillmentStatus) return;

    const physicalItems = (fulfillmentOrder.items || []).filter(isPhysicalLine);
    if (physicalItems.length === 0) return;

    setUpdating(true);
    try {
      const response = await fetch(
        buildApiUrl(`/api/orders/${fulfillmentOrder.id}/fulfillment`),
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: fulfillmentStatus,
            trackingNumber: trackingNumber || null,
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error al actualizar estado');
      }

      const data = await response.json().catch(() => ({}));
      const emailNote =
        data.emailStatus?.buyerSent || data.emailStatus?.staffSent
          ? ' Se notificó al comprador por correo.'
          : data.emailStatus?.configured === false
            ? ' (SMTP no configurado: sin correos.)'
            : '';

      notify({
        title: 'Estado actualizado',
        message: `Estado de envío actualizado para el pedido.${emailNote}`,
        variant: 'success',
      });

      closeFulfillmentModal();
      fetchOrders();
    } catch (error) {
      logError('[AdminOrdersPage] Error updating fulfillment:', error);
      notify({
        title: 'Error al actualizar',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setUpdating(false);
    }
  };

  const openOrderFulfillmentModal = (order) => {
    const summary = resolveOrderFulfillment(order.items);
    setFulfillmentOrder(order);
    setFulfillmentStatus(summary?.status || 'Tomando Pedido');
    setTrackingNumber(summary?.trackingNumber?.split(' · ')[0] || '');
    setShowFulfillmentModal(true);
  };

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'physical') {
      return orders.filter(order => order.physicalItemsCount > 0);
    }
    if (filter === 'pending') {
      return orders.filter(order => order.hasPendingPhysicalItems);
    }
    return orders;
  }, [orders, filter]);

  const stats = useMemo(() => {
    const total = orders.length;
    const physical = orders.filter(o => o.physicalItemsCount > 0).length;
    const pending = orders.filter(o => o.hasPendingPhysicalItems).length;
    const paid = orders.filter(o => o.status === 'paid' || o.status === 'completed').length;
    return { total, physical, pending, paid };
  }, [orders]);

  if (loading) {
    return (
      __html`<div class="admin-page">${__h(AdminSidebar, {activeKey: "orders", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
            }
          }})}<div class="admin-content"><div class="d-flex justify-content-center align-items-center"${__attr("style", { minHeight: '400px' })}><div class="text-center"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div><p class="mt-3">Cargando pedidos...</p></div></div></div></div>`
    );
  }

  return (
    __html`<div class="admin-page">${__h(AdminSidebar, {activeKey: "orders", onNavigate: (item) => {
          if (item.path) {
            navigate(item.path);
          }
        }})}<div class="admin-content"><div class="admin-header"><h1 class="admin-title"><i class="bi bi-bag-check me-2"></i>Gestión de Pedidos</h1><p class="admin-subtitle">Administra todos los pedidos y estados de cumplimiento</p></div><div class="row mb-4"><div class="col-md-3"><div class="stat-card stat-card--blue"><div class="stat-icon"><i class="bi bi-bag-check"></i></div><div class="stat-content"><div class="stat-value">${stats.total}</div><div class="stat-label">Total Pedidos</div></div></div></div><div class="col-md-3"><div class="stat-card stat-card--orange"><div class="stat-icon"><i class="bi bi-box-seam"></i></div><div class="stat-content"><div class="stat-value">${stats.physical}</div><div class="stat-label">Con Items Físicos</div></div></div></div><div class="col-md-3"><div class="stat-card stat-card--yellow"><div class="stat-icon"><i class="bi bi-hourglass-split"></i></div><div class="stat-content"><div class="stat-value">${stats.pending}</div><div class="stat-label">Pendientes</div></div></div></div><div class="col-md-3"><div class="stat-card stat-card--green"><div class="stat-icon"><i class="bi bi-check-circle"></i></div><div class="stat-content"><div class="stat-value">${stats.paid}</div><div class="stat-label">Pagados</div></div></div></div></div><div class="orders-toolbar mb-3 d-flex flex-wrap gap-2 justify-content-between align-items-center"><div class="btn-group" role="group">${__h(Button, {variant: filter === 'all' ? 'primary' : 'outline-primary', onClick: () => setFilter('all'), children: __lazy(() => __html`Todos`)})}${__h(Button, {variant: filter === 'physical' ? 'primary' : 'outline-primary', onClick: () => setFilter('physical'), children: __lazy(() => __html`Con Items Físicos`)})}${__h(Button, {variant: filter === 'pending' ? 'primary' : 'outline-primary', onClick: () => setFilter('pending'), children: __lazy(() => __html`Pendientes`)})}</div>${__h(Button, {variant: "outline-secondary", onClick: fetchOrders, children: __lazy(() => __html`<i class="bi bi-arrow-clockwise me-2"></i>Actualizar`)})}</div>${filteredOrders.length === 0 ? (
          __html`<div class="empty-state"><i class="bi bi-bag-x empty-icon"></i><h5 class="empty-title">No hay pedidos</h5><p class="empty-description">${filter === 'physical' 
                ? 'No hay pedidos con items físicos.' 
                : filter === 'pending'
                ? 'No hay pedidos pendientes.'
                : 'Aún no se han realizado pedidos.'}</p></div>`
        ) : (
          __html`<div class="table-responsive">${__h(Table, {hover: true, className: "orders-table", children: __lazy(() => __html`<thead><tr><th>Orden</th><th>Cliente</th><th>Fecha</th><th>Productos</th><th>Total</th><th>Estado Pago</th><th>Items Físicos</th><th>Acciones</th></tr></thead><tbody>${filteredOrders.map((order) => {
                  const orderFulfillment = resolveOrderFulfillment(order.items);
                  return (
                    __html`<tr${__attr("class", expandedOrder === order.id ? 'table-active' : '')}${__attr("style", { cursor: 'pointer' })}${__on("click", () => setExpandedOrder(expandedOrder === order.id ? null : order.id))}><td><strong>${order.orderNumber}</strong></td><td>${order.user ? (
                            __html`<div><div>${order.user.nombre} ${order.user.apellido}</div><small class="text-muted">${order.user.email}</small></div>`
                          ) : (
                            'N/A'
                          )}</td><td>${formatDate(order.created_at)}</td><td><div class="d-flex flex-column gap-1">${order.items && order.items.slice(0, 2).map((item, idx) => (
                              __html`<div${__attr("data-key", item.id ?? idx)} class="d-flex align-items-center gap-2">${item.productImage ? (
                                  __html`<img${__attr("src", resolveImageUrl(item.productImage))}${__attr("alt", item.productName)} class="product-thumbnail"${__on("error", (e) => {
                                      e.target.style.display = 'none';
                                    })}>`
                                ) : (
                                  __html`<div class="product-thumbnail-placeholder"><i class="bi bi-box"></i></div>`
                                )}<div><div class="product-name">${item.productName}</div>${__h(Badge, {bg: "secondary", className: "product-type-badge", children: __lazy(() => __html`${getProductTypeLabel(item.productType)}`)})}</div></div>`
                            ))}${order.items && order.items.length > 2 && (
                              __html`<small class="text-muted">+${order.items.length - 2} más</small>`
                            )}</div></td><td><strong>${formatPrice(order.totalAmount, order.currency)}</strong></td><td>${getStatusBadge(order.status)}</td><td>${order.physicalItemsCount > 0 ? (
                            __h(Badge, {bg: "info", children: __lazy(() => __html`${order.physicalItemsCount} items`)})
                          ) : (
                            __html`<span class="text-muted">-</span>`
                          )}</td><td>${__h(Button, {variant: "outline-primary", size: "sm", onClick: (e) => {
                              e.stopPropagation();
                              setExpandedOrder(expandedOrder === order.id ? null : order.id);
                            }, children: __lazy(() => __html`${expandedOrder === order.id ? (
                              __html`<i class="bi bi-chevron-up me-1"></i>Ocultar`
                            ) : (
                              __html`<i class="bi bi-chevron-down me-1"></i>Ver Detalles`
                            )}`)})}</td></tr>${expandedOrder === order.id && (
                        __html`<tr><td colspan="8" class="order-details-cell"><div class="order-details"><div class="order-details-top row g-3"><div class="col-lg-5"><div class="order-meta-panel"><h6 class="order-panel-title"><i class="bi bi-receipt me-2" aria-hidden="true"></i>Resumen del pedido</h6><ul class="order-meta-list list-unstyled mb-0"><li><span class="order-meta-label">Nº orden</span><span class="order-meta-value">${order.orderNumber}</span></li><li><span class="order-meta-label">Fecha</span><span class="order-meta-value">${formatDate(order.created_at)}</span></li><li><span class="order-meta-label">Estado de pago</span><span class="order-meta-value">${getStatusBadge(order.status)}</span></li><li><span class="order-meta-label">Total</span><span class="order-meta-value order-meta-value--emphasis">${formatPrice(order.totalAmount, order.currency)}</span></li><li><span class="order-meta-label">Ítems</span><span class="order-meta-value">${order.itemCount ?? order.items?.length ?? 0}</span></li>${orderFulfillment && (
                                        __html`<li class="order-meta-fulfillment-row"><span class="order-meta-label">Estado del pedido</span><span class="order-meta-value order-meta-fulfillment">${getFulfillmentBadge(orderFulfillment.status)}${hasUpdateFulfillment && (
                                              __h(Button, {variant: "outline-primary", size: "sm", className: "order-meta-fulfillment-btn", onClick: (e) => {
                                                  e.stopPropagation();
                                                  openOrderFulfillmentModal(order);
                                                }, children: __lazy(() => __html`<i class="bi bi-pencil me-1" aria-hidden="true"></i>Actualizar estado`)})
                                            )}</span></li>`
                                      )}</ul></div></div></div><h6 class="order-products-title"><i class="bi bi-box-seam me-2" aria-hidden="true"></i>Productos</h6><div class="order-products-grid">${order.items && order.items.map((item, idx) => (
                                    __html`<article${__attr("data-key", item.id ?? idx)} class="order-item-card"><div class="order-item-card__media">${item.productImage ? (
                                          __html`<img${__attr("src", resolveImageUrl(item.productImage))} alt="" class="order-item-card__img"${__on("error", (e) => {
                                              e.target.style.display = 'none';
                                            })}>`
                                        ) : (
                                          __html`<div class="order-item-card__img-placeholder" aria-hidden="true"><i class="bi bi-box"></i></div>`
                                        )}</div><div class="order-item-card__body"><div class="order-item-card__info"><h6 class="order-item-card__name">${item.productName}</h6><div class="order-item-card__chips"><span class="order-chip">${getProductTypeLabel(item.productType)}</span><span class="order-chip order-chip--muted">Cant. ${item.quantity}</span></div></div><div class="order-item-card__price-block">${formatPrice(item.totalPrice, order.currency)}</div></div></article>`
                                ))}</div></div></td></tr>`
                      )}`
                  );
                })}</tbody>`)})}</div>`
        )}${__h(Modal, {show: showFulfillmentModal, onHide: closeFulfillmentModal, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Actualizar estado del pedido`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${fulfillmentOrder && (
              __html`<p class="mb-2"><strong>Pedido:</strong> ${fulfillmentOrder.orderNumber}</p><p class="text-muted small mb-3">El estado y el seguimiento se aplican a los${' '}${(fulfillmentOrder.items || []).filter(isPhysicalLine).length} producto(s) físicos de este pedido.</p>${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Estado`)})}${__h(Form.Select, {value: fulfillmentStatus, onChange: (e) => setFulfillmentStatus(e.target.value), children: __lazy(() => __html`<option value="Tomando Pedido">Tomando Pedido</option><option value="Despachado">Despachado</option><option value="En Camino">En Camino</option><option value="Entregado">Entregado</option>`)})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Número de Seguimiento (Opcional)`)})}${__h(Form.Control, {type: "text", value: trackingNumber, onChange: (e) => setTrackingNumber(e.target.value), placeholder: "Ej: ABC123456789"})}`)})}`
            )}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: closeFulfillmentModal, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleUpdateFulfillment, disabled: !fulfillmentStatus || updating || !fulfillmentOrder, children: __lazy(() => __html`${updating ? 'Actualizando...' : 'Actualizar'}`)})}`)})}`)})}</div></div>`
  );
};

const AdminOrdersPage = () => {
  return (
    __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminOrdersPageInner, {})}`)})
  );
};

export default AdminOrdersPage;

