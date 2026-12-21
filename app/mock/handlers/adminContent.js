/*
 * Paquetes (BundleController), banners (HeroControllers), profesores, asesorías, newsletters y ajustes de la tienda.
 * Los envíos de newsletter van a la bandeja de mails simulados de la demo.
 */
import { table, findById, sendDemoMail } from '../db.js';
import { toJSON, create, update, destroy } from '../orm.js';
import { currentUser, requireUser, requirePerm, hasPermName, status, sanitize, filesOf, uploadedFile, P, NEXT } from './util.js';

const int = (v) => Number.parseInt(v, 10);
const pick = (o, keys) => (o ? Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]])) : null);
const byCreatedDesc = (a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id;
const iso = (v) => (v ? new Date(v).toISOString() : null);
const r2 = (n) => parseFloat(n.toFixed(2));

/* ---------- paquetes ---------- */
const bundleItems = (bundleId) => table('product_bundle_items').filter((i) => i.bundleId === bundleId).sort((a, b) => a.id - b.id);
/* Sin order en el include: MySQL los devuelve por id de producto. */
function bundleProducts(bundleId, attrs, filter = () => true) {
  return bundleItems(bundleId).slice().sort((a, b) => a.productId - b.productId).map((bi) => {
    const p = findById('products', bi.productId);
    if (!p || !filter(p)) return null;
    const d = toJSON('products', p);
    return { ...(attrs ? pick({ ...d, reference_id: p.referenceId }, attrs) : d), product_bundle_items: { quantity: bi.quantity } };
  }).filter(Boolean);
}
function bundlePrice(bundleId) {
  const b = findById('product_bundles', bundleId);
  const items = bundleItems(bundleId).map((bi) => ({ bi, p: findById('products', bi.productId) })).filter((x) => x.p);
  if (!b || !items.length) return { totalPrice: 0, totalDiscount: 0, finalPrice: 0 };
  const total = items.reduce((s, { bi, p }) => s + (parseFloat(p.price) || 0) * (bi.quantity || 1), 0);
  const disc = (total * (parseFloat(b.discountPercent) || 0)) / 100;
  return { totalPrice: r2(total), totalDiscount: r2(disc), finalPrice: r2(total - disc) };
}
const bundleFull = (b) => ({ ...b, products: bundleProducts(b.id) });
/* BundleController vuelve a chequear por nombre (VerBundles, CrearBundles...) o GestionarBundles. */
function bundlePerm(name, msg) {
  const u = requireUser();
  if (!hasPermName(u, name, 'GestionarBundles')) return status(403, { error: msg, code: 'INSUFFICIENT_PERMISSIONS' });
  return null;
}
function setBundleProducts(bundleId, products) {
  destroy('product_bundle_items', { bundleId });
  (products || []).forEach(({ productId, quantity }) => {
    if (productId && findById('products', int(productId))) create('product_bundle_items', { bundleId, productId: int(productId), quantity: quantity || 1 });
  });
}

/* ---------- banners ---------- */
function parseSlides(input) {
  if (input === undefined || input === null) return undefined;
  let arr = input;
  if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch { return null; } }
  if (!Array.isArray(arr)) return null;
  return arr.filter((i) => i && typeof i === 'object' && typeof i.url === 'string' && i.url.trim()).map((i) => ({ type: i.type === 'video' ? 'video' : 'image', url: i.url.trim() }));
}
function legacyFromSlides(arr) {
  if (!arr || !arr.length) return { img: null, video: null, media_type: 'image' };
  return arr[0].type === 'video' ? { img: null, video: arr[0].url, media_type: 'video' } : { img: arr[0].url, video: null, media_type: 'image' };
}
const heroDenied = (accion) => status(403, { error: 'Acceso denegado', message: `No tienes el permiso Editor Principal para ${accion} heroes`, code: 'INSUFFICIENT_PERMISSIONS' });
const heroBadId = () => status(400, { error: 'ID inválido', message: 'El ID debe ser un número', code: 'INVALID_ID' });

/* ---------- asesorías ---------- */
const PROF_ATTRS = ['id', 'Nombre', 'apellido', 'Especialidad', 'Descripcion', 'Foto'];
function vencerAsesorias() {
  const now = Date.now();
  table('asesoria').forEach((a) => { if (a.disponible && a.end_time && new Date(a.end_time).getTime() < now) update('asesoria', a, { disponible: false }); });
}
function asesoriaFull(a, profAttrs = PROF_ATTRS, withUser = true) {
  const o = { ...a, profesor: pick(findById('profesores', a.profesor_id), profAttrs) };
  if (withUser) o.usuario = pick(a.usuario_id ? findById('users', a.usuario_id) : null, ['id', 'nombre', 'apellido', 'email']);
  return o;
}
function filterAsesorias(q, base) {
  return table('asesoria').filter((a) => {
    if (base && !base(a)) return false;
    if (q.profesor_id && a.profesor_id !== int(q.profesor_id)) return false;
    if (q.fecha_inicio && !(a.start_time && new Date(a.start_time) >= new Date(q.fecha_inicio))) return false;
    if (q.fecha_fin && !(a.end_time && new Date(a.end_time) <= new Date(q.fecha_fin))) return false;
    if (q.search && !String(a.text || '').toLowerCase().includes(String(q.search).toLowerCase())) return false;
    return true;
  });
}
function publicAsesorias(query) {
  vencerAsesorias();
  const list = filterAsesorias(query, (a) => a.disponible === true).sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  return { success: true, asesorias: list.map((a) => { const o = asesoriaFull(a, PROF_ATTRS, false); delete o.usuario_id; return o; }) };
}

/* ---------- newsletters ---------- */
const slugify = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '').substring(0, 120);
const AUTHOR = ['id', 'nombre', 'apellido', 'email'];
const nlFull = (n) => ({ ...n, author: pick(n.authorUserId ? findById('users', n.authorUserId) : null, AUTHOR) });

/* ---------- ajustes de tienda ---------- */
function normalizeWhatsApp(raw) {
  if (raw == null) return '';
  let d = String(raw).replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) return d;
  if (d.startsWith('0')) d = d.replace(/^0+/, '');
  if (d.startsWith('15') && d.length >= 10) d = `9${d.slice(2)}`;
  if (d.length === 10) return `549${d}`;
  if (d.length === 11 && d.startsWith('9')) return `54${d}`;
  return d;
}

export default [
  /* ===== paquetes ===== */
  ['GET', '/api/bundles/public', () => {
    const list = table('product_bundles').filter((b) => b.status === 'active').sort(byCreatedDesc);
    return {
      bundles: list.map((b) => {
        const products = bundleProducts(b.id, ['id', 'name', 'price', 'type', 'status', 'reference_id'], (p) => p.status === 'active')
          .map((p) => ({ ...p, referenceId: p.referenceId || p.reference_id || null, reference_id: p.reference_id || p.referenceId || null, type: p.type || null }));
        return { id: b.id, nombre: b.nombre, descripcion: b.descripcion, price: b.price, discountPercent: b.discountPercent, productsCount: products.length, calculatedPrice: bundlePrice(b.id), products };
      }),
    };
  }],
  ['GET', '/api/bundles/stats', () => {
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver estadísticas');
    if (denied) return denied;
    const bs = table('product_bundles');
    const items = table('product_bundle_items');
    return {
      stats: {
        totalBundles: bs.length, activeBundles: bs.filter((b) => b.status === 'active').length, inactiveBundles: bs.filter((b) => b.status === 'inactive').length,
        totalBundleItems: items.length, bundlesWithProducts: bs.filter((b) => items.some((i) => i.bundleId === b.id && findById('products', i.productId))).length,
        bundlesInOrders: table('order_items').filter((o) => o.itemType === 'bundle' && o.bundleId != null).length,
        averageProductsPerBundle: bs.length ? (items.length / bs.length).toFixed(2) : 0,
      },
    };
  }],
  ['GET', '/api/bundles/products/:productId/bundles', ({ params }) => {
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver bundles');
    if (denied) return denied;
    const p = findById('products', int(params.productId));
    if (!p) return status(404, { error: 'Producto no encontrado' });
    const bundles = table('product_bundle_items').filter((i) => i.productId === p.id).map((i) => ({ bundle: pick(findById('product_bundles', i.bundleId), ['id', 'nombre', 'descripcion', 'price', 'discountPercent', 'status']), quantity: i.quantity }));
    return { product: { id: p.id, name: p.name }, bundles };
  }],
  ['GET', '/api/bundles', ({ query }) => {
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver bundles');
    if (denied) return denied;
    const list = table('product_bundles').filter((b) => !query.status || b.status === query.status).sort(byCreatedDesc);
    return {
      bundles: list.map((b) => {
        const products = bundleProducts(b.id, ['id', 'name', 'price', 'type', 'status']);
        const priceInfo = bundlePrice(b.id);
        return { ...b, products, productsCount: products.length, calculatedPrice: priceInfo, priceDifference: Math.abs(parseFloat(b.price) - priceInfo.finalPrice).toFixed(2) };
      }),
    };
  }],
  ['GET', '/api/bundles/:bundleId', ({ params }) => {
    if (!/^\d+$/.test(params.bundleId)) return NEXT;
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver bundles');
    if (denied) return denied;
    const b = findById('product_bundles', int(params.bundleId));
    if (!b) return status(404, { error: 'Bundle no encontrado' });
    const products = bundleProducts(b.id, ['id', 'name', 'description', 'price', 'type', 'referenceId', 'status', 'currency']);
    return { bundle: { ...b, products, calculatedPrice: bundlePrice(b.id), productsCount: products.length } };
  }],
  ['POST', '/api/bundles', ({ body }) => {
    requirePerm(P.CREAR_BUNDLES);
    const denied = bundlePerm('CrearBundles', 'No tienes permisos para crear bundles');
    if (denied) return denied;
    const { nombre, descripcion, price, discountPercent, status: st, products } = body;
    if (!nombre || String(nombre).trim() === '') return status(400, { error: 'nombre es requerido' });
    if (!price || price <= 0) return status(400, { error: 'price debe ser mayor a 0' });
    const b = create('product_bundles', { nombre: String(nombre).trim(), descripcion: descripcion || null, price: parseFloat(price), discountPercent: discountPercent ? parseFloat(discountPercent) : 0, status: st || 'inactive' });
    if (Array.isArray(products) && products.length) setBundleProducts(b.id, products);
    return status(201, { message: 'Bundle creado exitosamente', bundle: bundleFull(b) });
  }],
  ['PUT', '/api/bundles/:bundleId', ({ params, body }) => {
    requirePerm(P.EDITAR_BUNDLES);
    const denied = bundlePerm('EditarBundles', 'No tienes permisos para editar bundles');
    if (denied) return denied;
    const b = findById('product_bundles', int(params.bundleId));
    if (!b) return status(404, { error: 'Bundle no encontrado' });
    const d = {};
    if (body.nombre !== undefined) d.nombre = String(body.nombre).trim();
    if (body.descripcion !== undefined) d.descripcion = body.descripcion;
    if (body.price !== undefined) d.price = parseFloat(body.price);
    if (body.discountPercent !== undefined) d.discountPercent = parseFloat(body.discountPercent);
    if (body.status !== undefined) d.status = body.status;
    update('product_bundles', b, d);
    if (Array.isArray(body.products)) setBundleProducts(b.id, body.products);
    return { message: 'Bundle actualizado exitosamente', bundle: bundleFull(b) };
  }],
  ['DELETE', '/api/bundles/:bundleId', ({ params }) => {
    requirePerm(P.ELIMINAR_BUNDLES);
    const denied = bundlePerm('EliminarBundles', 'No tienes permisos para eliminar bundles');
    if (denied) return denied;
    const id = int(params.bundleId);
    if (!findById('product_bundles', id)) return status(404, { error: 'Bundle no encontrado' });
    const n = table('order_items').filter((o) => o.bundleId === id && o.itemType === 'bundle').length;
    if (n > 0) return status(400, { error: 'No se puede eliminar el bundle porque está asociado a órdenes', orderItemsCount: n });
    destroy('product_bundle_items', { bundleId: id });
    destroy('product_bundles', { id });
    return { message: 'Bundle eliminado exitosamente' };
  }],
  ['GET', '/api/bundles/:bundleId/products', ({ params }) => {
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver bundles');
    if (denied) return denied;
    const id = int(params.bundleId);
    if (!findById('product_bundles', id)) return status(404, { error: 'Bundle no encontrado' });
    return { products: bundleItems(id).map((i) => ({ id: i.id, bundleId: i.bundleId, productId: i.productId, quantity: i.quantity, product: pick(toJSON('products', findById('products', i.productId) || {}), ['id', 'name', 'description', 'price', 'type', 'referenceId', 'status', 'currency']) })) };
  }],
  ['POST', '/api/bundles/:bundleId/products', ({ params, body }) => {
    requirePerm(P.EDITAR_BUNDLES);
    const denied = bundlePerm('EditarBundles', 'No tienes permisos para editar bundles');
    if (denied) return denied;
    if (!body.productId) return status(400, { error: 'productId es requerido' });
    const id = int(params.bundleId);
    if (!findById('product_bundles', id)) return status(404, { error: 'Bundle no encontrado' });
    const pid = int(body.productId);
    if (!findById('products', pid)) return status(404, { error: 'Producto no encontrado' });
    const ex = table('product_bundle_items').find((i) => i.bundleId === id && i.productId === pid);
    if (ex) {
      update('product_bundle_items', ex, { quantity: body.quantity || ex.quantity + 1 });
      return { message: 'Cantidad del producto actualizada en el bundle', bundleItem: { ...ex } };
    }
    const bi = create('product_bundle_items', { bundleId: id, productId: pid, quantity: body.quantity || 1 });
    return status(201, { message: 'Producto agregado al bundle exitosamente', bundleItem: { ...bi } });
  }],
  ['PUT', '/api/bundles/:bundleId/products/:productId', ({ params, body }) => {
    requirePerm(P.EDITAR_BUNDLES);
    const denied = bundlePerm('EditarBundles', 'No tienes permisos para editar bundles');
    if (denied) return denied;
    if (!body.quantity || body.quantity < 1) return status(400, { error: 'quantity debe ser mayor a 0' });
    const id = int(params.bundleId);
    if (!findById('product_bundles', id)) return status(404, { error: 'Bundle no encontrado' });
    const bi = table('product_bundle_items').find((i) => i.bundleId === id && i.productId === int(params.productId));
    if (!bi) return status(404, { error: 'El producto no está en este bundle' });
    update('product_bundle_items', bi, { quantity: int(body.quantity) });
    return { message: 'Cantidad actualizada exitosamente', bundleItem: { ...bi } };
  }],
  ['DELETE', '/api/bundles/:bundleId/products/:productId', ({ params }) => {
    requirePerm(P.EDITAR_BUNDLES);
    const denied = bundlePerm('EditarBundles', 'No tienes permisos para editar bundles');
    if (denied) return denied;
    const id = int(params.bundleId);
    if (!findById('product_bundles', id)) return status(404, { error: 'Bundle no encontrado' });
    const bi = table('product_bundle_items').find((i) => i.bundleId === id && i.productId === int(params.productId));
    if (!bi) return status(404, { error: 'El producto no está en este bundle' });
    destroy('product_bundle_items', { id: bi.id });
    return { message: 'Producto removido del bundle exitosamente' };
  }],
  ['PATCH', '/api/bundles/:bundleId/status', ({ params, body }) => {
    requirePerm(P.EDITAR_BUNDLES);
    const denied = bundlePerm('EditarBundles', 'No tienes permisos para editar bundles');
    if (denied) return denied;
    const st = body.status;
    if (!st || !['active', 'inactive'].includes(st)) return status(400, { error: 'status debe ser "active" o "inactive"' });
    const b = findById('product_bundles', int(params.bundleId));
    if (!b) return status(404, { error: 'Bundle no encontrado' });
    if (st === 'active') {
      const prods = bundleProducts(b.id);
      if (!prods.length) return status(400, { error: 'No se puede activar un bundle sin productos', productsCount: 0 });
      const inactive = prods.filter((p) => p.status !== 'active');
      if (inactive.length) return status(400, { error: 'No se puede activar un bundle con productos inactivos', inactiveProducts: inactive.map((p) => ({ id: p.id, name: p.name })) });
    }
    update('product_bundles', b, { status: st });
    return { message: `Bundle ${st === 'active' ? 'activado' : 'desactivado'} exitosamente`, bundle: bundleFull(b) };
  }],
  ['POST', '/api/bundles/:bundleId/duplicate', ({ params, body }) => {
    requirePerm(P.CREAR_BUNDLES);
    const denied = bundlePerm('CrearBundles', 'No tienes permisos para crear bundles');
    if (denied) return denied;
    const o = findById('product_bundles', int(params.bundleId));
    if (!o) return status(404, { error: 'Bundle no encontrado' });
    const b = create('product_bundles', { nombre: body.nombre || `${o.nombre} (Copia)`, descripcion: o.descripcion, price: o.price, discountPercent: o.discountPercent, status: 'inactive' });
    bundleItems(o.id).forEach((i) => create('product_bundle_items', { bundleId: b.id, productId: i.productId, quantity: i.quantity || 1 }));
    return status(201, { message: 'Bundle duplicado exitosamente', bundle: bundleFull(b) });
  }],
  ['GET', '/api/bundles/:bundleId/validate', ({ params }) => {
    requirePerm(P.VER_BUNDLES);
    const denied = bundlePerm('VerBundles', 'No tienes permisos para ver bundles');
    if (denied) return denied;
    const b = findById('product_bundles', int(params.bundleId));
    if (!b) return status(404, { error: 'Bundle no encontrado' });
    const prods = bundleProducts(b.id);
    const v = { isValid: true, errors: [], warnings: [], info: { productsCount: prods.length } };
    if (!prods.length) { v.isValid = false; v.errors.push('El bundle no tiene productos'); }
    if (prods.length) {
      const inactive = prods.filter((p) => p.status !== 'active');
      v.info.inactiveProductsCount = inactive.length;
      if (inactive.length) {
        v.warnings.push(`${inactive.length} producto(s) inactivo(s)`);
        v.info.inactiveProducts = inactive.map((p) => ({ id: p.id, name: p.name, status: p.status }));
      }
    }
    const priceInfo = bundlePrice(b.id);
    v.info.calculatedPrice = priceInfo;
    v.info.bundlePrice = parseFloat(b.price);
    if (Math.abs(priceInfo.finalPrice - parseFloat(b.price)) > 0.01) v.warnings.push(`El precio del bundle (${b.price}) difiere del calculado (${priceInfo.finalPrice})`);
    if (b.discountPercent && parseFloat(b.discountPercent) > 100) { v.errors.push('El descuento no puede ser mayor a 100%'); v.isValid = false; }
    return { bundle: { id: b.id, nombre: b.nombre, status: b.status }, validation: v };
  }],

  /* ===== ajustes de tienda ===== */
  ['PUT', '/api/store-settings', ({ body }) => {
    requirePerm(P.EDITAR_PRODUCTOS);
    let row = table('store_settings')[0];
    if (!row) row = create('store_settings', { id: 1, free_shipping_threshold: null, whatsapp_phone: null });
    let threshold = null;
    if (body.freeShippingThreshold != null && String(body.freeShippingThreshold).trim() !== '') {
      const n = Number(body.freeShippingThreshold);
      if (!Number.isFinite(n) || n < 0) return status(400, { error: 'El monto de envío gratis debe ser un número mayor o igual a 0.', code: 'INVALID_THRESHOLD' });
      threshold = n === 0 ? null : Math.round(n * 100) / 100;
    }
    let phone = null;
    if (body.whatsappPhone != null && String(body.whatsappPhone).trim() !== '') {
      phone = normalizeWhatsApp(body.whatsappPhone);
      if (phone.length < 8) return status(400, { error: 'El número de WhatsApp no es válido.', code: 'INVALID_WHATSAPP' });
    }
    update('store_settings', row, { free_shipping_threshold: threshold, whatsapp_phone: phone });
    const t = row.free_shipping_threshold == null ? null : Number(row.free_shipping_threshold);
    return { success: true, settings: { freeShippingThreshold: Number.isFinite(t) && t > 0 ? t : null, whatsappPhone: row.whatsapp_phone || null } };
  }],

  /* ===== banners ===== */
  ['POST', '/api/heroes/upload-image', async ({ body }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const f = filesOf(body)[0];
    if (!f) return status(400, { error: 'No se recibió archivo' });
    const up = await uploadedFile(f, 'hero');
    return { url: up.publicUrl, file: up };
  }],
  ['POST', '/api/heroes/upload-video', async ({ body }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const f = filesOf(body)[0];
    if (!f) return status(400, { error: 'No se recibió archivo' });
    const up = await uploadedFile(f, 'hero-video');
    return { url: up.publicUrl, file: up };
  }],
  ['POST', '/api/heroes', ({ body }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    let slides = parseSlides(body.slides);
    if (slides === null) return status(400, { error: 'Formato inválido', message: 'El campo slides debe ser un array JSON válido', code: 'INVALID_SLIDES' });
    if (!slides || !slides.length) { if (body.video) slides = [{ type: 'video', url: body.video }]; else if (body.img) slides = [{ type: 'image', url: body.img }]; }
    if (!slides || !slides.length) return status(400, { error: 'Medios requeridos', message: 'Agregá al menos una imagen o un video al hero', code: 'HERO_MEDIA_REQUIRED' });
    const leg = legacyFromSlides(slides);
    const h = create('heroes', { img: leg.img, video: leg.video, media_type: body.media_type || leg.media_type || 'image', slides: JSON.stringify(slides), textbuttom: body.textbuttom ? sanitize(body.textbuttom) : null, urlbuttom: body.urlbuttom || null });
    return status(201, { message: 'Hero creado exitosamente', hero: { ...h } });
  }],
  ['GET', '/api/heroes/admin', () => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const heroes = table('heroes').slice().sort(byCreatedDesc).map((h) => ({ ...h }));
    return { message: 'Heroes obtenidos exitosamente', heroes, count: heroes.length };
  }],
  ['GET', '/api/heroes/:id', ({ params }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const id = int(params.id);
    if (Number.isNaN(id)) return heroBadId();
    const h = findById('heroes', id);
    if (!h) return status(404, { error: 'Hero no encontrado', code: 'HERO_NOT_FOUND' });
    return { message: 'Hero obtenido exitosamente', hero: { ...h } };
  }],
  ['PUT', '/api/heroes/:id', ({ params, body }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const id = int(params.id);
    if (Number.isNaN(id)) return heroBadId();
    const h = findById('heroes', id);
    if (!h) return status(404, { error: 'Hero no encontrado', code: 'HERO_NOT_FOUND' });
    const d = {};
    if (body.slides !== undefined) {
      const slides = parseSlides(body.slides);
      if (slides === null) return status(400, { error: 'Formato inválido', message: 'El campo slides debe ser un array JSON válido', code: 'INVALID_SLIDES' });
      if (!slides.length) return status(400, { error: 'Medios requeridos', message: 'Debe haber al menos un slide con URL', code: 'HERO_MEDIA_REQUIRED' });
      d.slides = JSON.stringify(slides);
      Object.assign(d, legacyFromSlides(slides));
    }
    if (body.img !== undefined && body.slides === undefined) d.img = body.img;
    if (body.video !== undefined && body.slides === undefined) d.video = body.video;
    if (body.media_type !== undefined) d.media_type = body.media_type;
    if (body.textbuttom !== undefined) d.textbuttom = body.textbuttom ? sanitize(body.textbuttom) : null;
    if (body.urlbuttom !== undefined) d.urlbuttom = body.urlbuttom || null;
    if (body.slides === undefined) {
      if (d.video && !d.media_type) d.media_type = 'video';
      else if (d.img && !d.media_type && !d.video) d.media_type = 'image';
    }
    update('heroes', h, d);
    return { message: 'Hero actualizado exitosamente', hero: { ...h } };
  }],
  ['DELETE', '/api/heroes/:id', ({ params }) => {
    requirePerm(P.EDITOR_PRINCIPAL);
    const id = int(params.id);
    if (Number.isNaN(id)) return heroBadId();
    if (!findById('heroes', id)) return status(404, { error: 'Hero no encontrado', code: 'HERO_NOT_FOUND' });
    destroy('heroes', { id });
    return { message: 'Hero eliminado exitosamente', heroId: id };
  }],

  /* ===== profesores ===== */
  ['GET', '/api/profesores', ({ query }) => {
    requirePerm(P.VER_PROFESORES);
    const s = query.search ? String(query.search).toLowerCase() : null;
    const e = query.especialidad ? String(query.especialidad).toLowerCase() : null;
    const list = table('profesores').filter((p) => (!s || [p.Nombre, p.apellido, p.Especialidad].some((v) => String(v || '').toLowerCase().includes(s))) && (!e || String(p.Especialidad || '').toLowerCase().includes(e)))
      .sort((a, b) => String(a.apellido).localeCompare(String(b.apellido)) || String(a.Nombre).localeCompare(String(b.Nombre)));
    return { success: true, profesores: list.map((p) => ({ ...p })) };
  }],
  ['POST', '/api/profesores/upload-image', async ({ body }) => {
    requirePerm(P.CREAR_PROFESORES, P.EDITAR_PROFESORES);
    const f = filesOf(body)[0];
    if (!f) return status(400, { error: 'No se recibió ningún archivo', message: 'Debes subir una imagen' });
    const up = await uploadedFile(f, 'profesor');
    return { success: true, message: 'Foto subida exitosamente', imageUrl: up.publicUrl, filename: up.filename };
  }],
  ['GET', '/api/profesores/:id', ({ params }) => {
    requirePerm(P.VER_PROFESORES);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    const p = findById('profesores', id);
    if (!p) return status(404, { error: 'Profesor no encontrado' });
    return { success: true, profesor: { ...p } };
  }],
  ['POST', '/api/profesores', ({ body }) => {
    requirePerm(P.CREAR_PROFESORES);
    if (!body.Nombre || !body.apellido) return status(400, { error: 'Campos obligatorios faltantes', message: 'Nombre y apellido son obligatorios' });
    const p = create('profesores', { Nombre: sanitize(body.Nombre), apellido: sanitize(body.apellido), Especialidad: body.Especialidad ? sanitize(body.Especialidad) : null, Descripcion: body.Descripcion || null, Foto: body.Foto || null });
    return status(201, { success: true, message: 'Profesor creado exitosamente', profesor: { ...p } });
  }],
  ['PUT', '/api/profesores/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_PROFESORES);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    const p = findById('profesores', id);
    if (!p) return status(404, { error: 'Profesor no encontrado' });
    const d = {};
    if (body.Nombre !== undefined) d.Nombre = sanitize(body.Nombre);
    if (body.apellido !== undefined) d.apellido = sanitize(body.apellido);
    if (body.Especialidad !== undefined) d.Especialidad = body.Especialidad ? sanitize(body.Especialidad) : null;
    if (body.Descripcion !== undefined) d.Descripcion = body.Descripcion;
    if (body.Foto !== undefined) d.Foto = body.Foto;
    update('profesores', p, d);
    return { success: true, message: 'Profesor actualizado exitosamente', profesor: { ...p } };
  }],
  ['DELETE', '/api/profesores/:id', ({ params }) => {
    requirePerm(P.ELIMINAR_PROFESORES);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    if (!findById('profesores', id)) return status(404, { error: 'Profesor no encontrado' });
    destroy('profesores', { id });
    return { success: true, message: 'Profesor eliminado exitosamente' };
  }],

  /* ===== asesorías ===== */
  ['GET', '/api/asesorias/public', ({ query }) => publicAsesorias(query)],
  ['GET', '/api/asesorias', ({ query, headers }) => {
    // Como el original: sin cabecera Authorization responde la lista pública.
    if (!headers.get('authorization')) return publicAsesorias(query);
    const u = requireUser();
    const uid = query.usuario_id !== undefined && String(query.usuario_id).trim() !== '' ? int(query.usuario_id) : NaN;
    if (!(uid === u.id)) requirePerm(P.VER_ASESORIAS);
    vencerAsesorias();
    const list = filterAsesorias(query, (a) => {
      if (query.usuario_id && a.usuario_id !== int(query.usuario_id)) return false;
      if (query.disponible !== undefined && a.disponible !== (query.disponible === 'true')) return false;
      return true;
    }).sort((a, b) => String(b.start_time).localeCompare(String(a.start_time)));
    return { success: true, asesorias: list.map((a) => asesoriaFull(a, ['id', 'Nombre', 'apellido', 'Especialidad', 'Foto'])) };
  }],
  ['GET', '/api/asesorias/stats', () => {
    requirePerm(P.VER_ESTADISTICAS_ASESORIAS);
    vencerAsesorias();
    const all = table('asesoria');
    const byProf = new Map();
    all.forEach((a) => byProf.set(a.profesor_id, (byProf.get(a.profesor_id) || 0) + 1));
    return {
      success: true,
      stats: {
        total: all.length, disponibles: all.filter((a) => a.disponible).length, noDisponibles: all.filter((a) => !a.disponible).length,
        asesoriasPorProfesor: [...byProf].map(([pid, count]) => ({ profesor_id: pid, profesor: pick(findById('profesores', pid), ['id', 'Nombre', 'apellido']), count })),
      },
    };
  }],
  ['GET', '/api/asesorias/:id', ({ params }) => {
    requirePerm(P.VER_ASESORIAS);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    const a = findById('asesoria', id);
    if (!a) return status(404, { error: 'Asesoría no encontrada' });
    return { success: true, asesoria: asesoriaFull(a) };
  }],
  ['POST', '/api/asesorias', ({ body }) => {
    requirePerm(P.CREAR_ASESORIAS);
    const b = body;
    if (!b.profesor_id || !b.Precio) return status(400, { error: 'Campos obligatorios faltantes', message: 'profesor_id y Precio son obligatorios' });
    if (!findById('profesores', int(b.profesor_id))) return status(404, { error: 'Profesor no encontrado' });
    if (b.start_time && b.end_time && new Date(b.end_time) <= new Date(b.start_time)) return status(400, { error: 'Fechas inválidas', message: 'end_time debe ser posterior a start_time' });
    const a = create('asesoria', { profesor_id: int(b.profesor_id), usuario_id: null, Zoom: b.Zoom || null, disponible: b.disponible !== undefined ? b.disponible : true, text: b.text || null, start_time: iso(b.start_time), end_time: iso(b.end_time), Precio: parseFloat(b.Precio) });
    return status(201, { success: true, message: 'Asesoría creada exitosamente', asesoria: asesoriaFull(a) });
  }],
  ['PUT', '/api/asesorias/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_ASESORIAS);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    const a = findById('asesoria', id);
    if (!a) return status(404, { error: 'Asesoría no encontrada' });
    const b = body;
    if (b.profesor_id !== undefined && !findById('profesores', int(b.profesor_id))) return status(404, { error: 'Profesor no encontrado' });
    if (b.usuario_id !== undefined && b.usuario_id !== null && !findById('users', int(b.usuario_id))) return status(404, { error: 'Usuario no encontrado' });
    const start = b.start_time ? new Date(b.start_time) : a.start_time && new Date(a.start_time);
    const end = b.end_time ? new Date(b.end_time) : a.end_time && new Date(a.end_time);
    if (start && end && end <= start) return status(400, { error: 'Fechas inválidas', message: 'end_time debe ser posterior a start_time' });
    const d = {};
    if (b.profesor_id !== undefined) d.profesor_id = int(b.profesor_id);
    if (b.usuario_id !== undefined) { d.usuario_id = b.usuario_id === null ? null : int(b.usuario_id); if (b.usuario_id !== null) d.disponible = false; }
    if (b.Zoom !== undefined) d.Zoom = b.Zoom;
    if (b.disponible !== undefined) d.disponible = b.disponible;
    if (b.text !== undefined) d.text = b.text;
    if (b.start_time !== undefined) d.start_time = iso(b.start_time);
    if (b.end_time !== undefined) d.end_time = iso(b.end_time);
    if (b.Precio !== undefined) d.Precio = parseFloat(b.Precio);
    if (end && end < new Date()) d.disponible = false;
    update('asesoria', a, d);
    return { success: true, message: 'Asesoría actualizada exitosamente', asesoria: asesoriaFull(a) };
  }],
  ['DELETE', '/api/asesorias/:id', ({ params }) => {
    requirePerm(P.ELIMINAR_ASESORIAS);
    const id = int(params.id);
    if (Number.isNaN(id)) return status(400, { error: 'ID inválido', message: 'El ID debe ser un número' });
    if (!findById('asesoria', id)) return status(404, { error: 'Asesoría no encontrada' });
    destroy('asesoria', { id });
    return { success: true, message: 'Asesoría eliminada exitosamente' };
  }],

  /* ===== newsletters ===== */
  ['GET', '/api/newsletters', () => {
    const list = table('newsletters').filter((n) => n.status === 'active')
      .map((n) => pick(n, ['id', 'title', 'slug', 'shortDescription', 'coverImage', 'publishedAt', 'created_at']))
      .sort((a, b) => new Date(a.publishedAt || a.created_at || 0) - new Date(b.publishedAt || b.created_at || 0));
    return list;
  }],
  ['POST', '/api/newsletters/subscribe', ({ body }) => {
    if (!body.email) return status(400, { error: 'email requerido' });
    const email = String(body.email).toLowerCase();
    let s = table('newsletter_subscribers').find((x) => x.email === email);
    const created = !s;
    if (!s) s = create('newsletter_subscribers', { email, confirmed: true });
    return { message: created ? 'Suscripción registrada' : 'Email ya estaba suscrito', ...s };
  }],
  ['POST', '/api/newsletters/unsubscribe', ({ body }) => {
    if (!body.email) return status(400, { error: 'email requerido' });
    const email = String(body.email).toLowerCase();
    const had = table('newsletter_subscribers').some((x) => x.email === email);
    destroy('newsletter_subscribers', { email });
    return { message: had ? 'Suscripción eliminada' : 'Email no estaba suscrito' };
  }],
  ['POST', '/api/newsletters/subscribe/me', () => {
    const u = requireUser();
    update('users', findById('users', u.id), { suscritoNewsletter: true });
    if (!table('newsletter_subscribers').some((x) => x.email === u.email)) create('newsletter_subscribers', { email: u.email, confirmed: true });
    return { message: 'Suscripción activada para el usuario' };
  }],
  ['POST', '/api/newsletters/unsubscribe/me', () => {
    const u = requireUser();
    update('users', findById('users', u.id), { suscritoNewsletter: false });
    return { message: 'Suscripción desactivada para el usuario' };
  }],
  ['GET', '/api/newsletters/admin/all', () => {
    requirePerm(P.VER_TODOS_NEWSLETTER_ADMIN);
    return table('newsletters').slice().sort(byCreatedDesc).map(nlFull);
  }],
  ['GET', '/api/newsletters/admin/archived', () => {
    requirePerm(P.VER_NEWSLETTERS_ARCHIVADOS);
    return table('newsletters').filter((n) => n.status === 'archived').sort(byCreatedDesc).map(nlFull);
  }],
  ['GET', '/api/newsletters/stats/summary', () => {
    requirePerm(P.ESTADISTICAS_NEWSLETTER);
    const ns = table('newsletters');
    return { total: ns.length, active: ns.filter((n) => n.status === 'active').length, archived: ns.filter((n) => n.status === 'archived').length, draft: ns.filter((n) => n.status === 'draft').length, subscribers: table('newsletter_subscribers').length, views: table('newsletter_views').length };
  }],
  ['POST', '/api/newsletters/upload-image', async ({ body }) => {
    requirePerm(P.CREAR_NEWSLETTER, P.EDITAR_NEWSLETTER);
    const f = filesOf(body)[0];
    if (!f) return status(400, { error: 'No se recibió imagen' });
    const up = await uploadedFile(f, 'newsletter');
    return { url: up.publicUrl || up.filename };
  }],
  ['GET', '/api/newsletters/:id/admin', ({ params }) => {
    requirePerm(P.VER_NEWSLETTER_ADMIN);
    const n = findById('newsletters', int(params.id));
    if (!n) return status(404, { error: 'No encontrado' });
    return nlFull(n);
  }],
  ['GET', '/api/newsletters/:slug', ({ params }) => {
    const n = table('newsletters').find((x) => x.slug === params.slug && x.status === 'active');
    if (!n) return status(404, { error: 'No encontrado' });
    const u = currentUser();
    create('newsletter_views', { newsletterId: n.id, userId: u ? u.id : null, email: null, ip: null, userAgent: navigator.userAgent || null, isSubscriber: false });
    return { ...n };
  }],
  ['POST', '/api/newsletters', ({ body }) => {
    const u = requirePerm(P.CREAR_NEWSLETTER);
    if (!body.title) return status(400, { error: 'title es requerido' });
    const n = create('newsletters', { title: sanitize(body.title), slug: `${slugify(body.title)}-${Date.now()}`, contentHtml: body.contentHtml || null, contentText: body.contentText || null, shortDescription: body.shortDescription || null, status: 'draft', authorUserId: u.id });
    return status(201, { message: 'Newsletter creado', newsletter: { ...n } });
  }],
  ['PUT', '/api/newsletters/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_NEWSLETTER);
    const n = findById('newsletters', int(params.id));
    if (!n) return status(404, { error: 'Newsletter no encontrado' });
    const d = {};
    if (body.title !== undefined) d.title = sanitize(body.title);
    if (body.contentHtml !== undefined) d.contentHtml = body.contentHtml;
    if (body.contentText !== undefined) d.contentText = body.contentText;
    if (body.shortDescription !== undefined) d.shortDescription = body.shortDescription;
    update('newsletters', n, d);
    return { message: 'Newsletter actualizado', ...n };
  }],
  ['POST', '/api/newsletters/:id/archive', ({ params }) => {
    requirePerm(P.ARCHIVAR_NEWSLETTER);
    const n = findById('newsletters', int(params.id));
    if (!n) return status(404, { error: 'Newsletter no encontrado' });
    update('newsletters', n, { status: 'archived' });
    return { message: 'Newsletter archivado', ...n };
  }],
  ['POST', '/api/newsletters/:id/activate', ({ params }) => {
    requirePerm(P.PUBLICAR_NEWSLETTER);
    const n = findById('newsletters', int(params.id));
    if (!n) return status(404, { error: 'Newsletter no encontrado' });
    update('newsletters', n, { status: 'active', publishedAt: new Date().toISOString() });
    const emails = [...new Set([...table('users').filter((x) => x.suscritoNewsletter).map((x) => x.email), ...table('newsletter_subscribers').filter((s) => s.confirmed).map((s) => s.email)])];
    // Simulado: cada envío queda en la bandeja de mails de la demo.
    emails.forEach((to) => sendDemoMail({ to, subject: n.title, text: n.contentText || String(n.contentHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), link: `#/newsletters/${n.slug}`, linkLabel: 'Ver newsletter' }));
    return { message: 'Newsletter publicado y emails procesados', sent: emails.length, totalRecipients: emails.length };
  }],
  ['POST', '/api/newsletters/:id/cover', async ({ params, body }) => {
    requirePerm(P.CREAR_NEWSLETTER, P.EDITAR_NEWSLETTER);
    const f = filesOf(body)[0];
    if (!f) return status(400, { error: 'No se recibió imagen' });
    const n = findById('newsletters', int(params.id));
    if (!n) return status(404, { error: 'Newsletter no encontrado' });
    const up = await uploadedFile(f, 'newsletter');
    update('newsletters', n, { coverImage: up.publicUrl });
    return { message: 'Portada actualizada', ...n };
  }],
];
