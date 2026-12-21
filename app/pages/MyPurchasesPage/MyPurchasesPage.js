import { html as __html, h as __h, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import FulfillmentTimeline from '../../components/FulfillmentTimeline/FulfillmentTimeline.js';
import { useStoreSettings } from '../../hooks/useStoreSettings.js';
import WhatsAppCoordinateButton from '../../components/WhatsAppCoordinateButton/WhatsAppCoordinateButton.js';
import { orderLinesFromPurchase } from '../../utils/whatsapp.js';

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

const getProductTypeLabel = (type) => {
  const typeMap = {
    course: 'Curso',
    event: 'Evento',
    item: 'Item',
    items: 'Item',
    physical: 'Item',
    asesoria: 'Asesoría',
    consult: 'Asesoría',
    custom: 'Producto',
  };
  return typeMap[type] || 'Producto';
};

const getFulfillmentStatusLabel = (status) => {
  if (!status) return 'Pendiente';
  return status;
};

const getFulfillmentStatusIcon = (status) => {
  if (!status) return 'fa-box';
  const statusLower = status.toLowerCase();
  if (statusLower.includes('despachado') || statusLower.includes('enviado')) return 'fa-truck';
  if (statusLower.includes('camino') || statusLower.includes('transito')) return 'fa-location-arrow';
  if (statusLower.includes('entregado') || statusLower.includes('recibido')) return 'fa-check-circle';
  if (statusLower.includes('tomando') || statusLower.includes('preparando')) return 'fa-box';
  return 'fa-box';
};

const getFulfillmentStatusColor = (status) => {
  if (!status) return { bg: '#d97706', color: '#ffffff' };
  const statusLower = status.toLowerCase();
  if (statusLower.includes('entregado') || statusLower.includes('recibido')) {
    return { bg: '#059669', color: '#ffffff' };
  }
  if (statusLower.includes('camino') || statusLower.includes('transito')) {
    return { bg: '#2563eb', color: '#ffffff' };
  }
  if (statusLower.includes('despachado') || statusLower.includes('enviado')) {
    return { bg: '#0a2a66', color: '#ffffff' };
  }
  if (statusLower.includes('tomando') || statusLower.includes('preparando')) {
    return { bg: '#ea580c', color: '#ffffff' };
  }
  return { bg: '#64748b', color: '#ffffff' };
};

const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatPrice = (price, currency = 'ARS') => {
  if (price === null || price === undefined || price === '') return '$0,00';
  const numPrice = parseFloat(price);
  if (Number.isNaN(numPrice)) return '$0,00';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: currency || 'ARS',
  }).format(numPrice);
};

const lineImageSrc = (item) =>
  item.productImage || item.productDetails?.image || item.productDetails?.imagen || null;

const isPhysicalLine = (item) =>
  item.productType === 'item' || item.productType === 'items' || item.productType === 'physical';

/** Un solo estado de pedido por orden (no uno por línea). */
const fulfillmentRank = (status) => {
  const s = (status || '').toLowerCase();
  if (s.includes('tomando') || s.includes('preparando')) return 0;
  if (s.includes('despachado') || s.includes('enviado')) return 1;
  if (s.includes('camino') || s.includes('transito')) return 2;
  if (s.includes('entregado') || s.includes('recibido')) return 3;
  return 0;
};

const resolveOrderFulfillment = (order) => {
  const items = order?.items || [];
  const physical = items.filter((it) => isPhysicalLine(it));

  if (physical.length === 0) return null;

  const physicalWithStatus = physical.filter((it) => it.fulfillmentStatus);
  if (physicalWithStatus.length === 0) return null;

  const uniqueStatuses = [
    ...new Set(physicalWithStatus.map((it) => String(it.fulfillmentStatus).trim())),
  ];
  const status = uniqueStatuses.reduce((prev, curr) =>
    fulfillmentRank(prev) <= fulfillmentRank(curr) ? prev : curr,
  );

  return {
    status,
    shippingStatus: null,
    trackingNumber: null,
    events: [],
    hasMixedStatus: uniqueStatuses.length > 1,
    source: 'legacy',
  };
};

const FulfillmentBadge = ({ status, size = 'md' }) => {
  const c = getFulfillmentStatusColor(status);
  const sizeClass = size === 'lg' ? 'purchase-badge--lg' : '';
  return (
    __html`<span${__attr("class", `purchase-badge purchase-badge--ship ${sizeClass}`.trim())}${__attr("style", {
        backgroundColor: c.bg,
        color: c.color,
        borderColor: 'transparent',
      })}><i${__attr("class", `fas ${getFulfillmentStatusIcon(status)}`)} aria-hidden="true"></i>${getFulfillmentStatusLabel(status)}</span>`
  );
};

const MyPurchasesPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { notify } = useNotifications();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const { settings } = useStoreSettings();

  useEffect(() => {
    if (!user || !token) {
      navigate('/login', { state: { from: '/my-purchases' } });
      return;
    }
    fetchOrders();
  }, [user, token, navigate]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl('/api/orders'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al cargar compras');
      }

      const data = await response.json();
      setOrders(data.orders || []);
    } catch (error) {
      logError('[MyPurchasesPage] Error fetching orders:', error);
      notify({ message: 'Error al cargar tus compras', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const toggleOrderExpansion = (orderId) => {
    setExpandedOrder(expandedOrder === orderId ? null : orderId);
  };

  const handleProductClick = (item) => {
    if (!item.productDetails) return;

    const { type, id } = item.productDetails;
    if (type === 'course') {
      navigate(`/courses/${id}`);
    } else if (type === 'event') {
      navigate(`/events/${id}`);
    } else if (type === 'item') {
      navigate(`/shop/${id}`);
    }
  };

  if (loading) {
    return (
      __html`<div class="my-purchases-page"><div class="purchases-loading"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i><p>Cargando tus compras…</p></div></div>`
    );
  }

  return (
    __html`<div class="my-purchases-page"><div class="purchases-container"><header class="purchases-header"><h1 class="purchases-title"><i class="fas fa-shopping-bag" aria-hidden="true"></i>Mis compras</h1><p class="purchases-subtitle">Historial de tus pedidos y el detalle de cada producto</p></header>${orders.length === 0 ? (
          __html`<div class="purchases-empty"><i class="fas fa-shopping-bag" aria-hidden="true"></i><h2>No tenés compras registradas</h2><p>Cuando completes un pago, vas a verlo acá.</p><button type="button" class="btn-browse"${__on("click", () => navigate('/courses'))}>Explorar cursos</button></div>`
        ) : (
          __html`<div class="purchases-stack">${orders.map((order) => {
              const items = order.items || [];
              const n = items.length;
              const preview = items.slice(0, 5);
              const expanded = expandedOrder === order.id;
              const orderFulfillment = resolveOrderFulfillment(order);

              return (
                __html`<article${__attr("data-key", order.id)}${__attr("class", `purchase-card${expanded ? ' purchase-card--expanded' : ''}`)}><button type="button" class="purchase-card__header"${__on("click", () => toggleOrderExpansion(order.id))}${__attr("aria-expanded", expanded)}><div class="purchase-card__lead"><span class="purchase-card__order-id">${order.orderNumber}</span><time class="purchase-card__date"${__attr("datetime", order.created_at)}>${formatDate(order.created_at)}</time></div><div class="purchase-card__preview"${__attr("aria-hidden", n === 0)}>${n === 0 ? (
                        __html`<span class="purchase-card__empty-line">Sin ítems</span>`
                      ) : (
                        __html`<div class="purchase-thumb-stack">${preview.map((item, idx) => {
                              const src = lineImageSrc(item);
                              return (
                                __html`<div${__attr("data-key", item.id ?? `${order.id}-p-${idx}`)} class="purchase-thumb-stack__item"${__attr("style", { zIndex: preview.length - idx })}>${src ? (
                                    __html`<img${__attr("src", resolveImageUrl(src))} alt="" class="purchase-thumb-stack__img"${__on("error", (e) => {
                                        e.currentTarget.classList.add('purchase-thumb-stack__img--hidden');
                                      })}>`
                                  ) : null}<div${__attr("class", `purchase-thumb-stack__placeholder${!src ? ' purchase-thumb-stack__placeholder--show' : ''}`)} aria-hidden="true"><i class="fas fa-box"></i></div></div>`
                              );
                            })}</div><span class="purchase-card__count">${n} ${n === 1 ? 'producto' : 'productos'}</span>`
                      )}</div><div class="purchase-card__total">${formatPrice(order.totalAmount, order.currency)}</div><div class="purchase-card__status-block"><span class="purchase-badge purchase-badge--payment"${__attr("style", { backgroundColor: order.statusColor })}>${order.statusLabel}</span>${orderFulfillment && (
                        __h(FulfillmentBadge, {status: orderFulfillment.status})
                      )}</div><i${__attr("class", `purchase-card__chevron fas fa-chevron-${expanded ? 'up' : 'down'}`)} aria-hidden="true"></i></button>${expanded && (
                    __html`<div class="purchase-card__body"${__attr("id", `purchase-detail-${order.id}`)}><section class="purchase-detail-section"><h2 class="purchase-detail-heading">Datos del pedido</h2><div class="purchase-info-grid"><div class="purchase-info-cell"><span class="purchase-info-label">Nº de orden</span><span class="purchase-info-value">${order.orderNumber}</span></div><div class="purchase-info-cell"><span class="purchase-info-label">Fecha</span><span class="purchase-info-value">${formatDate(order.created_at)}</span></div><div class="purchase-info-cell"><span class="purchase-info-label">Estado de pago</span><span class="purchase-badge purchase-badge--payment purchase-badge--inline"${__attr("style", { backgroundColor: order.statusColor })}>${order.statusLabel}</span></div>${orderFulfillment && (
                            __html`<div class="purchase-info-cell purchase-info-cell--fulfillment purchase-info-cell--full"><span class="purchase-info-label">Estado del pedido</span><div class="purchase-info-fulfillment">${__h(FulfillmentBadge, {status: orderFulfillment.status, size: "lg"})}${orderFulfillment.hasMixedStatus && (
                                  __html`<span class="purchase-info-hint">Algunos productos pueden tener avances distintos; mostramos el estado general del pedido.</span>`
                                )}${__h(FulfillmentTimeline, {fulfillmentStatus: orderFulfillment.status})}</div></div>`
                          )}<div class="purchase-info-cell"><span class="purchase-info-label">Total</span><span class="purchase-info-value purchase-info-value--accent">${formatPrice(order.totalAmount, order.currency)}</span></div>${order.transaction?.transaction_id && (
                            __html`<div class="purchase-info-cell"><span class="purchase-info-label">ID de transacción</span><span class="purchase-info-value purchase-info-mono">${order.transaction.transaction_id}</span></div>`
                          )}${orderFulfillment && (
                            __html`<div class="purchase-info-cell purchase-info-cell--full">${__h(WhatsAppCoordinateButton, {phone: settings.whatsappPhone, firstName: user?.nombre, orderNumber: order.orderNumber, totalAmount: order.totalAmount, currency: order.currency, lines: orderLinesFromPurchase(order)})}</div>`
                          )}</div></section><section class="purchase-detail-section"><h2 class="purchase-detail-heading">Productos<span class="purchase-detail-count">${n}</span></h2>${n === 0 ? (
                          __html`<p class="purchase-no-items">No hay productos en esta orden.</p>`
                        ) : (
                          __html`<div class="purchase-items-grid">${items.map((item, index) => {
                              const src = lineImageSrc(item);

                              return (
                                __html`<article${__attr("data-key", item.id ?? index)} class="purchase-product-card"><div class="purchase-product-card__media">${src ? (
                                      __html`<img${__attr("src", resolveImageUrl(src))} alt="" class="purchase-product-card__img"${__on("error", (e) => {
                                          e.currentTarget.classList.add('purchase-product-card__img--hidden');
                                        })}>`
                                    ) : null}<div${__attr("class", `purchase-product-card__ph${!src ? ' purchase-product-card__ph--show' : ''}`)} aria-hidden="true"><i class="fas fa-box"></i></div></div><div class="purchase-product-card__body"><div class="purchase-product-card__head"><span class="purchase-line-type"${__attr("data-type", item.productType)}>${getProductTypeLabel(item.productType)}</span><h3 class="purchase-product-card__name"${__attr("title", item.productName)}>${item.productName || 'Producto'}</h3></div><p class="purchase-product-card__pricing"><span class="purchase-product-card__qty">${item.quantity} × ${formatPrice(item.unitPrice, order.currency)}</span><strong class="purchase-product-card__subtotal">${formatPrice(item.totalPrice, order.currency)}</strong></p>${item.productDetails && (
                                      __html`<button type="button" class="purchase-product-card__link"${__on("click", () => handleProductClick(item))}>Ver producto<i class="fas fa-arrow-right" aria-hidden="true"></i></button>`
                                    )}</div></article>`
                              );
                            })}</div>`
                        )}</section></div>`
                  )}</article>`
              );
            })}</div>`
        )}</div></div>`
  );
};

export default MyPurchasesPage;
