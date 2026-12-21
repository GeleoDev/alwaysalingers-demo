/* Carrito y pago simulado: arma la orden y aplica los efectos de una compra aprobada, como el servidor real. */
import { byPk, one, all, create, update, nowIso, toJSON } from '../orm.js';
import { sendDemoMail } from '../db.js';
import { requireUser, status } from './util.js';
import { formatMoney } from './format.js';

const PHYSICAL = new Set(['item', 'items', 'physical']);

function physicalStock(catalogProductId, itemVariantId = null) {
  const product = one('products', { id: Number(catalogProductId), type: 'item', status: 'active' });
  if (!product) return { availableStock: 0, requiresVariant: false, variantName: null, productName: null };
  const item = byPk('items', product.referenceId);
  if (!item) return { availableStock: 0, requiresVariant: false, variantName: null, productName: product.name };
  const variantCount = all('item_variantes', { item_id: item.id }).length;
  const vid = itemVariantId != null && itemVariantId !== '' ? parseInt(String(itemVariantId), 10) : NaN;
  if (!Number.isNaN(vid)) {
    const v = one('item_variantes', { id: vid, item_id: item.id });
    if (!v) return { availableStock: 0, requiresVariant: variantCount > 0, variantName: null, productName: product.name };
    return { availableStock: Math.max(0, v.stock_variante ?? 0), requiresVariant: false, variantName: v.nombre_variante || null, productName: product.name };
  }
  return { availableStock: Math.max(0, item.stockdisponible ?? 0), requiresVariant: false, variantName: null, productName: product.name };
}

export function validateCartStock(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) return { valid: true, lines: [] };
  const merged = new Map();
  for (const raw of rawItems) {
    const productType = String(raw.productType || raw.type || 'item').toLowerCase();
    if (!PHYSICAL.has(productType)) continue;
    const id = raw.id ?? raw.productId;
    const qty = Math.max(1, parseInt(String(raw.quantity ?? 1), 10) || 1);
    const rv = raw.itemVariantId ?? raw.item_variant_id;
    const itemVariantId = rv != null && rv !== '' && !Number.isNaN(Number(rv)) ? Number(rv) : null;
    const key = `${productType}:${id}:${itemVariantId ?? 'base'}`;
    if (merged.has(key)) merged.get(key).quantity += qty;
    else merged.set(key, { id, productType, itemVariantId, quantity: qty });
  }
  const lines = [];
  let valid = true;
  for (const e of merged.values()) {
    const s = physicalStock(e.id, e.itemVariantId);
    const ok = s.availableStock > 0 && e.quantity <= s.availableStock;
    if (!ok) valid = false;
    let message = null;
    if (s.availableStock <= 0) message = `Sin stock para "${s.productName || 'producto'}".`;
    else if (e.quantity > s.availableStock) message = `Stock insuficiente para "${s.variantName ? `${s.productName} — ${s.variantName}` : s.productName}" (disponible: ${s.availableStock}).`;
    lines.push({ id: e.id, productType: e.productType, itemVariantId: e.itemVariantId, requestedQuantity: e.quantity, availableStock: s.availableStock, maxQuantity: s.availableStock, requiresVariant: s.requiresVariant, ok, message });
  }
  return { valid, lines };
}

/* Producto del catálogo para cada línea (crea el producto si no existe, como el servidor). */
function productForLine(line) {
  const type = line.productType || line.type;
  const ref = line.id || line.productId || line.referenceId;
  const price = parseFloat(line.unit_price) || 0;
  if (type === 'asesoria' || type === 'consult') {
    const a = byPk('asesoria', ref);
    if (!a) throw new Error(`Asesoría ${ref} no encontrada`);
    let p = one('products', { type: 'consult', referenceId: Number(ref) });
    if (!p) {
      const prof = byPk('profesores', a.profesor_id) || {};
      const nombre = `${prof.Nombre || ''} ${prof.apellido || ''}`.trim() || 'Profesor';
      p = create('products', { name: `Asesoría con ${nombre}`, description: a.text || `Asesoría personalizada con ${nombre}`, price: Number(a.Precio || 0).toFixed(2), type: 'consult', referenceId: Number(ref), status: 'active', currency: 'ARS' });
    }
    return p;
  }
  if (type === 'course') {
    const c = byPk('courses', ref);
    if (!c) throw new Error(`Curso ${ref} no encontrado`);
    return one('products', { type: 'course', referenceId: Number(ref) })
      || create('products', { name: c.nombre || `Curso ${ref}`, description: c.descripcionBreve || '', price: price.toFixed(2), type: 'course', referenceId: Number(ref), status: 'active', currency: 'ARS', sku: `COURSE-${ref}` });
  }
  if (type === 'event') {
    // En el carrito, el id de un evento es el del producto del catálogo.
    const byProduct = one('products', { id: Number(line.catalogProductId || line.productId || ref), type: 'event' });
    if (byProduct) return byProduct;
    const e = byPk('events', ref);
    if (!e) throw new Error(`Evento ${ref} no encontrado`);
    return one('products', { type: 'event', referenceId: Number(ref) })
      || create('products', { name: e.nombre || `Evento ${ref}`, description: e.descripcionBreve || '', price: price.toFixed(2), type: 'event', referenceId: Number(ref), status: 'active', currency: 'ARS', sku: `EVENT-${ref}` });
  }
  const p = byPk('products', line.productId || line.catalogProductId || ref);
  if (!p) throw new Error(`Producto ${ref} no encontrado`);
  return p;
}

function applySideEffects(user, lines, order) {
  for (const line of lines) {
    const type = line.productType || line.type;
    const qty = Math.max(1, Number(line.quantity) || 1);
    if (PHYSICAL.has(type)) {
      const product = byPk('products', line.productId || line.catalogProductId || line.id);
      if (!product) continue;
      if (line.itemVariantId) {
        const v = byPk('item_variantes', line.itemVariantId);
        if (v && v.stock_variante >= qty) update('item_variantes', v, { stock_variante: v.stock_variante - qty });
      } else {
        const it = byPk('items', product.referenceId);
        if (it && it.stockdisponible >= qty) update('items', it, { stockdisponible: it.stockdisponible - qty });
      }
    } else if (type === 'course') {
      const courseId = Number(line.id || line.referenceId);
      if (!one('user_courses', { userId: user.id, courseId })) create('user_courses', { userId: user.id, courseId, acquiredAt: nowIso() });
    } else if (type === 'asesoria' || type === 'consult') {
      const a = byPk('asesoria', line.id || line.referenceId);
      if (a) update('asesoria', a, { usuario_id: user.id, disponible: false });
    } else if (type === 'event') {
      const product = byPk('products', line.catalogProductId || line.productId || line.id);
      if (!product || product.type !== 'event') continue;
      const ev = byPk('events', product.referenceId);
      if (!ev) continue;
      if ((ev.cupos || 0) <= 0) throw new Error(`El evento "${ev.nombre}" no tiene cupos disponibles`);
      update('events', ev, { cupos: (ev.cupos || 0) - 1 });
      const code = all('event_codes', { eventId: ev.id, status: 'available' }).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
      if (code) update('event_codes', code, { status: 'assigned', assignedTo: user.id, assignedAt: nowIso(), orderId: order.id });
      if (!one('user_events', { userId: user.id, eventId: ev.id })) create('user_events', { userId: user.id, eventId: ev.id, acquiredAt: nowIso() });
    }
  }
}

export default [
  ['POST', '/api/cart/stock-check', ({ body }) => validateCartStock(body.items || [])],
  ['GET', '/api/cart', () => { requireUser(); return { message: 'Carrito obtenido exitosamente', cart: [] }; }],
  ['GET', '/api/cart/count', () => { requireUser(); return { count: 0, message: 'Cantidad de items obtenida exitosamente' }; }],

  ['POST', '/api/payments/process-bricks', ({ body }) => {
    const user = requireUser();
    const lines = Array.isArray(body.items) ? body.items : [];
    if (!body.token) return status(400, { error: 'Token de tarjeta requerido' });
    if (!lines.length) return status(400, { error: 'El carrito está vacío' });
    const stock = validateCartStock(lines);
    if (!stock.valid) return status(400, { error: (stock.lines.find((l) => !l.ok) || {}).message || 'Stock insuficiente' });
    const total = Number(Number(body.total || lines.reduce((s, l) => s + Number(l.unit_price || 0) * Number(l.quantity || 1), 0)).toFixed(2));
    const paymentId = `DEMO-${Date.now()}`;
    const requiresShipping = lines.some((l) => PHYSICAL.has(l.productType || l.type));
    const order = create('orders', {
      userId: user.id, orderNumber: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`, subtotal: total.toFixed(2), discount: '0.00', tax: '0.00',
      totalAmount: total.toFixed(2), shippingAmount: '0.00', requiresShipping, currency: 'ARS', status: 'paid', paymentId, paymentStatus: 'approved',
      paymentStatusDetail: 'accredited', paymentMethod: 'mercadopago_bricks', completedAt: nowIso(),
    });
    for (const line of lines) {
      const product = productForLine(line);
      const qty = Math.max(1, Number(line.quantity) || 1);
      const unit = parseFloat(line.unit_price) || 0;
      create('order_items', { orderId: order.id, productId: product.id, itemVariantId: line.itemVariantId ?? null, quantity: qty, unitPrice: unit.toFixed(2), totalPrice: (unit * qty).toFixed(2), fulfillmentStatus: PHYSICAL.has(line.productType) ? 'Tomando Pedido' : null });
    }
    const tx = create('transactions', {
      transaction_id: paymentId, user_id: user.id, order_id: order.orderNumber, amount: total.toFixed(2), currency: 'ARS', status: 'completed', payment_method: 'mercadopago_bricks',
      items: lines.map((l) => ({ productType: l.productType, type: l.type, id: l.id, referenceId: l.referenceId, catalogProductId: l.catalogProductId ?? null, productId: l.productId ?? null, itemVariantId: l.itemVariantId ?? null, quantity: l.quantity, unit_price: Number(l.unit_price), title: String(l.title || '') })),
    });
    try {
      applySideEffects(user, lines, order);
    } catch (e) {
      return status(400, { error: e.message });
    }
    sendDemoMail({
      to: user.email,
      subject: `Confirmación de compra ${order.orderNumber}`,
      text: `Hola ${user.nombre}, recibimos tu pago por ${formatMoney(total)}. Detalle: ${lines.map((l) => `${l.title} x${l.quantity || 1}`).join(', ')}.`,
      link: '#/my-purchases',
      linkLabel: 'Ver mis compras',
    });
    return {
      success: true, payment_id: paymentId, status: 'approved', transaction_id: tx.id, order_id: order.id, order_number: order.orderNumber,
      message: 'Pago procesado exitosamente', emailStatus: { smtpConfigured: true, buyerSent: true, staffSent: true, staffRecipients: 1 },
    };
  }],
  ['POST', '/api/payments/process-approved', ({ body }) => {
    requireUser();
    const pid = body.payment_id || body.paymentId;
    if (pid && one('transactions', { transaction_id: String(pid) })) return { success: true, message: 'Transacción ya registrada', already_processed: true };
    return status(400, { error: 'Pago no encontrado' });
  }],
  ['GET', '/api/payments/transactions', () => {
    const u = requireUser();
    return { message: 'Transacciones obtenidas exitosamente', transactions: all('transactions', (t) => t.user_id === u.id).map((t) => toJSON('transactions', t)) };
  }],
];
