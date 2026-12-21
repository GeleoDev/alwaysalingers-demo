/*
 * Productos (ProductControllers): catálogo público de cursos, items y eventos, y panel de productos.
 * Lo público sale de las tablas, así lo que se edita en el panel se ve en el sitio.
 */
import { table, findById } from '../db.js';
import { toJSON, create, update, destroy, nowIso } from '../orm.js';
import { currentUser, requireUser, requirePerm, status, sanitize, P, NEXT } from './util.js';

const int = (v) => Number.parseInt(v, 10);
const byCreatedDesc = (a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id;
const prod = (p) => toJSON('products', p);
const ITEM_TYPES = ['item', 'items', 'physical'];
const VAR_ATTRS = ['id', 'nombre_variante', 'precio_variante', 'imagen_variante', 'stock_variante', 'oferta_variante'];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

function finalCatalogPrice(price, discountPercent) {
  const n = parseFloat(price);
  if (!Number.isFinite(n) || n < 0) return null;
  const d = parseFloat(discountPercent || 0);
  if (!Number.isFinite(d) || d <= 0) return Math.round(n * 100) / 100;
  return Math.round(n * (1 - Math.min(d, 100) / 100) * 100) / 100;
}

/* Descuento vigente de un curso: el del curso y, si no tiene, el de su producto (la misma regla que usa el cobro). */
function courseDiscount(course, product) {
  for (const s of [course, product]) { const v = parseFloat(s && s.discountPercent); if (Number.isFinite(v) && v > 0) return Math.min(v, 100); }
  return 0;
}
const courseProductOf = (courseId) => { const cp = table('course_products').find((x) => x.courseId === courseId); return cp ? { ...cp } : null; };
const eventProductOf = (eventId) => { const ep = table('event_products').find((x) => x.eventId === eventId); return ep ? { ...ep } : null; };
const ownsCourse = (user, courseId) => !!user && table('user_courses').some((uc) => uc.userId === user.id && uc.courseId === courseId);

function itemParts(itemId, { withAttributes = false } = {}) {
  const it = findById('items', itemId);
  if (!it) return null;
  const cat = it.IDCategoria ? findById('categorias', it.IDCategoria) : null;
  const data = {
    ...it,
    categoria: cat ? { id: cat.id, NombreCategoria: cat.NombreCategoria } : null,
    images: table('item_images').filter((i) => i.item_id === itemId).sort((a, b) => (a.position || 0) - (b.position || 0)).map((i) => pick(i, ['id', 'image_url', 'position', 'alt_text'])),
    variantes: table('item_variantes').filter((v) => v.item_id === itemId).sort((a, b) => a.id - b.id).map((v) => pick(v, VAR_ATTRS)),
  };
  if (withAttributes) data.attributes = table('item_attributes').filter((a) => a.item_id === itemId).map((a) => pick(a, ['id', 'attribute_key', 'attribute_value']));
  const variantes = data.variantes.map((v) => {
    const of = Math.min(100, Math.max(0, parseFloat(v.oferta_variante) || 0));
    return { id: v.id, nombre_variante: v.nombre_variante, precio_variante: v.precio_variante != null ? parseFloat(v.precio_variante) : 0, imagen_variante: v.imagen_variante || null, stock_variante: v.stock_variante ?? 0, oferta_variante: of, OfertaDeVariable: of };
  });
  const stockMadre = data.stockdisponible || 0;
  const stockVariantes = variantes.length ? variantes.reduce((s, v) => s + (v.stock_variante || 0), 0) : 0;
  let imagenes = data.images.map((i) => i.image_url);
  if (!imagenes.length && data.ImagenesItems) {
    if (Array.isArray(data.ImagenesItems)) imagenes = data.ImagenesItems;
    else if (typeof data.ImagenesItems === 'string') { try { imagenes = JSON.parse(data.ImagenesItems); } catch { imagenes = [data.ImagenesItems]; } }
  }
  return { data, variantes, stockMadre, stockVariantes, imagenes };
}

function eventDays(eventId, withClasses) {
  const classes = table('event_classes').filter((c) => c.eventId === eventId)
    .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0) || String(a.created_at).localeCompare(String(b.created_at)));
  return table('dias_eventos').filter((d) => d.eventoId === eventId).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id - b.id).map((d) => {
    const base = { fecha: d.fecha, titulo: d.titulo, descripcion: d.descripcion, horaInicio: d.horaInicio, horaFin: d.horaFin };
    if (!withClasses) return base;
    const f = new Date(d.fecha);
    const fechaStr = Number.isNaN(f.getTime()) ? '' : f.toISOString().split('T')[0];
    const fechaFmt = Number.isNaN(f.getTime()) ? '' : f.toLocaleDateString('es-AR');
    const clases = classes.filter((c) => c.diaclase && (c.diaclase === fechaStr || c.diaclase === fechaFmt || c.diaclase === String(d.id) || c.diaclase === d.fecha))
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0)).map((c) => ({ ...c }));
    return { id: d.id, ...base, clases };
  });
}

/* Como activateCourse/activateEvent: actualiza el primero, borra duplicados o crea uno nuevo con su SKU. */
function upsertTypedProduct(type, referenceId, data, sku) {
  const existing = table('products').filter((p) => p.type === type && p.referenceId === referenceId);
  if (!existing.length) return { created: true, product: create('products', { ...data, currency: 'ARS', type, referenceId, sku, featured: false, sortOrder: 0 }) };
  update('products', existing[0], data);
  existing.slice(1).forEach((p) => destroy('products', { id: p.id }));
  return { created: false, product: existing[0] };
}

export default [
  /* ---------- público ---------- */
  ['GET', '/api/products/public/courses', () => {
    const user = currentUser();
    const products = table('products').filter((p) => p.type === 'course' && p.status === 'active').sort(byCreatedDesc);
    return {
      products: products.map((p) => {
        const course = table('courses').find((c) => c.id === p.referenceId && c.estado === true && !c.archivado);
        if (!course) return null;
        const cat = course.categoriaId ? findById('categoria_cursos', course.categoriaId) : null;
        const courseData = { ...course, categoria: cat ? { id: cat.id, nombre: cat.nombre } : null };
        const isAcquired = !!user && table('user_courses').some((uc) => uc.userId === user.id && uc.courseId === p.referenceId);
        return { ...prod(p), course: courseData, price: parseFloat(p.price || 0), discountPercent: courseDiscount(course, p), isAcquired, image: course.imagen || null, imagen: course.imagen || null };
      }).filter(Boolean),
    };
  }],
  ['GET', '/api/products/public/items', () => {
    const products = table('products').filter((p) => ITEM_TYPES.includes(p.type) && p.status === 'active').sort(byCreatedDesc);
    return {
      products: products.map((p) => {
        const it = findById('items', p.referenceId);
        if (!it || it.archivado === true || it.is_active === false) return null;
        const { data, variantes, stockMadre, stockVariantes, imagenes } = itemParts(it.id);
        return {
          productId: p.id, id: p.id, name: p.name || data.NombreItem, description: p.description || data.descripcionbreveitem || '', price: p.price,
          discountPercent: parseFloat(p.discountPercent) || 0, type: p.type || 'item', productType: p.type || 'item', referenceId: p.referenceId, status: p.status,
          item: {
            id: data.id, nombre: data.NombreItem, descripcionBreve: data.descripcionbreveitem, descripcionCompleta: data.descripcioncompletaitem, imagenes,
            stock: stockMadre, stockMadre, stockVariantes, stockdisponible: stockMadre, oferta: data.Oferta || 0,
            categoria: data.categoria ? data.categoria.NombreCategoria : null, sku: data.sku, variantes,
          },
        };
      }).filter(Boolean),
    };
  }],
  ['GET', '/api/products/events/public', () => {
    const products = table('products').filter((p) => p.type === 'event' && p.status === 'active').sort(byCreatedDesc);
    return {
      events: products.map((p) => {
        const row = findById('events', p.referenceId);
        if (!row || row.activo === false || row.archivo === true) return null;
        const e = toJSON('events', row);
        const dias = eventDays(row.id, false);
        return {
          id: p.id, referenceId: p.referenceId, name: p.name, description: p.description, price: p.price, image: e.imagenevento || null,
          dateStart: dias.length ? dias[0].fecha : null, date: dias, tituloevento: e.tituloevento, descripcionbreve: e.descripcionbreve,
          imagenevento: e.imagenevento, diaseventos: dias, formato: e.formato, cuposdisponibles: e.cuposdisponibles || 0, linkvirtual: e.linkvirtual,
          linkpresencial: e.linkpresencial, direccion: e.direccion || null,
        };
      }).filter(Boolean),
    };
  }],
  ['GET', '/api/products/public/item/:itemId', ({ params }) => {
    const itemId = int(params.itemId);
    if (Number.isNaN(itemId)) return status(400, { error: 'ID de item inválido' });
    const p = table('products').find((x) => ITEM_TYPES.includes(x.type) && x.referenceId === itemId);
    if (!p) return status(404, { error: 'Producto de item no encontrado' });
    const parts = itemParts(itemId, { withAttributes: true });
    if (!parts) return status(404, { error: 'Item no encontrado' });
    const { data, variantes, stockMadre, stockVariantes, imagenes } = parts;
    return {
      product: {
        ...prod(p), type: p.type || 'item', productType: p.type || 'item',
        item: { ...data, imagenes, stock: stockMadre, stockMadre, stockVariantes, stockdisponible: stockMadre, oferta: data.Oferta || null, attributes: data.attributes || [], images: data.images || [], variantes },
      },
    };
  }],
  ['GET', '/api/products/public/course/:courseId', ({ params }) => {
    const courseId = int(params.courseId);
    const user = currentUser();
    const p = table('products').find((x) => x.type === 'course' && x.referenceId === courseId && x.status === 'active');
    if (!p) return status(404, { error: 'Producto no encontrado para este curso' });
    const course = findById('courses', courseId);
    return { product: { ...prod(p), discountPercent: courseDiscount(course, p), course: course ? { ...course } : null, courseProduct: courseProductOf(courseId), isAcquired: ownsCourse(user, courseId) } };
  }],
  ['GET', '/api/products/public/course/:courseId/complete', ({ params }) => {
    const courseId = int(params.courseId);
    const p = table('products').find((x) => x.type === 'course' && x.referenceId === courseId && x.status === 'active');
    if (!p) return status(404, { error: 'Producto no encontrado' });
    const c = findById('courses', courseId);
    if (!c) return status(404, { error: 'Curso no encontrado' });
    const modules = table('modules').filter((m) => m.courseId === courseId)
      .map((m) => ({ ...m, clases: table('classes').filter((k) => k.moduleId === m.id).map((k) => pick(k, ['id', 'nombre', 'minutes'])) }));
    const totalClasses = modules.reduce((n, m) => n + m.clases.length, 0);
    const totalMinutes = modules.reduce((n, m) => n + m.clases.reduce((t, k) => t + (k.minutes || 0), 0), 0);
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
    const discountPercent = courseDiscount(c, p);
    return {
      product: {
        ...prod(p), discountPercent, isAcquired: ownsCourse(currentUser(), courseId),
        course: {
          id: c.id, title: c.nombre, name: c.nombre, description: c.descripcionExtendida, shortDescription: c.descripcionBreve, image: c.imagen, status: c.estado, archived: c.archivado,
          discountPercent, createdAt: c.created_at, updatedAt: c.updated_at, totalModules: modules.length, totalClasses, totalMinutes, totalHours, modules,
        },
      },
      stats: { modules: modules.length, classes: totalClasses, minutes: totalMinutes, hours: totalHours },
    };
  }],
  ['GET', '/api/products/public/event/:eventId', ({ params }) => {
    const eventId = int(params.eventId);
    const p = table('products').find((x) => x.type === 'event' && x.referenceId === eventId && x.status === 'active');
    if (!p) return status(404, { error: 'Producto no encontrado' });
    const row = findById('events', eventId);
    if (!row) return status(404, { error: 'Evento no encontrado' });
    const ep = table('event_products').find((x) => x.eventId === eventId);
    return { message: 'Producto de evento obtenido exitosamente', product: { ...prod(p), event: { ...toJSON('events', row), diaseventos: eventDays(eventId, true) }, eventProduct: ep ? { ...ep } : null } };
  }],
  ['GET', '/api/products/type/:type', ({ params, query }) => {
    let list = table('products').filter((p) => p.type === params.type && p.status === 'active').sort(byCreatedDesc);
    if (int(query.limit) > 0) list = list.slice(0, int(query.limit));
    if (params.type !== 'course') return { products: list.map(prod) };
    return {
      products: list.map((p) => {
        const c = findById('courses', p.referenceId);
        const cp = courseProductOf(p.referenceId) || {};
        return { ...prod(p), accessDuration: cp.accessDuration, certificateIncluded: cp.certificateIncluded, supportIncluded: cp.supportIncluded, imagen: (c && c.imagen) || null, titulo: (c && c.nombre) || p.name, descripcionBreve: (c && c.descripcionBreve) || p.description, discountPercent: courseDiscount(c, p) };
      }),
    };
  }],
  ['GET', '/api/products/course/:courseId', ({ params }) => {
    requireUser();
    const id = int(params.courseId);
    const p = table('products').find((x) => x.type === 'course' && x.referenceId === id);
    if (!p) return status(404, { error: 'Producto no encontrado para este curso' });
    const c = findById('courses', id);
    return { product: { ...prod(p), course: c ? { ...c } : null, courseProduct: courseProductOf(id) } };
  }],
  ['GET', '/api/products/events/active', () => {
    requireUser();
    const list = table('products').filter((p) => p.type === 'event' && p.status === 'active').sort(byCreatedDesc);
    return { message: 'Eventos activos obtenidos exitosamente', events: list.map((p) => { const e = findById('events', p.referenceId); return { ...prod(p), ...(e ? toJSON('events', e) : {}), eventProduct: eventProductOf(p.referenceId) }; }) };
  }],
  ['GET', '/api/products/events/:eventId', ({ params }) => {
    requireUser();
    const id = int(params.eventId);
    const p = table('products').find((x) => x.type === 'event' && x.referenceId === id);
    if (!p) return status(404, { error: 'Producto no encontrado para este evento' });
    const e = findById('events', id);
    return { product: { ...prod(p), event: e ? toJSON('events', e) : null, eventProduct: eventProductOf(id) } };
  }],
  ['POST', '/api/products/grant-access', ({ body }) => {
    const u = requireUser();
    const { productId, productType } = body;
    if (!productId || !productType) return status(400, { error: 'productId y productType son requeridos' });
    const p = findById('products', int(productId));
    if (!p) return status(404, { error: 'Producto no encontrado' });
    if (p.status !== 'active') return status(403, { error: 'Este producto no está disponible' });
    let discount = p.discountPercent;
    if (p.type === 'course') discount = courseDiscount(findById('courses', p.referenceId), p);
    if (finalCatalogPrice(p.price, discount) !== 0) return status(403, { error: 'Este producto requiere compra' });
    if (p.type === 'course') {
      if (!table('user_courses').some((x) => x.userId === u.id && x.courseId === p.referenceId)) create('user_courses', { userId: u.id, courseId: p.referenceId, acquiredAt: nowIso() });
    } else if (p.type === 'event') {
      if (!table('user_events').some((x) => x.userId === u.id && x.eventId === p.referenceId)) create('user_events', { userId: u.id, eventId: p.referenceId, acquiredAt: nowIso() });
    } else return status(400, { error: 'Este tipo de producto no se puede adquirir por esta vía' });
    return status(201, { message: 'Acceso concedido' });
  }],

  /* ---------- panel ---------- */
  ['GET', '/api/products/stats', () => {
    requirePerm(P.VER_PRODUCTOS);
    const ps = table('products');
    const n = (f) => ps.filter(f).length;
    return { success: true, stats: { total: ps.length, active: n((p) => p.status === 'active'), inactive: n((p) => p.status === 'inactive'), draft: n((p) => p.status === 'draft'), byType: { courses: n((p) => p.type === 'course'), events: n((p) => p.type === 'event'), items: n((p) => ITEM_TYPES.includes(p.type)), consults: n((p) => p.type === 'consult') } } };
  }],
  ['GET', '/api/products', () => {
    requirePerm(P.VER_PRODUCTOS);
    const products = table('products').slice().sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || byCreatedDesc(a, b));
    const has = (type, id) => products.some((p) => (type === 'item' ? ITEM_TYPES.includes(p.type) : p.type === type) && p.referenceId === id);
    const coursesWithout = table('courses').filter((c) => c.estado === true && !c.archivado && !has('course', c.id))
      .map((c) => ({ id: `course-${c.id}`, type: 'course', referenceId: c.id, name: c.nombre || 'Curso sin nombre', description: c.descripcionBreve || null, status: 'pending', isProduct: false, course: { ...c } }));
    const eventsWithout = table('events').filter((e) => e.activo === true && !e.archivo && !has('event', e.id)).map((row) => {
      const e = toJSON('events', row);
      return { id: `event-${e.id}`, type: 'event', referenceId: e.id, name: e.tituloevento || 'Evento sin nombre', description: e.descripcionbreve || null, status: 'pending', isProduct: false, event: e };
    });
    const itemsWithout = table('items').filter((i) => i.is_active === true && !i.archivado && !has('item', i.id))
      .map((i) => ({ id: `item-${i.id}`, type: 'item', referenceId: i.id, name: i.NombreItem || 'Item sin nombre', description: i.descripcionbreveitem || null, status: 'pending', isProduct: false, item: { ...i } }));
    const valid = products.map((p) => {
      const d = prod(p);
      if (!d.type && d.sku) d.type = d.sku.startsWith('COURSE-') ? 'course' : d.sku.startsWith('EVENT-') ? 'event' : d.sku.startsWith('ITEM-') ? 'item' : d.type;
      return { ...d, isProduct: true, status: d.status || 'draft', type: d.type || 'item', referenceId: d.referenceId };
    }).filter((p) => ['course', 'event', 'item', 'consult'].includes(p.type));
    return { products: [...valid, ...coursesWithout, ...eventsWithout, ...itemsWithout] };
  }],
  ['GET', '/api/products/:id', ({ params }) => {
    if (!/^\d+$/.test(params.id)) return NEXT;
    const p = findById('products', int(params.id));
    if (!p) return status(404, { error: 'Producto no encontrado' });
    return { product: prod(p) };
  }],
  ['POST', '/api/products', ({ body }) => {
    requirePerm(P.CREAR_PRODUCTOS);
    const b = body;
    if (!b.name || !b.price || !b.productType || !b.referenceId) return status(400, { error: 'Datos inválidos' });
    if (!['course', 'event', 'item', 'consult'].includes(b.productType)) return status(400, { error: 'Tipo de producto inválido' });
    if (b.sku && table('products').some((p) => p.sku === b.sku)) return status(400, { error: 'SKU ya existe' });
    const p = create('products', { name: sanitize(b.name), description: b.description || null, price: parseFloat(b.price), currency: b.currency || 'ARS', type: b.productType, referenceId: int(b.referenceId), sku: b.sku || null, status: b.status || 'draft', featured: b.featured || false, sortOrder: b.sortOrder || 0, discountPercent: b.discountPercent !== undefined ? Number(b.discountPercent) : 0 });
    return status(201, { message: 'Producto creado exitosamente', product: prod(p) });
  }],
  ['PUT', '/api/products/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_PRODUCTOS);
    const p = findById('products', int(params.id));
    if (!p) return status(404, { error: 'Producto no encontrado' });
    const b = body;
    let st = b.status;
    if (b.active !== undefined) st = b.active ? 'active' : 'inactive';
    const d = {};
    if (b.name !== undefined) d.name = sanitize(b.name);
    if (b.description !== undefined) d.description = b.description;
    if (b.price !== undefined) d.price = parseFloat(b.price);
    if (b.currency !== undefined) d.currency = b.currency;
    if (b.productType !== undefined) d.type = b.productType;
    if (b.referenceId !== undefined) d.referenceId = int(b.referenceId);
    if (b.sku !== undefined) d.sku = b.sku;
    if (st !== undefined) d.status = st;
    if (b.featured !== undefined) d.featured = b.featured;
    if (b.sortOrder !== undefined) d.sortOrder = b.sortOrder;
    if (b.discountPercent !== undefined) d.discountPercent = Number(b.discountPercent);
    update('products', p, d);
    return { message: 'Producto actualizado exitosamente', product: prod(p) };
  }],
  ['PATCH', '/api/products/:id/toggle-status', ({ params }) => {
    requirePerm(P.ACTIVAR_PRODUCTOS);
    const p = findById('products', int(params.id));
    if (!p) return status(404, { error: 'Producto no encontrado' });
    const newStatus = p.status === 'active' ? 'inactive' : 'active';
    update('products', p, { status: newStatus });
    return { message: 'Estado del producto cambiado exitosamente', newStatus, product: prod(p) };
  }],
  ['DELETE', '/api/products/:id', ({ params }) => {
    requirePerm(P.ELIMINAR_PRODUCTOS);
    const id = int(params.id);
    if (!findById('products', id)) return status(404, { error: 'Producto no encontrado' });
    destroy('products', { id });
    return { message: 'Producto eliminado exitosamente' };
  }],
  ['POST', '/api/products/activate-course', ({ body }) => {
    requirePerm(P.CREAR_PRODUCTOS, P.ACTIVAR_CURSOS, P.ACTIVAR_PRODUCTOS);
    const { courseId, price, description } = body;
    if (!courseId || price === undefined || price === null || Number.isNaN(Number(price))) return status(400, { error: 'courseId y price son requeridos' });
    if (price < 0) return status(400, { error: 'El precio no puede ser negativo' });
    const course = findById('courses', int(courseId));
    if (!course) return status(404, { error: 'Curso no encontrado' });
    if (course.archivado) return status(400, { error: 'No se puede activar un curso archivado' });
    const data = { name: course.nombre, description: description || course.descripcionBreve, price: parseFloat(price), status: body.status || 'active' };
    const { created, product } = upsertTypedProduct('course', course.id, data, `COURSE-${course.id}`);
    if (!created) return { message: 'Curso activado como producto exitosamente (producto actualizado)', productId: product.id };
    const cp = create('course_products', { courseId: course.id, accessDuration: -1, certificateIncluded: true, supportIncluded: true });
    return status(201, { message: 'Curso activado como producto exitosamente', product: prod(product), courseProduct: { ...cp } });
  }],
  ['POST', '/api/products/events/:eventId/activate', ({ params, body }) => {
    requirePerm(P.CREAR_PRODUCTOS, P.ACTIVAR_EVENTOS);
    const eventId = int(params.eventId);
    const b = body;
    if (b.price === undefined || b.price === null || Number.isNaN(Number(b.price))) return status(400, { error: 'El precio es requerido' });
    if (b.price < 0) return status(400, { error: 'El precio no puede ser negativo' });
    const row = findById('events', eventId);
    if (!row) return status(404, { error: 'Evento no encontrado' });
    const data = { name: row.nombre || 'Evento sin nombre', description: b.description || row.descripcionBreve || '', price: parseFloat(b.price), status: b.status || 'active' };
    const epData = { ticketType: b.ticketType || 'general', maxTickets: b.maxTickets || 0, earlyBirdPrice: b.earlyBirdPrice ? parseFloat(b.earlyBirdPrice) : null, regularPrice: parseFloat(b.price), vipPrice: b.vipPrice ? parseFloat(b.vipPrice) : null, includesMaterials: b.includesMaterials || false, includesCertificate: b.includesCertificate || false };
    const { created, product } = upsertTypedProduct('event', eventId, data, `EVENT-${eventId}`);
    const ep = table('event_products').find((x) => x.eventId === eventId);
    if (!created) {
      if (ep) update('event_products', ep, epData); else create('event_products', { eventId, ...epData });
      return { message: 'Evento activado como producto exitosamente (producto actualizado)', productId: product.id };
    }
    const nep = create('event_products', { eventId, ...epData });
    return status(201, { message: 'Evento activado como producto exitosamente', productId: product.id, eventProductId: nep.id });
  }],
];

