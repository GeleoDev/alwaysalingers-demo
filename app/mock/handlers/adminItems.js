/* Panel de tienda física: items, variantes, imágenes y categorías (ItemControllers). */
import { table, findById } from '../db.js';
import { findAll, toJSON, create, update, destroy } from '../orm.js';
import { requirePerm, status, sanitize, filesOf, uploadedFile, P, NEXT } from './util.js';

const int = (v) => Number.parseInt(v, 10);
const VAR_ATTRS = ['id', 'nombre_variante', 'precio_variante', 'imagen_variante', 'stock_variante', 'oferta_variante'];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

function itemFull(id, { catAttrs = null, imgAttrs = null, attrAttrs = null } = {}) {
  const it = findById('items', id);
  if (!it) return null;
  const cat = it.IDCategoria ? findById('categorias', it.IDCategoria) : null;
  return {
    ...it,
    categoria: cat ? (catAttrs ? pick(cat, catAttrs) : { ...cat }) : null,
    images: table('item_images').filter((i) => i.item_id === id).sort((a, b) => (a.position || 0) - (b.position || 0)).map((i) => (imgAttrs ? pick(i, imgAttrs) : { ...i })),
    attributes: table('item_attributes').filter((a) => a.item_id === id).map((a) => (attrAttrs ? pick(a, attrAttrs) : { ...a })),
    variantes: table('item_variantes').filter((v) => v.item_id === id).sort((a, b) => a.id - b.id).map((v) => pick(v, VAR_ATTRS)),
  };
}
const LIST_SPEC = { catAttrs: ['id', 'NombreCategoria'], imgAttrs: ['id', 'image_url', 'position', 'alt_text'], attrAttrs: ['id', 'attribute_key', 'attribute_value'] };

function setImages(itemId, images) {
  destroy('item_images', { item_id: itemId });
  (Array.isArray(images) ? images : []).forEach((img, i) => create('item_images', { item_id: itemId, image_url: img.image_url || img.url || img, position: img.position !== undefined ? img.position : i, alt_text: img.alt_text || null }));
}
function setVariantes(itemId, variantes) {
  destroy('item_variantes', { item_id: itemId });
  (Array.isArray(variantes) ? variantes : []).filter((v) => String(v.nombre_variante || v.NombreVariante || '').trim()).forEach((v) => {
    const nombre = sanitize(String(v.nombre_variante || v.NombreVariante || '').trim());
    const precio = parseFloat(v.precio_variante ?? v.PrecioVariante);
    if (!nombre || Number.isNaN(precio) || precio < 0) return;
    const oferta = Math.min(100, Math.max(0, parseFloat(v.oferta_variante ?? v.OfertaDeVariable ?? 0) || 0));
    create('item_variantes', { item_id: itemId, nombre_variante: nombre, precio_variante: precio, imagen_variante: v.imagen_variante || v.ImagenVariante || null, stock_variante: Math.max(0, int(v.stock_variante ?? v.StockVariante) || 0), oferta_variante: oferta });
  });
}
const badId = () => status(400, { error: 'ID inválido', message: 'El ID debe ser un número', code: 'INVALID_ID' });

export default [
  ['POST', '/api/items', ({ body }) => {
    requirePerm(P.CREAR_ITEMS);
    const b = body;
    if (!b.NombreItem || !b.IDCategoria) return status(400, { error: 'Campos obligatorios faltantes', message: 'NombreItem y IDCategoria son obligatorios', code: 'MISSING_REQUIRED_FIELDS' });
    if (!findById('categorias', int(b.IDCategoria))) return status(404, { error: 'Categoría no encontrada' });
    const it = create('items', {
      sku: `ITEM-${Date.now()}-${Math.floor(Math.random() * 1000)}`, NombreItem: sanitize(b.NombreItem), IDCategoria: int(b.IDCategoria),
      descripcionbreveitem: b.descripcionbreveitem || null, descripcioncompletaitem: b.descripcioncompletaitem || null, Caracteristicas: b.Caracteristicas || null,
      stockdisponible: b.stockdisponible || 0, Oferta: b.Oferta || null, ImagenesItems: b.ImagenesItems || null, is_active: false, archivado: false,
    });
    if (Array.isArray(b.images) && b.images.length) setImages(it.id, b.images);
    (Array.isArray(b.attributes) ? b.attributes : []).forEach((a) => create('item_attributes', { item_id: it.id, attribute_key: a.attribute_key || a.key, attribute_value: a.attribute_value || a.value }));
    if (Array.isArray(b.variantes) && b.variantes.length) setVariantes(it.id, b.variantes);
    return status(201, { message: 'Item creado exitosamente', item: itemFull(it.id) });
  }],
  ['POST', '/api/items/upload-image', async ({ body }) => {
    requirePerm(P.CREAR_ITEMS, P.EDITAR_ITEMS);
    const file = filesOf(body)[0];
    if (!file) return status(400, { error: 'No se recibió archivo' });
    const up = await uploadedFile(file, 'item');
    return { url: up.publicUrl, file: up };
  }],
  ['GET', '/api/items', () => {
    requirePerm(P.VER_TODOS_ITEMS);
    const items = table('items').slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id).map((i) => itemFull(i.id, LIST_SPEC));
    return { message: 'Items obtenidos exitosamente', items, count: items.length };
  }],
  ['GET', '/api/items/stats', () => {
    requirePerm(P.VER_TODOS_ITEMS);
    const its = table('items');
    return { message: 'Estadísticas obtenidas exitosamente', stats: { total: its.length, activos: its.filter((i) => i.is_active && !i.archivado).length, archivados: its.filter((i) => i.archivado).length, stockTotal: its.filter((i) => !i.archivado).reduce((s, i) => s + (Number(i.stockdisponible) || 0), 0) } };
  }],
  ['GET', '/api/items/archived', () => {
    requirePerm(P.VER_ITEMS_ARCHIVADOS);
    const items = findAll('items', { where: { archivado: true }, include: [{ as: 'categoria', attributes: ['id', 'NombreCategoria'] }], order: [['created_at', 'DESC']] });
    return { message: 'Items archivados obtenidos exitosamente', items, count: items.length };
  }],
  ['GET', '/api/items/:id', ({ params }) => {
    if (!/^\d+$/.test(params.id)) return NEXT;
    requirePerm(P.VER_ITEMS);
    const it = itemFull(int(params.id), { imgAttrs: LIST_SPEC.imgAttrs, attrAttrs: LIST_SPEC.attrAttrs });
    if (!it) return status(404, { error: 'Item no encontrado', code: 'ITEM_NOT_FOUND' });
    return { message: 'Item obtenido exitosamente', item: it };
  }],
  ['PUT', '/api/items/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_ITEMS);
    const id = int(params.id);
    if (Number.isNaN(id)) return badId();
    const it = findById('items', id);
    if (!it) return status(404, { error: 'Item no encontrado', code: 'ITEM_NOT_FOUND' });
    const b = body;
    if (b.IDCategoria !== undefined && !findById('categorias', int(b.IDCategoria))) return status(404, { error: 'Categoría no encontrada' });
    const d = {};
    if (b.NombreItem !== undefined) d.NombreItem = sanitize(b.NombreItem);
    if (b.IDCategoria !== undefined) d.IDCategoria = int(b.IDCategoria);
    ['descripcionbreveitem', 'descripcioncompletaitem', 'Caracteristicas', 'stockdisponible', 'Oferta', 'ImagenesItems'].forEach((k) => { if (b[k] !== undefined) d[k] = b[k]; });
    update('items', it, d);
    if (b.images !== undefined) setImages(id, b.images);
    if (b.attributes !== undefined) {
      destroy('item_attributes', { item_id: id });
      (Array.isArray(b.attributes) ? b.attributes : []).forEach((a) => {
        const key = String(a.attribute_key || a.key || '').trim();
        const value = String(a.attribute_value || a.value || '').trim();
        if (key && value) create('item_attributes', { item_id: id, attribute_key: key, attribute_value: value });
      });
    }
    if (b.variantes !== undefined) setVariantes(id, b.variantes);
    return { message: 'Item actualizado exitosamente', result: itemFull(id) };
  }],
  ['PATCH', '/api/items/:id/activate', ({ params, body }) => {
    requirePerm(P.ACTIVAR_ITEMS);
    const id = int(params.id);
    if (Number.isNaN(id)) return badId();
    const { isActive, productData } = body;
    if (typeof isActive !== 'boolean') return status(400, { error: 'Estado inválido', message: 'isActive debe ser un booleano', code: 'INVALID_STATE' });
    const it = findById('items', id);
    if (!it) return status(404, { error: 'Item no encontrado', code: 'ITEM_NOT_FOUND' });
    if (isActive && productData) {
      if (!productData.name || productData.price === undefined || productData.price === null || Number.isNaN(Number(productData.price))) {
        return status(400, { error: 'Datos de producto incompletos', message: 'name y price son obligatorios para activar un item', code: 'INCOMPLETE_PRODUCT_DATA' });
      }
      if (productData.price < 0) return status(400, { error: 'Precio inválido', message: 'El precio no puede ser negativo', code: 'INVALID_PRICE' });
      const existing = table('products').filter((p) => ['item', 'items', 'physical'].includes(p.type) && p.referenceId === id);
      const st = productData.status || 'active';
      let product;
      if (existing.length) {
        product = existing[0];
        update('products', product, { name: productData.name, description: productData.description || it.descripcionbreveitem, price: parseFloat(productData.price), type: 'item', status: st });
        existing.slice(1).forEach((p) => destroy('products', { id: p.id }));
      } else {
        let sku = `ITEM-${id}`;
        for (let n = 1; table('products').some((p) => p.sku === sku) && n < 1000; n += 1) sku = `ITEM-${id}-${n}`;
        product = create('products', { name: productData.name, description: productData.description || it.descripcionbreveitem, price: parseFloat(productData.price), currency: 'ARS', type: 'item', referenceId: id, sku, status: st, featured: false, sortOrder: 0 });
      }
      update('items', it, { is_active: true });
      return { message: 'Item activado exitosamente como producto', result: { item: { ...it }, product: toJSON('products', product) } };
    }
    update('items', it, { is_active: isActive });
    return { message: `Item ${isActive ? 'activado' : 'desactivado'} exitosamente`, result: { ...it } };
  }],
  ['PATCH', '/api/items/:id/archive', ({ params }) => {
    requirePerm(P.ARCHIVAR_ITEMS);
    const id = int(params.id);
    if (Number.isNaN(id)) return badId();
    const it = findById('items', id);
    if (!it) return status(404, { error: 'Item no encontrado o ya archivado', code: 'ITEM_NOT_FOUND_OR_ARCHIVED' });
    if (it.archivado) return status(400, { error: 'Item no encontrado o ya archivado', code: 'ITEM_NOT_FOUND_OR_ARCHIVED' });
    update('items', it, { archivado: true, is_active: false });
    return { message: 'Item archivado exitosamente', result: { ...it } };
  }],

  /* ---------- categorías de la tienda ---------- */
  ['POST', '/api/categorias', ({ body }) => {
    requirePerm(P.CREAR_CATEGORIA);
    if (!body.NombreCategoria) return status(400, { error: 'Campo obligatorio faltante', message: 'NombreCategoria es obligatorio', code: 'MISSING_REQUIRED_FIELD' });
    const nombre = sanitize(body.NombreCategoria);
    if (table('categorias').some((c) => c.NombreCategoria === nombre)) return status(400, { error: 'Error creando categoría', message: 'El nombre de categoría ya existe', code: 'CATEGORIA_CREATION_ERROR' });
    const c = create('categorias', { NombreCategoria: nombre, descripcion: body.descripcion || null, is_active: true, archivado: false, sort_order: 0 });
    return status(201, { message: 'Categoría creada exitosamente', categoria: { ...c } });
  }],
  ['PUT', '/api/categorias/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_CATEGORIA);
    const id = int(params.id);
    if (Number.isNaN(id)) return badId();
    const c = findById('categorias', id);
    if (!c || c.archivado) return status(404, { error: 'Categoría no encontrada o archivada', code: 'CATEGORIA_NOT_FOUND_OR_ARCHIVED' });
    const d = {};
    if (body.NombreCategoria !== undefined) d.NombreCategoria = sanitize(body.NombreCategoria);
    if (body.descripcion !== undefined) d.descripcion = body.descripcion;
    update('categorias', c, d);
    return { message: 'Categoría actualizada exitosamente', result: { ...c } };
  }],
  ['PATCH', '/api/categorias/:id/archive', ({ params }) => {
    requirePerm(P.ARCHIVAR_CATEGORIA);
    const id = int(params.id);
    if (Number.isNaN(id)) return badId();
    const c = findById('categorias', id);
    if (!c || c.archivado) return status(404, { error: 'Categoría no encontrada o ya archivada', code: 'CATEGORIA_NOT_FOUND_OR_ARCHIVED' });
    if (table('items').some((i) => i.IDCategoria === id && i.is_active && !i.archivado)) return status(400, { error: 'No se puede archivar categoría', message: 'La categoría tiene items activos', code: 'CATEGORIA_HAS_ACTIVE_ITEMS' });
    update('categorias', c, { archivado: true, is_active: false });
    return { message: 'Categoría archivada exitosamente', result: { ...c } };
  }],
  ['GET', '/api/categorias', () => {
    const cats = table('categorias').filter((c) => !c.archivado && c.is_active)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.NombreCategoria).localeCompare(String(b.NombreCategoria)));
    return { message: 'Categorías obtenidas exitosamente', categorias: cats.map((c) => ({ ...c })), count: cats.length };
  }],
  ['GET', '/api/categorias/archived', () => {
    const cats = table('categorias').filter((c) => c.archivado).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return { message: 'Categorías archivadas obtenidas exitosamente', categorias: cats.map((c) => ({ ...c })), count: cats.length };
  }],
];
