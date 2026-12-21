/**
 * HTML y texto plano para el correo de confirmación de compra (post-pago).
 * Diseño claro (sin iconos ni imágenes decorativas), paleta alineada al sitio.
 */

function escapeHtml(s) {
    if (s == null) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatMoney(amount, currency) {
    const n = Number(amount);
    const ccy = (currency || 'ARS').toUpperCase();
    try {
        return new Intl.NumberFormat('es-AR', { style: 'currency', currency: ccy }).format(n);
    } catch {
        return `${ccy} ${Number.isFinite(n) ? n.toFixed(2) : amount}`;
    }
}

function hasPhysicalLines(lines) {
    return (lines || []).some((line) => {
        const t = String(line.productType || '').toLowerCase();
        return t === 'item' || t === 'items' || t === 'physical';
    });
}

function whatsappEmailButton(href, label) {
    if (!href) return '';
    const url = escapeHtml(href);
    const text = escapeHtml(label);
    return `
<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:14px auto 0;">
  <tr>
    <td align="center" bgcolor="#25D366" style="background-color:#25D366;border-radius:10px;border:2px solid #128C7E;">
      <a href="${url}" target="_blank" rel="noopener noreferrer"
         style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.25;color:#ffffff;text-decoration:none;">
        ${text}
      </a>
    </td>
  </tr>
</table>`;
}

function physicalShippingNoticeHtml(p) {
    if (!hasPhysicalLines(p.lines)) return '';
    return `
<tr>
  <td style="padding:0 22px 24px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:14px;">
      <tr>
        <td style="padding:18px 20px;font-size:14px;color:#065f46;line-height:1.6;">
          <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#047857;margin-bottom:8px;">Envío</div>
          <div style="font-weight:700;color:#064e3b;">Los envíos de productos físicos se coordinan por WhatsApp una vez realizada la compra.</div>
          <div style="margin-top:8px;color:#047857;">Escribinos con el número de orden para acordar dirección, horario y modalidad de entrega.</div>
          ${whatsappEmailButton(p.whatsappUrl, 'Coordinar envío por WhatsApp')}
        </td>
      </tr>
    </table>
  </td>
</tr>`;
}

function formatDate(isoOrDate) {
    if (!isoOrDate) return '';
    const d = typeof isoOrDate === 'string' || typeof isoOrDate === 'number' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(d.getTime())) return '';
    try {
        return new Intl.DateTimeFormat('es-AR', {
            dateStyle: 'long',
            timeStyle: 'short',
        }).format(d);
    } catch {
        return d.toISOString();
    }
}

/** Metadatos por tipo de línea del checkout */
function lineTypeMeta(productType) {
    const t = String(productType || '')
        .toLowerCase()
        .trim();
    const map = {
        course: {
            label: 'Curso online',
            accent: '#2563eb',
            badgeBg: '#dbeafe',
            badgeBorder: '#bfdbfe',
        },
        event: {
            label: 'Evento',
            accent: '#0d9488',
            badgeBg: '#ccfbf1',
            badgeBorder: '#99f6e4',
        },
        consult: {
            label: 'Asesoría',
            accent: '#7c3aed',
            badgeBg: '#ede9fe',
            badgeBorder: '#ddd6fe',
        },
        asesoria: {
            label: 'Asesoría',
            accent: '#7c3aed',
            badgeBg: '#ede9fe',
            badgeBorder: '#ddd6fe',
        },
        item: {
            label: 'Tienda',
            accent: '#ea580c',
            badgeBg: '#ffedd5',
            badgeBorder: '#fed7aa',
        },
        items: {
            label: 'Tienda',
            accent: '#ea580c',
            badgeBg: '#ffedd5',
            badgeBorder: '#fed7aa',
        },
        physical: {
            label: 'Producto físico',
            accent: '#d97706',
            badgeBg: '#fef3c7',
            badgeBorder: '#fde68a',
        },
    };
    return (
        map[t] || {
            label: 'Producto',
            accent: '#475569',
            badgeBg: '#f1f5f9',
            badgeBorder: '#e2e8f0',
        }
    );
}

/**
 * @param {object} p
 * @param {string} p.firstName
 * @param {string} p.orderNumber
 * @param {number} [p.orderId]
 * @param {number} p.totalAmount
 * @param {string} [p.currency]
 * @param {{ title: string, quantity: number, unitPrice: number, productType: string }[]} p.lines
 * @param {string} p.paymentId
 * @param {string} [p.paymentMethodId]
 * @param {number} [p.installments]
 * @param {string|Date} [p.approvedAt]
 * @param {string} p.siteBaseUrl — sin barra final
 * @returns {string}
 */
export function buildPurchaseConfirmationHtml(p) {
    const first = escapeHtml(p.firstName || 'Cliente');
    const orderNo = escapeHtml(p.orderNumber || '');
    const totalStr = formatMoney(p.totalAmount, p.currency);
    const when = formatDate(p.approvedAt);
    const payId = escapeHtml(String(p.paymentId || ''));
    const method = escapeHtml(String(p.paymentMethodId || '—'));
    const inst = Math.max(1, parseInt(String(p.installments || 1), 10) || 1);

    const inkBody = '#334155';
    const inkMuted = '#64748b';
    const pageBg = '#eef2ff';
    const cardShadow = '0 10px 40px rgba(30, 64, 175, 0.10), 0 2px 12px rgba(15, 23, 42, 0.06)';
    const summaryShadow = 'inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 3px rgba(15, 23, 42, 0.04)';
    const rows = (p.lines || [])
        .map((line) => {
            const meta = lineTypeMeta(line.productType);
            const title = escapeHtml(line.title || 'Producto');
            const qty = Math.max(1, parseInt(String(line.quantity || 1), 10) || 1);
            const unit = formatMoney(line.unitPrice, p.currency);
            const sub = formatMoney(Number(line.unitPrice) * qty, p.currency);
            const typePill = `<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;background:${meta.badgeBg};border:1px solid ${meta.badgeBorder};color:${meta.accent};">${escapeHtml(meta.label)}</span>`;
            return `
<tr>
  <td style="padding:16px 14px 16px 18px;border-bottom:1px solid #e8ecf1;vertical-align:middle;border-left:4px solid ${meta.accent};">
    <div style="margin-bottom:8px;">${typePill}</div>
    <div style="font-size:16px;font-weight:700;color:#0f172a;line-height:1.35;">${title}</div>
    <div style="font-size:13px;color:${inkMuted};margin-top:8px;">Cantidad: <strong style="color:${inkBody};">${qty}</strong> · Precio unit.: <span style="color:${inkBody};">${unit}</span></div>
  </td>
  <td style="padding:16px 16px 16px 10px;border-bottom:1px solid #e8ecf1;text-align:right;vertical-align:middle;white-space:nowrap;">
    <div style="font-size:16px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;">${sub}</div>
  </td>
</tr>`;
        })
        .join('');

    const metaRow = (label, valueHtml) =>
        `<div style="margin-bottom:10px;padding-left:2px;border-left:3px solid #cbd5e1;">
  <div style="padding-left:12px;">
    <strong style="color:${inkBody};font-size:13px;">${label}</strong>
    <div style="color:#475569;font-size:13px;margin-top:2px;line-height:1.5;">${valueHtml}</div>
  </div>
</div>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Confirmación de compra</title>
</head>
<body style="margin:0;padding:0;background:${pageBg};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#e0e7ff 0%,#eef2ff 35%,#f8fafc 100%);padding:32px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:${cardShadow};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
        <tr>
          <td style="background:linear-gradient(180deg,#f4f7ff 0%,#ffffff 72%);padding:32px 28px 26px;border-bottom:1px solid #e8edf5;">
            <div style="display:inline-block;padding:7px 14px;border-radius:999px;background:#dbeafe;border:1px solid #93c5fd;font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#1e40af;box-shadow:0 2px 10px rgba(59,130,246,0.15);">Compra confirmada</div>
            <div style="font-size:26px;font-weight:800;margin-top:16px;line-height:1.2;letter-spacing:-0.02em;color:#1e3a8a;">Gracias, ${first}</div>
            <div style="font-size:15px;margin-top:12px;color:#475569;line-height:1.6;max-width:32em;">Tu pago se acreditó correctamente. Guardá este correo como comprobante y accedé a tu contenido cuando quieras.</div>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 22px 12px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#fafbff 0%,#f1f5f9 100%);border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:${summaryShadow};">
              <tr>
                <td style="padding:18px 20px;border-bottom:1px solid #e2e8f0;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                      <td style="vertical-align:top;">
                        <div style="font-size:11px;color:${inkMuted};text-transform:uppercase;letter-spacing:0.08em;font-weight:800;">Número de orden</div>
                        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:6px;letter-spacing:-0.02em;">${orderNo}</div>
                        ${p.orderId != null ? `<div style="font-size:12px;color:#94a3b8;margin-top:6px;">ID interno: ${escapeHtml(String(p.orderId))}</div>` : ''}
                      </td>
                      <td style="text-align:right;vertical-align:top;">
                        <div style="font-size:11px;color:${inkMuted};text-transform:uppercase;letter-spacing:0.08em;font-weight:800;">Total pagado</div>
                        <div style="font-size:24px;font-weight:800;color:#1d4ed8;margin-top:6px;letter-spacing:-0.03em;text-shadow:0 1px 0 rgba(255,255,255,0.8);">${escapeHtml(totalStr)}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 20px 18px;font-size:13px;color:#475569;line-height:1.65;background:#f8fafc;">
                  ${when ? metaRow('Fecha', escapeHtml(when)) : ''}
                  ${metaRow('ID de pago (Mercado Pago)', payId)}
                  ${metaRow('Medio y cuotas', `${method} · ${inst} cuota${inst === 1 ? '' : 's'}`)}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 22px 10px;">
            <table role="presentation" cellspacing="0" cellpadding="0" width="100%">
              <tr>
                <td style="height:1px;background:linear-gradient(90deg,transparent,#cbd5e1 12%,#cbd5e1 88%,transparent);font-size:0;line-height:0;">&nbsp;</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:6px 22px 12px;">
            <div style="font-size:17px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;padding-bottom:2px;border-bottom:2px solid #e0e7ff;display:inline-block;">Productos incluidos</div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 18px 24px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#fcfdff;box-shadow:inset 0 1px 0 rgba(255,255,255,0.95), 0 4px 18px rgba(148, 163, 184, 0.12);">
              ${rows || `<tr><td colspan="2" style="padding:28px;color:${inkMuted};text-align:center;">Sin líneas de detalle.</td></tr>`}
            </table>
          </td>
        </tr>
        ${physicalShippingNoticeHtml(p)}
        <tr>
          <td style="padding:18px 22px;border-top:1px solid #e2e8f0;background:linear-gradient(180deg,#fafbfc,#f1f5f9);font-size:12px;color:${inkMuted};line-height:1.6;">
            <span style="display:inline-block;padding:10px 12px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 2px 8px rgba(15,23,42,0.04);">Si no reconocés esta compra, contactanos de inmediato desde la web.</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

export function buildPurchaseConfirmationText(p) {
    const lines = (p.lines || [])
        .map((line) => {
            const meta = lineTypeMeta(line.productType);
            const qty = Math.max(1, parseInt(String(line.quantity || 1), 10) || 1);
            const sub = formatMoney(Number(line.unitPrice) * qty, p.currency);
            return `- [${meta.label}] ${line.title || 'Producto'} x${qty} → ${sub}`;
        })
        .join('\n');
    return [
        `Hola ${p.firstName || 'Cliente'},`,
        '',
        `Tu compra fue confirmada. Orden: ${p.orderNumber || ''}`,
        p.orderId != null ? `ID orden: ${p.orderId}` : '',
        `Total: ${formatMoney(p.totalAmount, p.currency)}`,
        formatDate(p.approvedAt) ? `Fecha: ${formatDate(p.approvedAt)}` : '',
        `Pago Mercado Pago ID: ${p.paymentId}`,
        `Medio: ${p.paymentMethodId || '—'} · Cuotas: ${p.installments || 1}`,
        '',
        'Detalle:',
        lines || '(sin ítems)',
        hasPhysicalLines(p.lines)
            ? '\nLos envíos de productos físicos se coordinan por WhatsApp una vez realizada la compra.'
            : '',
        p.whatsappUrl ? `Coordinar envío: ${p.whatsappUrl}` : '',
    ]
        .filter(Boolean)
        .join('\n');
}
