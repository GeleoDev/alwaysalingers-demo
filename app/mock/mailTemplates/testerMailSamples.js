/**
 * Plantillas de correo para el panel Pruebas (permiso Tester).
 */

import {
    buildPurchaseConfirmationHtml,
    buildPurchaseConfirmationText,
} from './purchaseConfirmation.js';
import {
    buildPurchaseStaffNotifyHtml,
    buildPurchaseStaffNotifyText,
} from './purchaseStaffNotify.js';

function escapeHtml(s) {
    if (s == null) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Catálogo expuesto al front y usado en el controlador */
export const TESTER_MAIL_TEMPLATES = [
    {
        id: 'purchase_demo',
        title: 'Confirmación de compra (muestra)',
        description:
            'Mismo diseño que el mail post-compra, con datos ficticios y el nombre del usuario elegido.',
    },
    {
        id: 'novedades_bloque',
        title: 'Bloque tipo novedades / newsletter',
        description: 'Encabezado, texto breve y botón CTA (estilo comunicación masiva).',
    },
    {
        id: 'recordatorio_simple',
        title: 'Recordatorio simple',
        description: 'Mensaje corto tipo aviso o recordatorio con enlace.',
    },
    {
        id: 'staff_notify_demo',
        title: 'Notificación interna / reenvío (muestra)',
        description:
            'Igual que el correo que recibe REENVIO_MAIL tras una compra: productos, comprador, envío y hora (sin datos de tarjeta). Datos ficticios.',
    },
];

const ALLOWED_IDS = new Set(TESTER_MAIL_TEMPLATES.map((t) => t.id));

export function isTesterTemplateId(id) {
    return typeof id === 'string' && ALLOWED_IDS.has(id);
}

/**
 * @param {string} templateId
 * @param {{ id: number, nombre?: string, apellido?: string, email: string }} targetUser
 * @param {string} siteBaseUrl
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildTesterMail(templateId, targetUser, siteBaseUrl) {
    const site = (siteBaseUrl || '').replace(/\/$/, '');
    const first = targetUser.nombre || 'Usuario';
    const fullName = `${targetUser.nombre || ''} ${targetUser.apellido || ''}`.trim() || first;

    if (templateId === 'purchase_demo') {
        const mailPayload = {
            firstName: first,
            orderNumber: 'ORD-DEMO-PRUEBAS',
            orderId: 0,
            totalAmount: 12999.5,
            currency: 'ARS',
            lines: [
                {
                    title: 'Curso demo — Ortodoncia y alineadores',
                    quantity: 1,
                    unitPrice: 9999.5,
                    productType: 'course',
                },
                {
                    title: 'Entrada evento demo (1 día)',
                    quantity: 1,
                    unitPrice: 2000,
                    productType: 'event',
                },
                {
                    title: 'Kit de práctica (producto tienda)',
                    quantity: 1,
                    unitPrice: 1000,
                    productType: 'item',
                },
            ],
            paymentId: 'DEMO-MP-000000',
            paymentMethodId: 'visa',
            installments: 1,
            approvedAt: new Date().toISOString(),
            siteBaseUrl: site,
        };
        return {
            subject: `[Pruebas] Confirmación de compra (simulación) — ${fullName}`,
            html: buildPurchaseConfirmationHtml(mailPayload),
            text: buildPurchaseConfirmationText(mailPayload),
        };
    }

    if (templateId === 'novedades_bloque') {
        const name = escapeHtml(first);
        const siteHref = escapeHtml(site || '#');
        const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef2ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#e0e7ff 0%,#eef2ff 40%,#f8fafc 100%);padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 10px 40px rgba(30,64,175,0.10),0 2px 12px rgba(15,23,42,0.06);">
      <tr>
        <td style="background:linear-gradient(180deg,#f4f7ff 0%,#ffffff 70%);padding:28px 24px 22px;border-bottom:1px solid #e8edf5;">
          <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#dbeafe;border:1px solid #93c5fd;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#1e40af;">Novedades</div>
          <div style="font-size:22px;font-weight:800;color:#1e3a8a;margin-top:14px;letter-spacing:-0.02em;">Always Aligners</div>
          <div style="font-size:13px;color:#64748b;margin-top:6px;">Correo de prueba · panel Pruebas → Mailing</div>
        </td>
      </tr>
      <tr>
        <td style="padding:26px 24px 8px;color:#0f172a;font-size:15px;line-height:1.6;">
          <p style="margin:0 0 14px;">Hola ${name},</p>
          <p style="margin:0 0 14px;">Este es un <strong>correo de prueba</strong> del tipo &laquo;novedades / newsletter&raquo;. Sirve para revisar tipografía, colores y entrega en distintas casillas.</p>
          <p style="margin:0 0 22px;color:#475569;font-size:14px;line-height:1.55;">No incluye imágenes ni iconos: el diseño es intencionalmente claro y ligero.</p>
          <a href="${siteHref}" style="display:inline-block;padding:13px 22px;background:#ffffff;color:#1e3a8a;text-decoration:none;border-radius:12px;font-weight:700;font-size:14px;border:1px solid #93c5fd;box-shadow:0 6px 22px rgba(59,130,246,0.22);">Ir al sitio</a>
        </td>
      </tr>
      <tr>
        <td style="padding:18px 24px 22px;border-top:1px solid #e2e8f0;background:linear-gradient(180deg,#fafbfc,#f1f5f9);font-size:12px;color:#64748b;line-height:1.55;">
          <span style="display:inline-block;padding:10px 12px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 2px 8px rgba(15,23,42,0.04);">Enviado solo como prueba. No es una compra real.</span>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;
        const text = `Hola ${first},\n\nCorreo de prueba (novedades/newsletter) desde panel Pruebas → Mailing.\nSitio: ${site || '(sin FRONTEND_URL)'}\n`;
        return {
            subject: `[Pruebas] Novedades / newsletter (simulación)`,
            html,
            text,
        };
    }

    if (templateId === 'recordatorio_simple') {
        const name = escapeHtml(first);
        const siteHref = escapeHtml(site || '#');
        const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef2ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#e0e7ff 0%,#f8fafc 100%);padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;box-shadow:0 10px 36px rgba(30,64,175,0.09),0 2px 10px rgba(15,23,42,0.05);">
      <tr>
        <td style="padding:8px 8px 0;">
          <div style="height:4px;border-radius:999px;background:linear-gradient(90deg,#93c5fd,#a5b4fc,#5eead4);margin:16px 20px 0;"></div>
        </td>
      </tr>
      <tr>
        <td style="padding:22px 26px 10px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#64748b;">Recordatorio</div>
          <div style="font-size:19px;font-weight:800;color:#1e3a8a;margin-top:10px;letter-spacing:-0.02em;">Hola ${name}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:0 26px 26px;color:#334155;font-size:15px;line-height:1.65;">
          <p style="margin:0 0 16px;">Este mensaje es una <strong>simulación de recordatorio</strong> enviada desde el panel <strong>Pruebas → Mailing</strong>.</p>
          <a href="${siteHref}" style="display:inline-block;padding:12px 18px;background:#ffffff;color:#6d28d9;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;border:1px solid #c4b5fd;box-shadow:0 6px 18px rgba(124,58,237,0.15);">Abrir sitio</a>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;
        const text = `Hola ${first},\n\nRecordatorio de prueba (panel Pruebas).\n${site || ''}\n`;
        return {
            subject: `[Pruebas] Recordatorio (simulación)`,
            html,
            text,
        };
    }

    if (templateId === 'staff_notify_demo') {
        const staffPayload = {
            orderNumber: 'ORD-DEMO-REENVIO',
            orderId: 12345,
            totalAmount: 12999.5,
            currency: 'ARS',
            lines: [
                {
                    title: 'Curso demo — Ortodoncia y alineadores',
                    quantity: 1,
                    unitPrice: 9999.5,
                    productType: 'course',
                },
                {
                    title: 'Entrada evento demo (1 día)',
                    quantity: 1,
                    unitPrice: 2000,
                    productType: 'event',
                },
                {
                    title: 'Kit de práctica (producto tienda)',
                    quantity: 1,
                    unitPrice: 1000,
                    productType: 'item',
                },
            ],
            buyer: {
                id: targetUser.id,
                nombre: targetUser.nombre || '',
                apellido: targetUser.apellido || '',
                email: targetUser.email,
            },
            delivery: {
                calle: 'Av. Corrientes',
                numero: '1234',
                piso: '3',
                departamento: 'B',
                entreCalles: 'Florida y Maipú',
                localidad: 'CABA',
                provincia: 'Ciudad Autónoma de Buenos Aires',
                codigoPostal: 'C1043',
            },
            purchaseAt: new Date().toISOString(),
            previewBannerText:
                'Correo de prueba · mismo diseño que el reenvío interno (REENVIO_MAIL) tras un pago real.',
        };
        return {
            subject: `[Pruebas] Notificación interna / reenvío (simulación) — ${fullName}`,
            html: buildPurchaseStaffNotifyHtml(staffPayload),
            text: buildPurchaseStaffNotifyText(staffPayload),
        };
    }

    throw new Error(`Plantilla no soportada: ${templateId}`);
}
