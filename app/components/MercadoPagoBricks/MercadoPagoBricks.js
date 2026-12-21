/*
 * DEMO: reemplazo del formulario de Mercado Pago (Bricks).
 * No carga el SDK de Mercado Pago ni pide datos de tarjeta: muestra un pago simulado y,
 * al confirmar, entrega a la pantalla los mismos datos que entregaría el formulario real.
 */
import { html as __html, on as __on, useEffect, useRef, useState } from '../../lib/runtime.js';
import { formatARS } from '../../utils/currency.js';

const DEMO_FORM_DATA = { token: 'demo-card-token', issuer_id: 'demo', payment_method_id: 'visa', installments: 1 };

const MercadoPagoBricks = ({ amount, onSuccess, onError, onReady, disabled = false, embedded = false, externalSubmitButton = false, onExternalSubmitReady }) => {
  const [initialized, setInitialized] = useState(false);
  const [paying, setPaying] = useState(false);
  const readyRef = useRef(false);

  useEffect(() => {
    if (disabled) return undefined;
    const t = setTimeout(() => {
      setInitialized(true);
      if (!readyRef.current) {
        readyRef.current = true;
        if (externalSubmitButton) onExternalSubmitReady?.({ submit: async () => ({ ...DEMO_FORM_DATA }) });
        onReady?.();
      }
    }, 700);
    return () => clearTimeout(t);
  }, [disabled]);

  useEffect(() => () => { if (externalSubmitButton) onExternalSubmitReady?.(null); }, []);

  const pagar = async () => {
    setPaying(true);
    try {
      await onSuccess?.({ ...DEMO_FORM_DATA });
    } catch (err) {
      onError?.(err);
    } finally {
      setPaying(false);
    }
  };

  return __html`<div class="${`mp-bricks-container${embedded ? ' mp-bricks-container--embedded' : ''}`}">
${disabled && !initialized ? __html`<div class="mp-bricks-loading"><div class="mp-bricks-spinner"><i class="fas fa-spinner fa-spin"></i></div><p>Esperando datos de envío para cargar el pago…</p></div>` : ''}
${!disabled && !initialized ? __html`<div class="mp-bricks-loading"><div class="mp-bricks-spinner"><i class="fas fa-spinner fa-spin"></i></div><p>Inicializando MercadoPago...</p><p style="font-size:0.85rem;color:#666;margin-top:0.5rem;">Esto puede tardar unos segundos</p></div>` : ''}
${initialized ? __html`<div class="mp-bricks-payment-form"><div id="mp-bricks-container" class="aa-demo-mp">
<div class="aa-demo-mp__badge"><i class="fas fa-flask"></i> Pago simulado</div>
<p class="aa-demo-mp__title">Esta es una demostración</p>
<p class="aa-demo-mp__text">Acá el sitio real muestra el formulario seguro de Mercado Pago. En la demo no se cobra nada ni se piden datos de tarjeta: al confirmar se registra una compra de ejemplo${amount ? __html` por <strong>${formatARS(amount)}</strong>` : ''}.</p>
${externalSubmitButton ? '' : __html`<button type="button" class="aa-demo-mp__btn"${__on('click', pagar)}${paying ? ' disabled' : ''}>${paying ? 'Procesando…' : 'Pagar (simulado)'}</button>`}
</div></div>` : ''}
</div>`;
};

export default MercadoPagoBricks;
