/* Panel de eventos: eventos, días, clases, códigos de acceso y tickets (EventControllers, EventCodeControllers). */
import { table, findById } from '../db.js';
import { findAll, toJSON, create, update, destroy } from '../orm.js';
import { requirePerm, status, sanitize, filesOf, uploadedFile, P, NEXT } from './util.js';

const int = (v) => Number.parseInt(v, 10);
const ev = (row) => toJSON('events', row);
const byOrderIndex = (a, b) => (a.orderIndex || 0) - (b.orderIndex || 0) || String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id;
const classesOf = (eventId) => table('event_classes').filter((c) => c.eventId === eventId).sort(byOrderIndex).map((c) => ({ ...c }));
const time = (v) => (v == null || v === '' ? v : /^\d{2}:\d{2}$/.test(v) ? `${v}:00` : v);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  const used = new Set(table('event_codes').map((c) => c.code));
  for (let i = 0; i < 20; i += 1) {
    let code = '';
    for (let j = 0; j < 6; j += 1) code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    if (!used.has(code)) return code;
  }
  return null;
}
function generar(eventId, quantity) {
  const codes = [];
  for (let i = 0; i < quantity; i += 1) {
    const code = newCode();
    if (code) { create('event_codes', { eventId, code, status: 'available', assignedTo: null, assignedAt: null, usedAt: null, orderId: null }); codes.push(code); }
  }
  return codes;
}

export default [
  ['GET', '/api/events', () => {
    requirePerm(P.VER_EVENTOS);
    const events = findAll('events', { where: { archivo: false }, order: [['created_at', 'DESC']] });
    return { message: 'Eventos obtenidos exitosamente', events: events.map((e) => ({ ...e, classesCount: table('event_classes').filter((c) => c.eventId === e.id).length })) };
  }],
  ['GET', '/api/events/archived', () => {
    requirePerm(P.VER_EVENTOS_ARCHIVADOS);
    const events = findAll('events', { where: { archivo: true }, include: [{ as: 'classes', attributes: ['id'] }], order: [['created_at', 'DESC']] });
    return { message: 'Eventos archivados obtenidos exitosamente', events: events.map((e) => ({ ...e, classesCount: (e.classes || []).length })) };
  }],
  ['GET', '/api/events/stats/overview', () => {
    requirePerm(P.VER_EVENTOS);
    const es = table('events');
    return {
      activeEvents: es.filter((e) => e.activo && !e.archivo).length,
      inactiveEvents: es.filter((e) => !e.activo && !e.archivo).length,
      archivedEvents: es.filter((e) => e.archivo).length,
      total: es.length,
      activos: es.filter((e) => e.activo && !e.archivo).length,
      archivados: es.filter((e) => e.archivo).length,
      presenciales: es.filter((e) => e.formato === 'presencial').length,
      virtuales: es.filter((e) => e.formato === 'virtual').length,
    };
  }],
  ['GET', '/api/events/public/:id', ({ params }) => {
    const id = int(params.id);
    const row = findById('events', id);
    if (!row) return status(404, { error: 'Evento no encontrado' });
    const classes = classesOf(id);
    const data = { ...ev(row), dias: table('dias_eventos').filter((d) => d.eventoId === id).map((d) => ({ ...d })) };
    data.classes = classes;
    data.dias.forEach((dia) => {
      const f = new Date(dia.fecha);
      const fechaStr = Number.isNaN(f.getTime()) ? '' : f.toISOString().split('T')[0];
      const fechaFormateada = Number.isNaN(f.getTime()) ? '' : f.toLocaleDateString('es-AR');
      dia.clases = classes.filter((c) => c.diaclase && (c.diaclase === fechaStr || c.diaclase === fechaFormateada || c.diaclase === String(dia.id) || c.diaclase === dia.fecha))
        .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    });
    return { event: data };
  }],
  ['GET', '/api/events/:id', ({ params }) => {
    if (!/^\d+$/.test(params.id)) return NEXT;
    requirePerm(P.VER_EVENTOS);
    const row = findById('events', int(params.id));
    if (!row) return status(404, { error: 'Evento no encontrado' });
    return { message: 'Evento obtenido exitosamente', event: { ...ev(row), classes: classesOf(row.id) } };
  }],
  ['POST', '/api/events', ({ body }) => {
    requirePerm(P.CREAR_EVENTOS);
    const name = body.nombre || body.tituloevento;
    if (!name || String(name).trim() === '') return status(400, { error: 'El título del evento es requerido', code: 'TITLE_REQUIRED' });
    const row = create('events', {
      nombre: sanitize(String(name).trim()), descripcionBreve: body.descripcionbreve || null, descripcionExtendida: body.descripcioncompleta || null,
      imagen: body.imagenevento || null, videoPromocional: body.videopromocional || null, formato: body.formato || 'presencial',
      diaseventos: body.diaseventos || [], activo: false, archivo: false, cupos: body.cupos || body.cuposdisponibles || 0,
      linkVirtual: body.linkvirtual || null, linkPresencial: body.linkpresencial || null, direccion: null,
    });
    return status(201, { message: 'Evento creado exitosamente', event: ev(row) });
  }],
  ['PUT', '/api/events/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const b = body;
    const keys = ['tituloevento', 'descripcionbreve', 'descripcioncompleta', 'imagenevento', 'videopromocional', 'formato', 'diaseventos', 'cuposdisponibles', 'linkvirtual', 'linkpresencial', 'direccion'];
    if (!keys.some((k) => b[k] !== undefined)) return status(400, { error: 'Se requiere al menos un campo para actualizar', code: 'NO_UPDATES_PROVIDED' });
    const row = findById('events', int(params.id));
    if (!row) return status(404, { error: 'Evento no encontrado' });
    const d = {};
    if (b.tituloevento !== undefined) d.nombre = sanitize(String(b.tituloevento).trim());
    if (b.descripcionbreve !== undefined) d.descripcionBreve = b.descripcionbreve;
    if (b.descripcioncompleta !== undefined) d.descripcionExtendida = b.descripcioncompleta;
    if (b.imagenevento !== undefined) d.imagen = b.imagenevento;
    if (b.videopromocional !== undefined) d.videoPromocional = b.videopromocional;
    if (b.formato !== undefined) d.formato = b.formato;
    if (b.diaseventos !== undefined) d.diaseventos = b.diaseventos;
    if (b.cuposdisponibles !== undefined) d.cupos = int(b.cuposdisponibles) || 0;
    if (b.linkvirtual !== undefined) d.linkVirtual = b.linkvirtual;
    if (b.linkpresencial !== undefined) d.linkPresencial = b.linkpresencial;
    if (b.direccion !== undefined) d.direccion = b.direccion || null;
    update('events', row, d);
    return { message: 'Evento actualizado exitosamente', event: ev(row) };
  }],
  ['PATCH', '/api/events/:id/activate', ({ params, body }) => {
    requirePerm(P.ACTIVAR_EVENTOS);
    if (body.activo === undefined) return status(400, { error: 'El campo "activo" es requerido', code: 'ACTIVE_STATUS_REQUIRED' });
    const row = findById('events', int(params.id));
    if (!row) return status(404, { error: 'Evento no encontrado' });
    update('events', row, { activo: Boolean(body.activo) });
    return { message: `Evento ${body.activo ? 'activado' : 'desactivado'} exitosamente`, event: ev(row) };
  }],
  ['PATCH', '/api/events/:id/archive', ({ params, body }) => {
    requirePerm(P.ARCHIVAR_EVENTOS);
    if (body.archivo === undefined) return status(400, { error: 'El campo "archivo" es requerido', code: 'ARCHIVE_STATUS_REQUIRED' });
    const row = findById('events', int(params.id));
    if (!row) return status(404, { error: 'Evento no encontrado' });
    update('events', row, { archivo: Boolean(body.archivo) });
    return { message: `Evento ${body.archivo ? 'archivado' : 'desarchivado'} exitosamente`, event: ev(row) };
  }],
  ['DELETE', '/api/events/:id', ({ params }) => {
    requirePerm(P.ELIMINAR_EVENTOS);
    const id = int(params.id);
    if (!findById('events', id)) return status(404, { error: 'Evento no encontrado' });
    destroy('events', { id });
    return { message: 'Evento eliminado exitosamente' };
  }],
  ['POST', '/api/events/:id/image', async ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const file = filesOf(body, 'image')[0] || filesOf(body)[0];
    if (!file) return status(400, { error: 'No se proporcionó ninguna imagen', code: 'NO_IMAGE_PROVIDED' });
    const row = findById('events', int(params.id));
    if (!row) return status(404, { error: 'Evento no encontrado' });
    const up = await uploadedFile(file, 'event');
    update('events', row, { imagen: up.publicUrl });
    return { message: 'Imagen del evento actualizada exitosamente', imagePath: up.publicUrl, event: ev(row) };
  }],
  ['GET', '/api/events/:id/tickets', ({ params, query }) => {
    requirePerm(P.VER_EVENTOS);
    const evento = findById('events', int(params.id));
    if (!evento) return status(404, { error: 'Evento no encontrado' });
    const tickets = findAll('evento_tickets', {
      where: (t) => t.eventoId === evento.id && (!query.estado || t.estado === query.estado),
      include: [{ as: 'usuario', attributes: ['id', 'nombre', 'apellido', 'email'] }, { as: 'producto', attributes: ['id', 'name', 'price'] }],
      order: [['created_at', 'DESC']],
    });
    const count = (e) => tickets.filter((t) => t.estado === e).length;
    return { evento: { id: evento.id, nombre: evento.nombre, cupos: evento.cupos }, tickets, estadisticas: { total: tickets.length, disponibles: count('disponible'), vendidos: count('vendido'), usados: count('usado'), cancelados: count('cancelado') } };
  }],
  ['GET', '/api/events/:id/classes', ({ params }) => {
    const id = int(params.id);
    if (!findById('events', id)) return status(404, { error: 'Evento no encontrado' });
    return classesOf(id);
  }],
  ['POST', '/api/events/:id/classes', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const id = int(params.id);
    if (!body.tituloclaseevento || String(body.tituloclaseevento).trim() === '') return status(400, { error: 'El título de la clase es requerido', code: 'CLASS_TITLE_REQUIRED' });
    if (!findById('events', id)) return status(404, { error: 'Evento no encontrado' });
    const mine = table('event_classes').filter((c) => c.eventId === id);
    const max = mine.length ? Math.max(...mine.map((c) => c.orderIndex || 0)) : null;
    const c = create('event_classes', {
      eventId: id, tituloclaseevento: sanitize(String(body.tituloclaseevento).trim()), descripcionbreve: body.descripcionbreve || null,
      descripcioncompleta: body.descripcioncompleta || null, diaclase: body.diaclase || null, orderIndex: max !== null ? max + 1 : 0,
    });
    return status(201, { message: 'Clase de evento creada exitosamente', class: { ...c } });
  }],
  ['PUT', '/api/events/:eventId/classes/:classId', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const c = findById('event_classes', int(params.classId));
    if (!c) return status(404, { error: 'Clase de evento no encontrada' });
    const d = {};
    if (body.tituloclaseevento !== undefined) d.tituloclaseevento = sanitize(String(body.tituloclaseevento).trim());
    if (body.descripcionbreve !== undefined) d.descripcionbreve = body.descripcionbreve;
    if (body.descripcioncompleta !== undefined) d.descripcioncompleta = body.descripcioncompleta;
    if (body.diaclase !== undefined) d.diaclase = body.diaclase;
    update('event_classes', c, d);
    return { message: 'Clase de evento actualizada exitosamente', class: { ...c } };
  }],
  ['DELETE', '/api/events/:eventId/classes/:classId', ({ params }) => {
    requirePerm(P.ELIMINAR_EVENTOS);
    const id = int(params.classId);
    if (!findById('event_classes', id)) return status(404, { error: 'Clase de evento no encontrada' });
    destroy('event_classes', { id });
    return { message: 'Clase de evento eliminada exitosamente' };
  }],
  ['GET', '/api/events/:id/days', ({ params }) => {
    requirePerm(P.VER_EVENTOS);
    return table('dias_eventos').filter((d) => d.eventoId === int(params.id)).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id - b.id).map((d) => ({ ...d }));
  }],
  ['POST', '/api/events/:id/days', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const id = int(params.id);
    if (!body.fecha || !body.titulo) return status(400, { error: 'Los campos "fecha" y "titulo" son requeridos', code: 'MISSING_REQUIRED_FIELDS' });
    if (!findById('events', id)) return status(404, { error: 'Evento no encontrado' });
    const d = create('dias_eventos', { eventoId: id, fecha: String(body.fecha).slice(0, 10), titulo: sanitize(String(body.titulo).trim()), descripcion: body.descripcion || null, horaInicio: time(body.horaInicio) || null, horaFin: time(body.horaFin) || null });
    return status(201, { message: 'Día de evento creado exitosamente', day: { ...d } });
  }],
  ['PUT', '/api/events/:id/days/:dayId', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const d = findById('dias_eventos', int(params.dayId));
    if (!d) return status(404, { error: 'Día de evento no encontrado' });
    const p = {};
    if (body.fecha !== undefined) p.fecha = String(body.fecha).slice(0, 10);
    if (body.titulo !== undefined) p.titulo = sanitize(String(body.titulo).trim());
    if (body.descripcion !== undefined) p.descripcion = body.descripcion;
    if (body.horaInicio !== undefined) p.horaInicio = time(body.horaInicio);
    if (body.horaFin !== undefined) p.horaFin = time(body.horaFin);
    update('dias_eventos', d, p);
    return { message: 'Día de evento actualizado exitosamente', day: { ...d } };
  }],
  ['DELETE', '/api/events/:id/days/:dayId', ({ params }) => {
    requirePerm(P.ELIMINAR_EVENTOS);
    const id = int(params.dayId);
    if (!findById('dias_eventos', id)) return status(404, { error: 'Día de evento no encontrado' });
    destroy('dias_eventos', { id });
    return { message: 'Día de evento eliminado exitosamente' };
  }],

  /* ---------- códigos de acceso ---------- */
  ['POST', '/api/event-codes/generate/:eventId', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const eventId = int(params.eventId);
    const quantity = Number(body.quantity);
    if (!quantity || quantity <= 0) return status(400, { success: false, message: 'La cantidad de códigos es requerida y debe ser mayor a 0' });
    if (quantity > 1000) return status(400, { success: false, message: 'No se pueden generar más de 1000 códigos a la vez' });
    if (!findById('events', eventId)) return status(404, { success: false, message: 'Evento no encontrado' });
    const codes = generar(eventId, quantity);
    return { success: true, message: `${codes.length} códigos generados exitosamente`, data: { eventId, generated: codes.length, codes } };
  }],
  ['POST', '/api/event-codes/:eventId/add-more', ({ params, body }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const eventId = int(params.eventId);
    const quantity = Number(body.quantity);
    if (!quantity || quantity <= 0) return status(400, { success: false, message: 'La cantidad de códigos es requerida y debe ser mayor a 0' });
    if (quantity > 500) return status(400, { success: false, message: 'No se pueden agregar más de 500 códigos a la vez' });
    if (!findById('events', eventId)) return status(404, { success: false, message: 'Evento no encontrado' });
    const codes = generar(eventId, quantity);
    return { success: true, message: `${codes.length} códigos adicionales agregados exitosamente`, data: { eventId, added: codes.length } };
  }],
  ['GET', '/api/event-codes/:eventId/stats', ({ params }) => {
    requirePerm(P.VER_EVENTOS);
    const eventId = int(params.eventId);
    const mine = table('event_codes').filter((c) => c.eventId === eventId);
    const n = (s) => mine.filter((c) => c.status === s).length;
    return { success: true, data: { eventId, stats: { total: mine.length, available: n('available'), assigned: n('assigned'), used: n('used'), cancelled: n('cancelled') } } };
  }],
  ['PUT', '/api/event-codes/:codeId/cancel', ({ params }) => {
    requirePerm(P.EDITAR_EVENTOS);
    const c = findById('event_codes', int(params.codeId));
    if (!c) return status(404, { success: false, message: 'Código no encontrado' });
    update('event_codes', c, { status: 'cancelled' });
    return { success: true, message: 'Código cancelado exitosamente', data: { ...c } };
  }],
  ['GET', '/api/event-codes/:eventId', ({ params, query }) => {
    if (!/^\d+$/.test(params.eventId)) return NEXT;
    requirePerm(P.VER_EVENTOS);
    const eventId = int(params.eventId);
    const codes = findAll('event_codes', {
      where: (c) => c.eventId === eventId && (!query.status || c.status === query.status),
      include: [{ as: 'assignedUser', attributes: ['id', 'nombre', 'apellido', 'email'] }, { as: 'order', attributes: ['id', 'orderNumber'] }],
      order: [['created_at', 'DESC']],
    });
    return { success: true, data: { eventId, codes, total: codes.length } };
  }],
  /* ---------- acceso a eventos con código (EventAccessControllers) ---------- */
  ['POST', '/api/event-access/validate-code', ({ body }) => {
    const { code, eventId } = body;
    if (!code || !eventId) return status(400, { success: false, message: 'Código y EventId son requeridos' });
    if (!/^[A-Z0-9]{6}$/.test(code)) return status(400, { success: false, message: 'Formato de código inválido. Debe tener 6 caracteres alfanuméricos' });
    const row = findById('events', Number.parseInt(eventId, 10));
    if (!row) return status(404, { success: false, message: 'Evento no encontrado' });
    if (!row.activo) return status(400, { success: false, message: 'Este evento no está disponible' });
    if (row.formato !== 'virtual') return status(400, { success: false, message: 'Este código es para un evento presencial. Contacta al organizador para el check-in' });
    const ec = table('event_codes').find((c) => c.code === code.toUpperCase() && c.eventId === Number.parseInt(eventId, 10));
    if (!ec) return status(400, { success: false, message: 'Código no encontrado para este evento' });
    if (ec.status === 'used') return status(400, { success: false, message: 'Este código ya fue utilizado' });
    if (ec.status === 'cancelled') return status(400, { success: false, message: 'Este código ha sido cancelado' });
    if (ec.status !== 'assigned') return status(400, { success: false, message: 'Este código no está asignado' });
    update('event_codes', ec, { status: 'used', usedAt: new Date().toISOString() });
    const e = toJSON('events', row);
    return { success: true, message: 'Código válido. Acceso concedido al evento', data: { code: ec.code, event: { id: e.id, titulo: e.tituloevento, formato: e.formato, link: e.linkvirtual, acceso: 'concedido' } } };
  }],
  ['GET', '/api/event-access/event/:eventId', ({ params }) => {
    const row = findById('events', Number.parseInt(params.eventId, 10));
    if (!row) return status(404, { success: false, message: 'Evento no encontrado' });
    const e = toJSON('events', row);
    return { success: true, data: { id: e.id, titulo: e.tituloevento, descripcionBreve: e.descripcionbreve, formato: e.formato, diaseventos: e.diaseventos, activo: e.activo, requiereCodigo: true } };
  }],
  ['GET', '/api/event-access/requires-code/:eventId', ({ params }) => {
    const id = Number.parseInt(params.eventId, 10);
    return { success: true, data: { eventId: params.eventId, requiresCode: table('event_codes').some((c) => c.eventId === id) } };
  }],
  ['GET', '/api/event-access/stats/:eventId', ({ params }) => {
    const id = Number.parseInt(params.eventId, 10);
    const codes = table('event_codes').filter((c) => c.eventId === id);
    const used = codes.filter((c) => c.status === 'used').length;
    return { success: true, data: { eventId: params.eventId, occupancy: codes.length ? Math.round((used / codes.length) * 100) : 0 } };
  }],
];
