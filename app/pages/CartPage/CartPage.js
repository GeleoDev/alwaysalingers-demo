import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import { Modal, Button, Row, Col } from '../../lib/rb.js';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import MercadoPagoBricks from '../../components/MercadoPagoBricks/index.js';

import { log, logError, warn } from '../../utils/logger.js';
import { formatARS } from '../../utils/currency.js';
import {
  checkCartLinesStock,
  isPhysicalCartLine,
  matchStockLine,
  notifyStockWarning,
} from '../../utils/cartStock.js';
import { useStoreSettings } from '../../hooks/useStoreSettings.js';
import ShippingNotice from '../../components/ShippingNotice/ShippingNotice.js';
import { orderLinesFromCart } from '../../utils/whatsapp.js';

/** Mismo id que en servidor / AdminDashboard — solo para logs de test de pago. */
const ADMIN_TEST_PAYMENT_CART_ID = 'admin-test-payment-custom';

function maskCardTokenForLog(t) {
  if (!t || typeof t !== 'string') return null;
  if (t.length <= 12) return '[redacted]';
  return `${t.slice(0, 6)}…${t.slice(-4)} (len=${t.length})`;
}

function logAdminTestPaymentDebug(label, payload) {
  console.group(`[Always Aligners · Test de pago admin] ${label}`);
  console.log(payload);
  console.groupEnd();
}

const resolveImageUrl = (imagePath) => {
  if (!imagePath) return null;
  const clean = String(imagePath).replace(/\\/g, '/').replace(/\s/g, '%20');
  // El carrito guarda la imagen ya resuelta: en la demo empieza con "./" (o es un archivo cargado en el navegador)
  if (/^(https?:\/\/|data:|blob:|\.\/)/i.test(clean)) return clean;
  const base = getApiBaseUrl();
  if (clean.startsWith('/')) return `${base}${clean}`;
  if (clean.startsWith('uploads/')) return `${base}/${clean}`;
  return `${base}/uploads/${clean}`;
};

function CartPaymentModal({
  show,
  onHide,
  cart,
  processingPayment,
  error,
  onPaymentSuccess,
  onPaymentError,
  onMpBricksSubmitReady,
  mpBrickPayReady,
  onModalPayClick,
  subtotal,
}) {
  const total = subtotal;
  const hasPhysical = cart.some(isPhysicalCartLine);
  const { settings } = useStoreSettings();

  return (
    __h(Modal, {show: show, onHide: onHide, size: "lg", centered: true, backdrop: "static", keyboard: false, dialogClassName: "CART-modal-checkout-dialog", contentClassName: "CART-modal-checkout-content", children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, className: "CART-modal-checkout-header", children: __lazy(() => __html`${__h(Modal.Title, {className: "CART-modal-checkout-title", children: __lazy(() => __html`<span class="CART-modal-checkout-title-icon" aria-hidden="true"><i class="fas fa-credit-card"></i></span>Completar pago`)})}`)})}${__h(Modal.Body, {className: "CART-modal-checkout-body", children: __lazy(() => __html`${error && (
          __html`<div class="alert alert-danger CART-modal-checkout-alert" role="alert"><i class="fas fa-exclamation-circle me-2" aria-hidden="true"></i>${error}</div>`
        )}${hasPhysical && (
          __h(ShippingNotice, {variant: "checkout", freeShippingThreshold: settings.freeShippingThreshold})
        )}${__h(Row, {className: "g-2 g-lg-3 CART-modal-checkout-row align-items-stretch", children: __lazy(() => __html`${__h(Col, {xs: 12, className: "CART-modal-col CART-modal-col--pago d-flex", children: __lazy(() => __html`<div class="CDF-wrap CDF-wrap--mercadopago w-100 mb-0"><header class="CDF-head"><div class="CDF-head-icon" aria-hidden="true"><i class="fas fa-credit-card"></i></div><div class="CDF-head-text"><h2 class="CDF-title">Medio de pago</h2></div></header><div class="CDF-body CDF-body--mp">${__h(MercadoPagoBricks, {embedded: true, externalSubmitButton: true, onExternalSubmitReady: onMpBricksSubmitReady, amount: total, items: cart.map((item) => ({
                    id: item.id,
                    title: item.variantName ? `${item.name} — ${item.variantName}` : item.name,
                    quantity: item.quantity,
                    unit_price: item.price,
                    productType: item.productType,
                    itemVariantId: item.itemVariantId ?? undefined,
                  })), onSuccess: (formData) => onPaymentSuccess(formData), onError: onPaymentError, onReady: () => {
                    log('✅ Formulario de pago listo en modal');
                  }, disabled: processingPayment})}</div></div>`)})}`)})}<div class="CART-modal-summary"><h5>Resumen de compra</h5><div class="CART-modal-summary-row"><span>Productos</span><strong>${formatARS(subtotal)}</strong></div><div class="CART-modal-summary-divider"></div><div class="CART-modal-summary-total"><strong>Total</strong><strong class="CART-modal-summary-total-amount">${formatARS(total)}</strong></div></div>`)})}${__h(Modal.Footer, {className: "CART-modal-checkout-footer", children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: onHide, disabled: processingPayment, children: __lazy(() => __html`<i class="fas fa-times me-2" aria-hidden="true"></i>Cancelar`)})}${__h(Button, {type: "button", variant: "primary", className: "CART-modal-checkout-pay", onClick: onModalPayClick, disabled: processingPayment || !mpBrickPayReady, children: __lazy(() => __html`${processingPayment ? (
            __html`<i class="fas fa-spinner fa-spin me-2" aria-hidden="true"></i>Procesando…`
          ) : (
            __html`<i class="fas fa-lock me-2" aria-hidden="true"></i>Pagar ${formatARS(total)}`
          )}`)})}`)})}`)})
  );
}

const CartPage = () => {
  const { cart, removeFromCart, clearCart, updateQuantity } = useCart();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const mpBrickPayRef = useRef(null);
  const [mpBrickPayReady, setMpBrickPayReady] = useState(false);
  const [stockLimits, setStockLimits] = useState({});

  const cartHasAdminTest = useMemo(
    () =>
      cart.some(
        (item) =>
          item.productType === 'custom' && String(item.id) === ADMIN_TEST_PAYMENT_CART_ID,
      ),
    [cart],
  );

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const stockKey = (item) =>
    `${item.productType}:${item.id}:${item.itemVariantId ?? 'base'}`;

  useEffect(() => {
    if (!cart.some(isPhysicalCartLine)) {
      setStockLimits({});
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const { lines } = await checkCartLinesStock(cart);
        if (cancelled) return;

        const limits = {};
        for (const item of cart) {
          if (!isPhysicalCartLine(item)) continue;
          const stockLine = matchStockLine(
            lines,
            item.id,
            item.productType,
            item.itemVariantId,
          );
          if (stockLine) {
            limits[stockKey(item)] = stockLine.maxQuantity;
            if (!stockLine.ok && stockLine.maxQuantity > 0 && item.quantity > stockLine.maxQuantity) {
              updateQuantity(
                item.id,
                item.productType,
                stockLine.maxQuantity,
                item.itemVariantId,
              );
            } else if (stockLine.maxQuantity <= 0) {
              removeFromCart(item.id, item.productType, item.itemVariantId);
              notifyStockWarning(stockLine.message || `${item.name} ya no tiene stock.`);
            }
          }
        }
        setStockLimits(limits);
      } catch (err) {
        logError('[CartPage] Error sincronizando stock:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cart, removeFromCart, updateQuantity]);

  const handleQuantityChange = useCallback(
    async (itemId, productType, newQuantity, itemVariantId = null) => {
      if (newQuantity < 1) {
        removeFromCart(itemId, productType, itemVariantId);
        return;
      }
      await updateQuantity(itemId, productType, newQuantity, itemVariantId);
    },
    [updateQuantity, removeFromCart],
  );

  const handleRemoveItem = useCallback(
    (itemId, productType, itemVariantId = null) => {
      if (window.confirm('¿Estás seguro de que deseas eliminar este producto del carrito?')) {
        removeFromCart(itemId, productType, itemVariantId);
      }
    },
    [removeFromCart],
  );

  const handleCheckout = useCallback(async () => {
    if (!user || !token) {
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    if (cart.length === 0) {
      setError('El carrito está vacío');
      return;
    }

    if (cart.some(isPhysicalCartLine)) {
      try {
        const { valid, lines } = await checkCartLinesStock(cart);
        if (!valid) {
          const firstBad = lines.find((line) => !line.ok);
          setError(firstBad?.message || 'Hay productos sin stock suficiente en el carrito.');
          notifyStockWarning(firstBad?.message || 'Revisá las cantidades del carrito.');
          return;
        }
      } catch (err) {
        setError('No se pudo verificar el stock. Intentá de nuevo.');
        return;
      }
    }

    setShowPaymentModal(true);
    setError(null);
  }, [user, token, cart, navigate]);

  const handleClosePaymentModal = useCallback(() => {
    setShowPaymentModal(false);
    setError(null);
    setMpBrickPayReady(false);
    mpBrickPayRef.current = null;
  }, []);

  const handlePaymentSuccess = useCallback(
    async (formData) => {
      setProcessingPayment(true);
      setError(null);

      const payTotal = Math.round(subtotal * 100) / 100;

      try {
        if (cart.some(isPhysicalCartLine)) {
          const { valid, lines } = await checkCartLinesStock(cart);
          if (!valid) {
            const firstBad = lines.find((line) => !line.ok);
            const msg = firstBad?.message || 'Stock insuficiente. Actualizá el carrito e intentá de nuevo.';
            setError(msg);
            notifyStockWarning(msg);
            setProcessingPayment(false);
            return;
          }
        }

        if (!formData?.token) {
          setError('Completá todos los datos de la tarjeta para continuar.');
          setProcessingPayment(false);
          return;
        }

        log('💳 Procesando pago con Bricks...', formData);

        const requestBody = {
          token: formData.token,
          issuer_id: formData.issuer_id,
          payment_method_id: formData.payment_method_id,
          installments: formData.installments,
          items: cart.map((item) => ({
            id: item.id,
            title: item.variantName ? `${item.name} — ${item.variantName}` : item.name,
            quantity: item.quantity,
            unit_price: item.price,
            productType: item.productType,
            itemVariantId: item.itemVariantId ?? undefined,
          })),
          total: payTotal,
        };

        if (cartHasAdminTest) {
          logAdminTestPaymentDebug('Petición a /api/payments/process-bricks', {
            apiUrl: buildApiUrl('/api/payments/process-bricks'),
            total: payTotal,
            items: requestBody.items,
            bricks: {
              ...requestBody,
              token: maskCardTokenForLog(requestBody.token),
            },
          });
        }

        const response = await fetch(buildApiUrl('/api/payments/process-bricks'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
          if (cartHasAdminTest) {
            logAdminTestPaymentDebug(`Error HTTP ${response.status} (cuerpo de respuesta)`, errorData);
          }
          const msg = [errorData.error, errorData.details].filter(Boolean).join(' — ');
          throw new Error(msg || `Error al procesar el pago (${response.status})`);
        }

        const data = await response.json();
        log('📦 Respuesta del servidor:', data);
        if (cartHasAdminTest) {
          logAdminTestPaymentDebug('Respuesta OK (JSON completo)', data);
        }

        if (data.success === true && data.status === 'approved') {
          log('✅ Pago aprobado, limpiando carrito y redirigiendo...');
          const physicalLines = orderLinesFromCart(cart.filter(isPhysicalCartLine));
          const hasPhysical = physicalLines.length > 0;
          clearCart();
          log('✅ Carrito limpiado después del pago exitoso');

          setTimeout(() => {
            navigate('/payment-success', {
              state: {
                payment_id: data.payment_id,
                transaction_id: data.transaction_id,
                order_id: data.order_id,
                order_number: data.order_number,
                status: data.status || 'approved',
                fromBricksPayment: true,
                hasPhysical,
                physicalLines,
                total: payTotal,
              },
            });
          }, 100);
        } else {
          warn('⚠️ Pago no aprobado:', data);
          setError(data.message || `El pago está ${data.status}. ${data.status_detail || ''}`);
          setProcessingPayment(false);
        }
      } catch (err) {
        logError('[CartPage] Error procesando pago:', err);
        if (cartHasAdminTest) {
          logAdminTestPaymentDebug('Excepción al procesar pago (catch)', {
            message: err?.message,
            stack: err?.stack,
          });
        }
        setError(err.message || 'Error al procesar el pago. Por favor, intenta nuevamente.');
        setProcessingPayment(false);
      }
    },
    [token, cart, subtotal, navigate, clearCart, cartHasAdminTest],
  );

  const handlePaymentError = useCallback(
    (paymentErr) => {
      logError('[CartPage] Error en Bricks:', paymentErr);
      if (cartHasAdminTest) {
        logAdminTestPaymentDebug('Error en Mercado Pago Bricks (callback onError)', {
          message: paymentErr?.message,
          type: paymentErr?.type,
          cause: paymentErr?.cause,
        });
      }
      setError(paymentErr?.message || 'Error al procesar el pago. Por favor, intenta nuevamente.');
      setProcessingPayment(false);
    },
    [cartHasAdminTest],
  );

  const handleMpBricksSubmitReady = useCallback((api) => {
    mpBrickPayRef.current = api;
    setMpBrickPayReady(!!api?.submit);
  }, []);

  const getProductTypeLabel = (type) => {
    const labels = {
      course: 'Curso',
      event: 'Evento',
      item: 'Item',
      items: 'Item',
      physical: 'Item',
      consult: 'Asesoría',
      custom: 'Custom (test)',
    };
    return labels[type] || 'Producto';
  };

  if (cart.length === 0) {
    return (
      __html`<div class="CART-page"><div class="CART-container"><div class="CART-empty"><div class="CART-empty-icon"><i class="fas fa-shopping-cart"></i></div><h2 class="CART-empty-title">Tu carrito está vacío</h2><p class="CART-empty-text">Agrega productos al carrito para comenzar a comprar.</p><button class="CART-btn CART-btn-primary"${__on("click", () => navigate('/courses'))}><i class="fas fa-arrow-left"></i>Explorar Cursos</button></div></div></div>`
    );
  }

  return (
    __h(CartPageContent, {cart: cart, error: error, setError: setError, processingPayment: processingPayment, showPaymentModal: showPaymentModal, subtotal: subtotal, handleQuantityChange: handleQuantityChange, handleRemoveItem: handleRemoveItem, handleCheckout: handleCheckout, handleClosePaymentModal: handleClosePaymentModal, handlePaymentSuccess: handlePaymentSuccess, handlePaymentError: handlePaymentError, handleMpBricksSubmitReady: handleMpBricksSubmitReady, mpBrickPayReady: mpBrickPayReady, mpBrickPayRef: mpBrickPayRef, stockLimits: stockLimits, stockKey: stockKey, getProductTypeLabel: getProductTypeLabel, navigate: navigate, clearCart: clearCart})
  );
};

function CartPageContent({
  cart,
  error,
  setError,
  processingPayment,
  showPaymentModal,
  subtotal,
  handleQuantityChange,
  handleRemoveItem,
  handleCheckout,
  handleClosePaymentModal,
  handlePaymentSuccess,
  handlePaymentError,
  handleMpBricksSubmitReady,
  mpBrickPayReady,
  mpBrickPayRef,
  getProductTypeLabel,
  navigate,
  clearCart,
  stockLimits,
  stockKey,
}) {
  const { settings } = useStoreSettings();
  const hasPhysical = cart.some(isPhysicalCartLine);
  const handleModalPayClick = useCallback(async () => {
    const api = mpBrickPayRef.current;
    if (!api?.submit || processingPayment) return;

    try {
      const formData = await api.submit();
      if (!formData?.token) {
        setError('Completá todos los datos de la tarjeta para continuar.');
        return;
      }
      await handlePaymentSuccess(formData);
    } catch (err) {
      if (err?.cause === 'incomplete_fields' || err?.type === 'non_critical') {
        setError(err?.message || 'Completá todos los datos de la tarjeta para continuar.');
        return;
      }
      const fallback =
        err?.message ||
        (err?.cause && (typeof err.cause === 'string' ? err.cause : err.cause?.message)) ||
        'Revisá los datos de la tarjeta e intentá de nuevo.';
      handlePaymentError({ message: fallback });
    }
  }, [
    processingPayment,
    handlePaymentSuccess,
    handlePaymentError,
    mpBrickPayRef,
    setError,
  ]);

  return (
    __html`<div class="CART-page"><div class="CART-container"><h1 class="CART-title"><i class="fas fa-shopping-cart"></i>Carrito de Compras</h1>${hasPhysical && (
          __h(ShippingNotice, {variant: "checkout", freeShippingThreshold: settings.freeShippingThreshold})
        )}${error && (
          __html`<div class="CART-error"><i class="fas fa-exclamation-circle"></i><span>${error}</span><button class="CART-error-close"${__on("click", () => setError(null))} aria-label="Cerrar error"><i class="fas fa-times"></i></button></div>`
        )}<div class="CART-content"><div class="CART-items-section"><div class="CART-items-header"><h2 class="CART-items-title"><i class="fas fa-shopping-bag"></i>Productos (${cart.length})</h2></div><div class="CART-items-list">${cart.map((item, index) => {
                const imageUrl = resolveImageUrl(item.image);
                const vKey = item.itemVariantId != null ? String(item.itemVariantId) : 'base';
                const maxStock = stockLimits?.[stockKey(item)];
                return (
                  __html`<div${__attr("data-key", `${item.id}-${item.productType}-${vKey}-${index}`)} class="CART-item"><div class="CART-item-image">${imageUrl ? (
                        __html`<img${__attr("src", imageUrl)}${__attr("alt", item.name)}>`
                      ) : (
                        __html`<div class="CART-item-placeholder"><i class="fas fa-image"></i></div>`
                      )}</div><div class="CART-item-info"><h3 class="CART-item-name">${item.name}</h3>${item.variantName ? (
                        __html`<span class="CART-item-variant">${item.variantName}</span>`
                      ) : null}<span class="CART-item-type">${getProductTypeLabel(item.productType)}</span><div class="CART-item-price-unit">${formatARS(item.price)} c/u</div></div><div class="CART-item-quantity"><label class="CART-quantity-label">Cantidad</label><input type="number" min="1"${__attr("max", maxStock > 0 ? maxStock : undefined)}${__attr("value", item.quantity)}${__on("change", (e) =>
                          handleQuantityChange(
                            item.id,
                            item.productType,
                            parseInt(e.target.value, 10) || 1,
                            item.itemVariantId,
                          ))} class="CART-quantity-input">${maxStock > 0 && (
                        __html`<span class="CART-quantity-stock text-muted small">Máx. ${maxStock}</span>`
                      )}</div><div class="CART-item-remove"><button class="CART-btn-remove"${__on("click", () =>
                          handleRemoveItem(item.id, item.productType, item.itemVariantId))} title="Eliminar producto" aria-label="Eliminar producto"><i class="fas fa-trash-alt"></i></button></div></div>`
                );
              })}</div></div><div class="CART-summary-section"><div class="CART-summary-card"><div class="CART-summary-header"><h2 class="CART-summary-title"><i class="fas fa-receipt"></i>Resumen</h2></div><div class="CART-summary-body"><div class="CART-summary-row"><span class="CART-summary-label">Subtotal</span><span class="CART-summary-value">${formatARS(subtotal)}</span></div><div class="CART-summary-divider"></div><div class="CART-summary-total"><span class="CART-total-label">Total estimado</span><span class="CART-total-amount">${formatARS(subtotal)}</span></div><button class="CART-btn CART-btn-checkout"${__on("click", handleCheckout)}${__attr("disabled", processingPayment || cart.length === 0)}><i class="fas fa-credit-card"></i>Proceder al Pago</button><p class="small text-muted mt-2 mb-0">Al pagar aceptás los ${__h(Link, {to: "/terminos", children: __lazy(() => __html`Términos y condiciones`)})}.</p><button class="CART-btn CART-btn-secondary"${__on("click", () => navigate('/courses'))}><i class="fas fa-arrow-left"></i>Seguir Comprando</button><button class="CART-btn-link"${__on("click", () => {
                    if (window.confirm('¿Estás seguro de que deseas vaciar el carrito?')) {
                      clearCart();
                    }
                  })}><i class="fas fa-trash-alt"></i>Vaciar Carrito</button></div></div></div></div></div>${__h(CartPaymentModal, {show: showPaymentModal, onHide: handleClosePaymentModal, cart: cart, subtotal: subtotal, processingPayment: processingPayment, error: error, onPaymentSuccess: handlePaymentSuccess, onPaymentError: handlePaymentError, onMpBricksSubmitReady: handleMpBricksSubmitReady, mpBrickPayReady: mpBrickPayReady, onModalPayClick: handleModalPayClick})}</div>`
  );
}

export default CartPage;
