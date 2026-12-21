/*
 * Pantalla de pago simulado (solo demo). Reemplaza el checkout de Mercado Pago de la consulta virtual:
 * no pide datos de tarjeta ni llama a ningún servicio. Al terminar vuelve a "Mis turnos" igual que el sitio real.
 */
import { html, on, attr, useState, useEffect } from '../lib/runtime.js';
import { useSearchParams, hardNavigate } from '../lib/router.js';

const money = (n) => Number(n || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

export default function DemoPagoSimulado() {
  const [params] = useSearchParams();
  const turno = params.get('turno');
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`./api/demo/salud-pago/${encodeURIComponent(turno || '')}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || 'No encontramos el pago.'); setInfo(d); })
      .catch((e) => setError(e.message));
  }, [turno]);

  const volver = () => hardNavigate(`/mis-turnos?pago=${turno}`);
  const pagar = async (resultado) => {
    setBusy(true);
    try {
      await fetch(`./api/demo/salud-pago/${encodeURIComponent(turno)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resultado }) });
    } finally {
      volver();
    }
  };

  const pendiente = info && info.estado === 'pendiente' && info.turnoEstado === 'pendiente_pago';
  return html`<div class="aa-demo-checkout">
<div class="aa-demo-checkout__card">
<span class="aa-demo-mp__badge">Pago simulado · demo</span>
<h1 class="aa-demo-checkout__title">Mercado Pago (simulado)</h1>
<p class="aa-demo-mp__text">En el sitio real acá se abre el checkout de Mercado Pago. En la demo no se cobra nada ni se piden datos de tarjeta: elegí el resultado del pago para ver cómo sigue el flujo.</p>
${error ? html`<p class="aa-demo-checkout__error">${error}</p>` : ''}
${info ? html`<dl class="aa-demo-checkout__detail">
<div><dt>Concepto</dt><dd>${info.titulo}</dd></div>
<div><dt>Turno</dt><dd>${info.cuando}</dd></div>
${info.profesional ? html`<div><dt>Profesional</dt><dd>${info.profesional}</dd></div>` : ''}
<div><dt>Total</dt><dd><strong>${money(info.monto)}</strong></dd></div>
</dl>
${pendiente ? html`<div class="aa-demo-checkout__actions">
<button type="button" class="aa-demo-mp__btn"${attr('disabled', busy)}${on('click', () => pagar('approved'))}>Aprobar pago (simulado)</button>
<button type="button" class="aa-demo-checkout__ghost"${attr('disabled', busy)}${on('click', () => pagar('rejected'))}>Simular pago rechazado</button>
</div>` : html`<p class="aa-demo-mp__text">Este pago ya no está pendiente.</p>`}` : (!error ? html`<p class="aa-demo-mp__text">Cargando…</p>` : '')}
<button type="button" class="aa-demo-checkout__link"${on('click', volver)}>Volver a Mis turnos sin pagar</button>
</div>
</div>`;
}
