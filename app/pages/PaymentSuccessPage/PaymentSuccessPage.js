import { html as __html, h as __h, lazyChildren as __lazy, on as __on } from '../../lib/runtime.js';
import { useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useLocation, useNavigate, useSearchParams } from '../../lib/router.js';
import { Button, Spinner, Alert } from '../../lib/rb.js';
import { useAuth } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { buildApiUrl } from '../../config/apiConfig.js';
import { useStoreSettings } from '../../hooks/useStoreSettings.js';
import WhatsAppCoordinateButton from '../../components/WhatsAppCoordinateButton/WhatsAppCoordinateButton.js';
import {
  formatMoneyArs,
  isPhysicalProductType,
  orderLinesFromPurchase,
} from '../../utils/whatsapp.js';

import { logError } from '../../utils/logger.js';

const PaymentSuccessPage = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { clearCart } = useCart();
  const { settings } = useStoreSettings();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [order, setOrder] = useState(null);

  const state = location.state || {};

  useEffect(() => {
    const paymentId = searchParams.get('payment_id') || state.payment_id;
    const status = searchParams.get('status') || state.status;
    const externalReference =
      searchParams.get('external_reference') || state.external_reference;

    if (state.fromBricksPayment && state.payment_id != null) {
      clearCart();
      setSuccess(true);
      setLoading(false);
      if (state.order_id && token) {
        fetch(buildApiUrl(`/api/orders/${state.order_id}`), {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.order) setOrder(data.order);
          })
          .catch(() => {});
      }
      return;
    }

    if (!paymentId || !status) {
      setError('Parámetros de pago inválidos');
      setLoading(false);
      return;
    }

    if (status === 'approved') {
      processPayment(paymentId, externalReference);
    } else {
      setError(`El pago no fue aprobado. Estado: ${status}`);
      setLoading(false);
    }
  }, [searchParams, location.state, token, clearCart]);

  const processPayment = async (paymentId, externalReference) => {
    try {
      const response = await fetch(buildApiUrl('/api/payments/process-approved'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          payment_id: paymentId,
          external_reference: externalReference,
        }),
      });

      if (!response.ok) {
        throw new Error('Error al procesar el pago');
      }

      const data = await response.json().catch(() => ({}));
      clearCart();
      setSuccess(true);
      if (data.order) setOrder(data.order);
    } catch (err) {
      logError('[PaymentSuccessPage] Error procesando pago:', err);
      setError(err.message || 'Error al procesar el pago');
    } finally {
      setLoading(false);
    }
  };

  const physicalLines = useMemo(() => {
    if (order?.items) {
      return orderLinesFromPurchase(order).filter((line) =>
        isPhysicalProductType(line.productType),
      );
    }
    return Array.isArray(state.physicalLines) ? state.physicalLines : [];
  }, [order, state.physicalLines]);

  const hasPhysical = physicalLines.length > 0 || Boolean(state.hasPhysical);
  const orderNumber = order?.orderNumber || state.order_number;
  const totalAmount = order?.totalAmount ?? state.total;
  const whatsappLines = physicalLines.length ? physicalLines : orderLinesFromPurchase(order);

  if (loading) {
    return (
      __html`<div class="PS-page"><div class="PS-panel PS-panel--center">${__h(Spinner, {animation: "border", variant: "primary", className: "mb-3"})}<h3>Procesando tu pago...</h3><p>Por favor espera mientras confirmamos tu transacción.</p></div></div>`
    );
  }

  if (error) {
    return (
      __html`<div class="PS-page"><div class="PS-panel">${__h(Alert, {variant: "danger", children: __lazy(() => __html`${__h(Alert.Heading, {children: __lazy(() => __html`Error en el pago`)})}<p>${error}</p>`)})}<div class="PS-error-actions">${__h(Button, {variant: "primary", onClick: () => navigate('/cart'), children: __lazy(() => __html`Volver al Carrito`)})}${__h(Button, {variant: "outline-secondary", onClick: () => navigate('/courses'), children: __lazy(() => __html`Ir a Cursos`)})}</div></div></div>`
    );
  }

  if (success) {
    return (
      __html`<div class="PS-page"><section class="PS-panel" aria-labelledby="ps-title"><div class="PS-grid"><div class="PS-confirm"><div class="PS-icon" aria-hidden="true"><i class="bi-check-lg"></i></div><p class="PS-kicker">Pago acreditado</p><h1 id="ps-title" class="PS-title">¡Listo, ya está confirmado!</h1><p class="PS-lead">Recibirás un correo con el comprobante. Podés ver el detalle en Mis compras cuando quieras.</p>${(orderNumber || totalAmount != null) && (
                __html`<div class="PS-meta">${orderNumber ? (
                    __html`<div class="PS-meta-item"><span class="PS-meta-label">Orden</span><span class="PS-meta-value">${orderNumber}</span></div>`
                  ) : null}${totalAmount != null ? (
                    __html`<div class="PS-meta-item"><span class="PS-meta-label">Total</span><span class="PS-meta-value">${formatMoneyArs(totalAmount, order?.currency)}</span></div>`
                  ) : null}</div>`
              )}<div class="PS-nav">${__h(Button, {variant: "outline-primary", size: "lg", className: "PS-nav-btn", onClick: () => navigate('/my-purchases'), children: __lazy(() => __html`Ver mis compras`)})}<button type="button" class="PS-home"${__on("click", () => navigate('/'))}>Ir al inicio</button></div></div><aside class="PS-wa"><div class="PS-wa-top"><span class="PS-wa-badge" aria-hidden="true"><i class="fab fa-whatsapp"></i></span><div class="PS-wa-copy"><p class="PS-wa-title">Envios coordinados por whatsapp*</p><p class="PS-wa-text">${hasPhysical
                      ? 'Escribinos ahora para acordar la entrega de tus productos. El mensaje ya incluye tu compra.'
                      : 'Si necesitás ayuda con tu compra, escribinos al WhatsApp de Always Aligners.'}</p></div></div>${__h(WhatsAppCoordinateButton, {phone: settings.whatsappPhone, firstName: user?.nombre, orderNumber: orderNumber, totalAmount: totalAmount, currency: order?.currency, lines: whatsappLines, className: "wa-coordinate-btn--lg wa-coordinate-btn--block", children: __lazy(() => __html`Escribir por WhatsApp`)})}</aside></div></section></div>`
    );
  }

  return null;
};

export default PaymentSuccessPage;
