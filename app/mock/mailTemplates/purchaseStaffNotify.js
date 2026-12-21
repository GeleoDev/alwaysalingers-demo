/**
 * Correo interno tras una compra (reenvío a equipo): productos, comprador,
 * datos de envío / ubicación (sin datos de tarjeta ni de pago).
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

function formatDateTime(isoOrDate) {
    if (!isoOrDate) return '';
    const d = typeof isoOrDate === 'string' || typeof isoOrDate === 'number' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(d.getTime())) return '';
    try {
        return new Intl.DateTimeFormat('es-AR', {
            dateStyle: 'long',
            timeStyle: 'short',
            timeZone: 'America/Argentina/Buenos_Aires',
        }).format(d);
    } catch {
        return d.toISOString();
    }
}

function lineTypeMeta(productType) {
    const t = String(productType || '')
        .toLowerCase()
        .trim();
    const map = {
        course: { label: 'Curso', accent: '#2563eb', badgeBg: '#dbeafe', badgeBorder: '#bfdbfe' },
        event: { label: 'Evento', accent: '#0d9488', badgeBg: '#ccfbf1', badgeBorder: '#99f6e4' },
        consult: { label: 'Asesoría', accent: '#7c3aed', badgeBg: '#ede9fe', badgeBorder: '#ddd6fe' },
        asesoria: { label: 'Asesoría', accent: '#7c3aed', badgeBg: '#ede9fe', badgeBorder: '#ddd6fe' },
        item: { label: 'Tienda', accent: '#ea580c', badgeBg: '#ffedd5', badgeBorder: '#fed7aa' },
        items: { label: 'Tienda', accent: '#ea580c', badgeBg: '#ffedd5', badgeBorder: '#fed7aa' },
        physical: { label: 'Físico', accent: '#d97706', badgeBg: '#fef3c7', badgeBorder: '#fde68a' },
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

function infoCard(title, accentColor, bodyHtml) {
    return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;background:linear-gradient(180deg,#fafbff 0%,#f8fafc 100%);border-radius:14px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,0.9);">
  <tr>
    <td style="padding:14px 18px 12px;border-bottom:1px solid #e8ecf1;border-left:4px solid ${accentColor};">
      <div style="font-size:12px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.06em;">${title}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:14px 18px 16px;font-size:14px;color:#334155;line-height:1.65;">
      ${bodyHtml}
    </td>
  </tr>
</table>`;
}

function detailRow(label, value) {
    if (value == null || String(value).trim() === '') return '';
    return `<div style="margin-bottom:10px;padding-left:2px;border-left:3px solid #cbd5e1;">
  <div style="padding-left:12px;">
    <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;">${escapeHtml(label)}</div>
    <div style="color:#0f172a;font-size:14px;margin-top:3px;font-weight:500;">${escapeHtml(String(value))}</div>
  </div>
</div>`;
}

/**
 * @param {object} p
 * @param {string} p.orderNumber
 * @param {number} [p.orderId]
 * @param {number} p.totalAmount
 * @param {string} [p.currency]
 * @param {{ title: string, quantity: number, unitPrice: number, productType?: string }[]} p.lines
 * @param {{ id: number, nombre?: string, apellido?: string, email: string }} p.buyer
 * @param {object | null} [p.delivery]
 * @param {string|Date} p.purchaseAt
 * @param {string} [p.previewBannerText]
 */
export function buildPurchaseStaffNotifyHtml(p) {
    const previewBanner = (p.previewBannerText || '').trim()
        ? `<tr>
          <td style="padding:14px 20px;background:linear-gradient(90deg,#fef3c7,#fffbeb);border-bottom:1px solid #fcd34d;color:#92400e;font-size:13px;line-height:1.5;text-align:center;font-weight:600;">
            ${escapeHtml(String(p.previewBannerText).trim())}
          </td>
        </tr>`
        : '';

    const orderNo = escapeHtml(p.orderNumber || '');
    const totalStr = escapeHtml(formatMoney(p.totalAmount, p.currency));
    const when = escapeHtml(formatDateTime(p.purchaseAt));
    const buyerNameRaw = `${p.buyer?.nombre || ''} ${p.buyer?.apellido || ''}`.trim();
    const buyerId = p.buyer?.id != null ? String(p.buyer.id) : '';

    const inkMuted = '#64748b';
    const pageBg = '#eef2ff';
    const cardShadow = '0 10px 40px rgba(30, 64, 175, 0.10), 0 2px 12px rgba(15, 23, 42, 0.06)';
    const summaryShadow = 'inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 3px rgba(15, 23, 42, 0.04)';
    const accentInternal = '#0f766e';

    const linesRows = (p.lines || [])
        .map((line) => {
            const meta = lineTypeMeta(line.productType);
            const title = escapeHtml(line.title || 'Producto');
            const qty = Math.max(1, parseInt(String(line.quantity || 1), 10) || 1);
            const unit = formatMoney(line.unitPrice, p.currency);
            const sub = formatMoney(Number(line.unitPrice) * qty, p.currency);
            const typePill = `<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;background:${meta.badgeBg};border:1px solid ${meta.badgeBorder};color:${meta.accent};">${escapeHtml(meta.label)}</span>`;
            return `<tr>
  <td style="padding:14px 16px 14px 18px;border-bottom:1px solid #e8ecf1;vertical-align:middle;border-left:4px solid ${meta.accent};">
    <div style="margin-bottom:6px;">${typePill}</div>
    <div style="font-size:15px;font-weight:700;color:#0f172a;line-height:1.35;">${title}</div>
  </td>
  <td style="padding:14px 10px;border-bottom:1px solid #e8ecf1;font-size:14px;color:#475569;text-align:center;vertical-align:middle;">${qty}</td>
  <td style="padding:14px 12px;border-bottom:1px solid #e8ecf1;font-size:14px;color:#475569;text-align:right;white-space:nowrap;vertical-align:middle;">${escapeHtml(unit)}</td>
  <td style="padding:14px 16px 14px 12px;border-bottom:1px solid #e8ecf1;font-size:15px;font-weight:800;color:#0f172a;text-align:right;white-space:nowrap;vertical-align:middle;">${escapeHtml(sub)}</td>
</tr>`;
        })
        .join('');

    const buyerBody = [
        detailRow('Nombre', buyerNameRaw || null),
        detailRow('Email', p.buyer?.email || null),
        buyerId ? detailRow('ID usuario', buyerId) : '',
    ]
        .filter(Boolean)
        .join('');

    let deliveryBody = '';
    const d = p.delivery;
    if (d && typeof d === 'object') {
        const street = `${d.calle || ''} ${d.numero || ''}`.trim();
        deliveryBody = [
            detailRow('Dirección', street || null),
            detailRow('Piso / Depto', [d.piso, d.departamento].filter(Boolean).join(' · ') || null),
            detailRow('Entre calles', d.entreCalles || null),
            detailRow('Localidad', d.localidad || null),
            detailRow('Provincia', d.provincia || null),
            detailRow('Código postal', d.codigoPostal || null),
        ]
            .filter(Boolean)
            .join('');
    }
    if (!deliveryBody) {
        deliveryBody =
            '<p style="margin:0;color:#64748b;font-size:14px;line-height:1.55;">No hay datos de envío registrados para esta orden (compra de prueba o flujo sin envío).</p>';
    }

    const itemCount = (p.lines || []).reduce(
        (s, l) => s + Math.max(1, parseInt(String(l.quantity || 1), 10) || 1),
        0,
    );

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Nueva compra — Always Aligners</title>
</head>
<body style="margin:0;padding:0;background:${pageBg};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#e0e7ff 0%,#eef2ff 35%,#f8fafc 100%);padding:32px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" style="max-width:640px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:${cardShadow};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
        ${previewBanner}
        <tr>
          <td style="background:linear-gradient(180deg,#f0fdfa 0%,#ffffff 72%);padding:28px 26px 22px;border-bottom:1px solid #e8edf5;">
            <div style="display:inline-block;padding:7px 14px;border-radius:999px;background:#ccfbf1;border:1px solid #5eead4;font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#0f766e;">Notificación interna</div>
            <div style="font-size:26px;font-weight:800;margin-top:14px;line-height:1.2;letter-spacing:-0.02em;color:#134e4a;">Nueva compra</div>
            <div style="font-size:14px;margin-top:10px;color:#475569;line-height:1.55;">Se registró un pago acreditado. Revisá el detalle para preparar el pedido.</div>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 22px 8px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#fafbff 0%,#f1f5f9 100%);border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:${summaryShadow};">
              <tr>
                <td style="padding:18px 20px;border-bottom:1px solid #e2e8f0;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                      <td style="vertical-align:top;">
                        <div style="font-size:11px;color:${inkMuted};text-transform:uppercase;letter-spacing:0.08em;font-weight:800;">Orden</div>
                        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:6px;letter-spacing:-0.02em;">${orderNo}</div>
                        ${p.orderId != null ? `<div style="font-size:12px;color:#94a3b8;margin-top:6px;">ID interno ${escapeHtml(String(p.orderId))}</div>` : ''}
                      </td>
                      <td style="text-align:right;vertical-align:top;">
                        <div style="font-size:11px;color:${inkMuted};text-transform:uppercase;letter-spacing:0.08em;font-weight:800;">Total</div>
                        <div style="font-size:24px;font-weight:800;color:#0f766e;margin-top:6px;letter-spacing:-0.03em;">${totalStr}</div>
                        <div style="font-size:12px;color:#64748b;margin-top:6px;">${itemCount} unidad${itemCount === 1 ? '' : 'es'}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              ${when ? `<tr>
                <td style="padding:14px 20px 16px;font-size:13px;color:#475569;background:#f8fafc;border-top:1px solid #f1f5f9;">
                  <strong style="color:#334155;">Fecha y hora</strong><br>
                  <span style="color:#0f172a;font-weight:600;">${when}</span>
                </td>
              </tr>` : ''}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 22px 4px;">
            ${infoCard('Comprador', accentInternal, buyerBody)}
          </td>
        </tr>
        <tr>
          <td style="padding:0 22px 4px;">
            ${infoCard('Datos de envío', '#2563eb', deliveryBody)}
          </td>
        </tr>
        <tr>
          <td style="padding:6px 22px 8px;">
            <div style="font-size:16px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;padding-bottom:2px;border-bottom:2px solid #e0e7ff;display:inline-block;">Productos</div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 18px 22px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#fcfdff;box-shadow:inset 0 1px 0 rgba(255,255,255,0.95), 0 4px 18px rgba(148, 163, 184, 0.1);">
              <tr style="background:linear-gradient(180deg,#f1f5f9,#f8fafc);">
                <th align="left" style="padding:11px 16px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;">Producto</th>
                <th style="padding:11px 10px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;">Cant.</th>
                <th align="right" style="padding:11px 12px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;">Unit.</th>
                <th align="right" style="padding:11px 16px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;">Subtotal</th>
              </tr>
              ${linesRows || `<tr><td colspan="4" style="padding:28px;text-align:center;color:#94a3b8;font-size:14px;">Sin ítems en la orden</td></tr>`}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 22px 22px;border-top:1px solid #e2e8f0;background:linear-gradient(180deg,#fafbfc,#f1f5f9);font-size:12px;color:#64748b;line-height:1.6;text-align:center;">
            Always Aligners · correo automático de reenvío (REENVIO_MAIL). No incluye datos de tarjeta.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

export function buildPurchaseStaffNotifyText(p) {
    const previewNote = (p.previewBannerText || '').trim();
    const buyerName = `${p.buyer?.nombre || ''} ${p.buyer?.apellido || ''}`.trim();
    const lines = (p.lines || [])
        .map((line) => {
            const meta = lineTypeMeta(line.productType);
            const qty = Math.max(1, parseInt(String(line.quantity || 1), 10) || 1);
            const sub = formatMoney(Number(line.unitPrice) * qty, p.currency);
            return `- [${meta.label}] ${line.title || 'Producto'} x${qty} → ${sub}`;
        })
        .join('\n');

    let deliveryTxt = '';
    const d = p.delivery;
    if (d && typeof d === 'object') {
        deliveryTxt = [
            d.calle || d.numero ? `Dirección: ${d.calle || ''} ${d.numero || ''}`.trim() : '',
            d.piso || d.departamento ? `Piso / Depto: ${[d.piso, d.departamento].filter(Boolean).join(' · ')}` : '',
            d.entreCalles ? `Entre calles: ${d.entreCalles}` : '',
            d.localidad ? `Localidad: ${d.localidad}` : '',
            d.provincia ? `Provincia: ${d.provincia}` : '',
            d.codigoPostal ? `CP: ${d.codigoPostal}` : '',
        ]
            .filter(Boolean)
            .join('\n');
    } else {
        deliveryTxt = 'Datos de envío: no registrados.';
    }

    const head = previewNote
        ? [`[Simulación] ${previewNote}`, '', 'Nueva compra (notificación interna)', '']
        : ['Nueva compra (notificación interna)', ''];

    return [
        ...head,
        `Orden: ${p.orderNumber || ''}`,
        p.orderId != null ? `ID orden: ${p.orderId}` : '',
        `Total: ${formatMoney(p.totalAmount, p.currency)}`,
        formatDateTime(p.purchaseAt) ? `Fecha y hora: ${formatDateTime(p.purchaseAt)}` : '',
        '',
        'Comprador:',
        buyerName || '—',
        `Email: ${p.buyer?.email || ''}`,
        p.buyer?.id != null ? `ID usuario: ${p.buyer.id}` : '',
        '',
        'Datos de envío / ubicación:',
        deliveryTxt,
        '',
        'Productos:',
        lines || '(sin ítems)',
    ]
        .filter(Boolean)
        .join('\n');
}
