/* Área de alumna: cursos con progreso, clases, exámenes, eventos y compras propias. */
import { byPk, one, all, findAll, toJSON, create, update, nowIso, related } from '../orm.js';
import { requireUser, status, NEXT, isNum } from './util.js';

/* ---------------- progreso ---------------- */
const courseClassIds = (courseId) => all('modules', { courseId: Number(courseId) }).flatMap((m) => all('classes', { moduleId: m.id }).map((c) => c.id));

function completedIds(userId, classIds) {
  return all('user_class_progress', (r) => r.usuarioId === userId && r.completed && classIds.includes(r.claseId)).map((r) => r.claseId);
}

function certificate(userId, courseId, totalClasses, progressPercent) {
  const exams = all('examenes', { cursoId: Number(courseId) });
  if (exams.length) {
    const passed = exams.every((e) => {
      const r = one('examen_resultados', { usuarioId: userId, examenId: e.id });
      return r && r.aprobado === true;
    });
    return { hasExams: true, certificateEligible: passed };
  }
  if (totalClasses === 0) return { hasExams: false, certificateEligible: false };
  return { hasExams: false, certificateEligible: progressPercent >= 100 };
}

const pct = (done, total) => (total > 0 ? Math.round((done / total) * 100 * 100) / 100 : 0);
const owns = (userId, courseId) => one('user_courses', { userId, courseId: Number(courseId) });

function coursesWithProgress(user) {
  const out = [];
  for (const uc of all('user_courses', { userId: user.id })) {
    const course = byPk('courses', uc.courseId);
    if (!course) continue;
    const data = toJSON('courses', course, {
      include: [{ as: 'modulos', attributes: ['id', 'nombre', 'descripcionBreve', 'created_at'], include: [{ as: 'clases', attributes: ['id', 'nombre', 'minutes'] }] }],
    });
    data.titulo = data.nombre;
    const total = data.modulos.reduce((s, m) => s + m.clases.length, 0);
    const ids = data.modulos.flatMap((m) => m.clases.map((c) => c.id));
    const done = completedIds(user.id, ids);
    const percent = pct(done.length, total);
    const progress = one('user_course_progress', { usuarioId: user.id, cursoId: course.id });
    const base = progress ? toJSON('user_course_progress', progress) : { progressPercent: 0, completedClasses: [], completed: false, lastAccessed: null };
    const cert = certificate(user.id, course.id, total, percent);
    out.push({
      ...data,
      progress: { ...base, progressPercent: percent, completedClasses: done, totalClasses: total, completedClassesCount: done.length, completed: percent >= 100, ...cert },
      acquiredAt: uc.acquiredAt,
    });
  }
  return out;
}

function courseProgress(user, courseId) {
  const id = Number(courseId);
  if (!owns(user.id, id)) return status(404, { error: 'No tienes acceso a este curso' });
  const ids = courseClassIds(id);
  const done = completedIds(user.id, ids);
  const percent = pct(done.length, ids.length);
  const cert = certificate(user.id, id, ids.length, percent);
  const progress = one('user_course_progress', { usuarioId: user.id, cursoId: id });
  if (!progress) {
    return { courseId: id, progressPercent: percent, completed: percent >= 100, lastAccessed: null, completedClasses: done, totalClasses: ids.length, completedClassesCount: done.length, ...cert };
  }
  const data = { ...toJSON('user_course_progress', progress), completedClasses: done, progressPercent: percent, completed: percent >= 100, totalClasses: ids.length, completedClassesCount: done.length, ...cert };
  update('user_course_progress', progress, { progressPercent: percent.toFixed(2), completedClasses: done, completed: percent >= 100, lastAccessed: nowIso() });
  return data;
}

/* ---------------- detalle de curso (con materiales) ---------------- */
export function courseById(courseId) {
  const course = byPk('courses', courseId);
  if (!course) return status(404, { error: 'Curso no encontrado' });
  const d = toJSON('courses', course, {
    include: [{ as: 'modulos', include: [{ as: 'clases', include: [{ as: 'materials', attributes: ['id', 'fileName', 'filePath', 'fileType', 'fileSize'] }] }] }],
  });
  d.titulo = d.nombre;
  d.estado = d.estado ? 'activo' : 'inactivo';
  d.descripcion = d.descripcionExtendida || '';
  d.descripcionBreve = d.descripcionBreve || '';
  d.descripcionExtendida = d.descripcionExtendida || '';
  d.categoria = null;
  d.categoriaId = d.categoriaId || null;
  d.modules = d.modulos.map((m) => ({
    ...m,
    titulo: m.nombre,
    nombre: m.nombre,
    descripcion: m.descripcionBreve,
    totalClasses: m.clases.length,
    totalMinutes: m.clases.reduce((s, c) => s + (c.minutes || 0), 0),
    clases: m.clases.map((c) => ({
      ...c, titulo: c.nombre, nombre: c.nombre, descripcion: c.descripcionBreve || c.descripcionCompleta, descripcionExtendida: c.descripcionCompleta,
      duracionMinutos: c.minutes || 0, duracion: c.minutes || 0, orden: c.orden || 0, orderIndex: c.orden || 0, videoUrl: c.linkVideo, minutes: c.minutes || 0,
    })),
  }));
  d.moduleCount = d.modulos.length;
  d.classCount = d.modulos.reduce((s, m) => s + m.clases.length, 0);
  d.totalMinutes = d.modulos.reduce((t, m) => t + m.clases.reduce((s, c) => s + (c.minutes || 0), 0), 0);
  return { course: d };
}

/* ---------------- exámenes ---------------- */
function examResult(examId, userId) {
  const exam = byPk('examenes', examId);
  const preguntas = all('preguntas', { examenId: exam.id });
  if (!preguntas.length) return { puntaje: 0, aprobado: false, totalPreguntas: 0, correctas: 0 };
  const correctas = all('examen_respuestas_usuario', { examenId: exam.id, usuarioId: userId }).filter((r) => r.esCorrecta).length;
  const puntaje = (correctas / preguntas.length) * 100;
  return { puntaje: parseFloat(puntaje.toFixed(2)), aprobado: puntaje >= parseFloat(exam.notaMinima), totalPreguntas: preguntas.length, correctas };
}

function correction(examId, userId) {
  const preguntas = findAll('preguntas', { where: { examenId: Number(examId) }, include: ['respuestas'], order: [['orden', 'ASC']] });
  const mine = new Map(all('examen_respuestas_usuario', { usuarioId: userId, examenId: Number(examId) }).map((r) => [r.preguntaId, r]));
  return preguntas.map((p) => {
    const ru = mine.get(p.id);
    const resp = ru ? byPk('respuestas', ru.respuestaId) : null;
    return {
      preguntaId: p.id, pregunta: p.pregunta, tipo: p.tipo, orden: p.orden,
      respuestaUsuario: ru ? { respuestaId: ru.respuestaId, texto: resp ? resp.texto : undefined, esCorrecta: ru.esCorrecta } : null,
      respuestasCorrectas: p.respuestas.filter((r) => r.esCorrecta).map((r) => ({ id: r.id, texto: r.texto })),
      todasLasRespuestas: p.respuestas.map((r) => ({ id: r.id, texto: r.texto, esCorrecta: r.esCorrecta, fueSeleccionada: ru ? ru.respuestaId === r.id : false })),
    };
  });
}

export const summaryOf = (corr) => ({
  totalPreguntas: corr.length,
  correctas: corr.filter((c) => c.respuestaUsuario && c.respuestaUsuario.esCorrecta).length,
  incorrectas: corr.filter((c) => c.respuestaUsuario && !c.respuestaUsuario.esCorrecta).length,
  sinResponder: corr.filter((c) => !c.respuestaUsuario).length,
});

/* ---------------- compras ---------------- */
const STATUS_LABEL = { pending: 'Pendiente', processing: 'Procesando', paid: 'Pagado', completed: 'Completado', canceled: 'Cancelado', refunded: 'Reembolsado', failed: 'Fallido' };
const STATUS_COLOR = { pending: '#f59e0b', processing: '#3b82f6', paid: '#10b981', completed: '#059669', canceled: '#ef4444', refunded: '#6b7280', failed: '#dc2626' };
export const statusLabel = (s) => STATUS_LABEL[s] || s;
export const statusColor = (s) => STATUS_COLOR[s] || '#6b7280';
const isPhysical = (t) => t === 'item' || t === 'items' || t === 'physical';

export function productDetails(product) {
  const type = product.type || 'unknown';
  if (type === 'course' && product.referenceId) {
    const c = byPk('courses', product.referenceId);
    if (c) return { id: c.id, name: c.nombre, image: c.imagen, description: c.descripcionBreve || c.descripcionExtendida, fullDescription: c.descripcionExtendida, categoryId: c.categoriaId, active: c.estado, type: 'course' };
  } else if (type === 'event' && product.referenceId) {
    const e = byPk('events', product.referenceId);
    if (e) return { id: e.id, name: e.nombre, image: e.imagen, description: e.descripcionBreve || e.descripcionExtendida, fullDescription: e.descripcionExtendida, format: e.formato, address: e.direccion, virtualLink: e.linkVirtual, presencialLink: e.linkPresencial, capacity: e.cupos, type: 'event' };
  } else if (isPhysical(type) && product.referenceId) {
    const it = byPk('items', product.referenceId);
    if (it) {
      const imgs = all('item_images', { item_id: it.id }).sort((a, b) => (a.position || 0) - (b.position || 0)).map((i) => i.image_url);
      const images = imgs.length ? imgs : Array.isArray(it.ImagenesItems) ? it.ImagenesItems.map((i) => (typeof i === 'object' ? i.image_url || i.url : i)) : [];
      return { id: it.id, name: it.NombreItem, image: images[0] || null, description: it.descripcionbreveitem, type: 'item' };
    }
  }
  return null;
}

export function enrichOrderItem(item) {
  const product = item.product;
  if (!product) return { ...item, productType: 'unknown', productName: item.productName || 'Producto no encontrado', productDetails: null, productImage: null };
  const type = product.type || 'unknown';
  let details = productDetails(product);
  const name = (details && details.name) || product.name || item.productName || 'Producto sin nombre';
  const image = (details && details.image) || product.image || null;
  if (!details) details = { id: product.referenceId || product.id, name, image, description: product.description, type };
  return {
    ...item, productType: type, productName: name, productDetails: details, productImage: image,
    fulfillmentStatus: item.fulfillmentStatus || (isPhysical(type) ? 'Tomando Pedido' : null), trackingNumber: item.trackingNumber || null,
  };
}

function userOrders(user) {
  const orders = findAll('orders', {
    where: { userId: user.id },
    include: [{ as: 'items', include: [{ as: 'product', attributes: ['id', 'name', 'description', 'type', 'referenceId', 'sku'] }] }],
    order: [['created_at', 'DESC']],
  });
  const tx = {};
  all('transactions', (t) => t.user_id === user.id).forEach((t) => {
    tx[t.order_id] = { id: t.id, transaction_id: t.transaction_id, order_id: t.order_id, status: t.status, payment_method: t.payment_method, amount: t.amount, currency: t.currency, created_at: t.created_at };
  });
  return orders.map((o) => {
    const items = o.items.map(enrichOrderItem);
    return { ...o, items, itemCount: items.length, shipment: null, shipments: [], transaction: tx[o.orderNumber] || null, statusLabel: statusLabel(o.status), statusColor: statusColor(o.status) };
  });
}

/* ---------------- eventos ---------------- */
function userEvents(user) {
  const ues = all('user_events', { userId: user.id }).sort((a, b) => String(b.acquiredAt).localeCompare(String(a.acquiredAt)));
  if (!ues.length) return { message: 'No hay eventos', eventos: [] };
  const eventos = ues.map((ue) => {
    const e = byPk('events', ue.eventId);
    if (!e) return null;
    const codes = all('event_codes', (c) => c.assignedTo === user.id && c.eventId === e.id && ['assigned', 'used'].includes(c.status))
      .sort((a, b) => String(b.assignedAt).localeCompare(String(a.assignedAt)));
    return {
      id: e.id, eventId: ue.eventId, titulo: e.nombre, descripcionBreve: e.descripcionBreve, descripcionCompleta: e.descripcionExtendida, imagen: e.imagen,
      formato: e.formato, activo: e.activo, direccion: e.direccion, diaseventos: e.diaseventos || [], acquiredAt: ue.acquiredAt,
      linkVirtual: e.linkVirtual || null, linkPresencial: e.linkPresencial || null,
      codigos: codes.map((c) => ({ id: c.id, code: c.code, status: c.status, assignedAt: c.assignedAt, usedAt: c.usedAt })),
    };
  }).filter(Boolean);
  return { message: 'Eventos obtenidos exitosamente', eventos };
}

function userEventDetail(user, eventId) {
  const id = Number(eventId);
  const ue = one('user_events', { userId: user.id, eventId: id });
  if (!ue) return status(403, { error: 'No tienes acceso a este evento', code: 'NO_ACCESS' });
  const e = byPk('events', id);
  if (!e) return status(404, { error: 'Evento no encontrado' });
  const dias = findAll('dias_eventos', { where: { eventoId: id }, order: [['fecha', 'ASC'], ['horaInicio', 'ASC']] });
  const clases = findAll('event_classes', { where: { eventId: id }, order: [['orderIndex', 'ASC'], ['created_at', 'ASC']] });
  const code = all('event_codes', (c) => c.assignedTo === user.id && c.eventId === id && ['assigned', 'used'].includes(c.status))
    .sort((a, b) => String(b.assignedAt).localeCompare(String(a.assignedAt)))[0];
  return {
    message: 'Detalles del evento obtenidos exitosamente',
    event: {
      id: e.id, titulo: e.nombre, descripcionBreve: e.descripcionBreve, descripcionCompleta: e.descripcionExtendida, imagen: e.imagen, formato: e.formato,
      activo: e.activo, direccion: e.direccion, linkVirtual: e.linkVirtual || null, linkPresencial: e.linkPresencial || null,
      videoPromocional: e.videoPromocional || null, acquiredAt: ue.acquiredAt, dias, clases,
      codigo: code ? { id: code.id, code: code.code, status: code.status, assignedAt: code.assignedAt, usedAt: code.usedAt } : null,
      diaseventos: e.diaseventos || [],
    },
  };
}

export default [
  // --- progreso de cursos (montado en /api/user/courses) ---
  ['GET', '/api/user/courses/progress', () => ({ courses: coursesWithProgress(requireUser()) })],
  ['GET', '/api/user/courses/stats', () => {
    const u = requireUser();
    const list = coursesWithProgress(u);
    return { totalCourses: list.length, completedCourses: list.filter((c) => c.progress.completed).length, inProgressCourses: list.filter((c) => !c.progress.completed && c.progress.progressPercent > 0).length };
  }],
  ['GET', '/api/user/courses/progress/:courseId', ({ params }) => courseProgress(requireUser(), params.courseId)],
  ['PUT', '/api/user/courses/progress/:courseId', ({ params, body }) => {
    const u = requireUser();
    const id = Number(params.courseId);
    if (!owns(u.id, id)) return status(404, { error: 'No tienes acceso a este curso' });
    const total = courseClassIds(id).length;
    let progress = one('user_course_progress', { usuarioId: u.id, cursoId: id });
    let done = body.completedClasses;
    if (done === undefined) done = (progress && progress.completedClasses) || [];
    if (!Array.isArray(done)) done = [];
    let percent = body.progressPercent;
    if (percent === undefined || percent === null) percent = pct(done.length, total);
    else if (percent < 0 || percent > 100) return status(400, { error: 'Progreso debe estar entre 0 y 100' });
    if (!progress) {
      progress = create('user_course_progress', { usuarioId: u.id, cursoId: id, progreso: Math.round(percent), progressPercent: Number(percent).toFixed(2), completedClasses: done, lastAccessed: nowIso(), completed: percent >= 100, completionDate: percent >= 100 ? nowIso() : null });
    } else {
      const patch = { progressPercent: Number(percent).toFixed(2), completedClasses: done, lastAccessed: nowIso(), completed: percent >= 100 };
      if (percent >= 100 && !progress.completed) patch.completionDate = nowIso();
      else if (percent < 100) patch.completionDate = null;
      update('user_course_progress', progress, patch);
    }
    return {
      success: true, message: 'Progreso actualizado exitosamente', courseId: id, progressPercent: parseFloat(progress.progressPercent),
      completedClasses: progress.completedClasses || [], completed: progress.completed, totalClasses: total,
      completedClassesCount: (progress.completedClasses || []).length, status: progress.completed ? 'completed' : 'in_progress',
    };
  }],
  ['POST', '/api/user/courses/progress/:courseId', ({ params, body }) => {
    const u = requireUser();
    const id = Number(params.courseId);
    if (!owns(u.id, id)) return status(404, { error: 'No tienes acceso a este curso' });
    const percent = Number(body.progressPercent) || 0;
    const p = one('user_course_progress', { usuarioId: u.id, cursoId: id });
    if (p) update('user_course_progress', p, { progressPercent: percent.toFixed(2) });
    else create('user_course_progress', { usuarioId: u.id, cursoId: id, progreso: Math.round(percent), progressPercent: percent.toFixed(2), completedClasses: [], completed: percent >= 100 });
    return { message: 'Progreso inicializado exitosamente', courseId: id, progressPercent: percent, completed: percent >= 100 };
  }],
  ['GET', '/api/user/courses/:courseId/completed-classes', ({ params }) => {
    const u = requireUser();
    const id = Number(params.courseId);
    if (!owns(u.id, id)) return status(404, { error: 'No tienes acceso a este curso' });
    const done = completedIds(u.id, courseClassIds(id));
    return { courseId: id, completedClasses: done, completedClassesCount: done.length };
  }],
  ['GET', '/api/user/courses', () => {
    const u = requireUser();
    const mine = all('user_courses', { userId: u.id }).sort((a, b) => String(b.acquiredAt).localeCompare(String(a.acquiredAt)));
    return {
      message: 'Cursos obtenidos exitosamente',
      courses: mine.map((uc) => { const c = byPk('courses', uc.courseId) || {}; return { id: c.id, nombre: c.nombre, titulo: c.nombre, descripcionBreve: c.descripcionBreve, descripcionExtendida: c.descripcionExtendida, descripcion: c.descripcionExtendida, imagen: c.imagen, estado: c.estado, acquiredAt: uc.acquiredAt }; }),
    };
  }],
  ['GET', '/api/user/check-course/:courseId', ({ params }) => {
    const u = requireUser();
    return { hasCourse: Boolean(owns(u.id, params.courseId)), courseId: params.courseId, userId: u.id };
  }],
  ['POST', '/api/user/classes/:classId/complete', ({ params }) => {
    const u = requireUser();
    const classId = Number(params.classId);
    const clase = byPk('classes', classId);
    const modulo = clase && byPk('modules', clase.moduleId);
    const curso = modulo && byPk('courses', modulo.courseId);
    if (!curso) return status(404, { error: 'Clase o curso no encontrado' });
    if (!owns(u.id, curso.id)) return status(404, { error: 'No tienes acceso a este curso' });
    const ex = one('user_class_progress', { usuarioId: u.id, claseId: classId });
    if (ex) update('user_class_progress', ex, { completed: true, completedAt: nowIso() });
    else create('user_class_progress', { usuarioId: u.id, claseId: classId, completed: true, completedAt: nowIso() });
    const ids = courseClassIds(curso.id);
    const done = completedIds(u.id, ids);
    const percent = pct(done.length, ids.length);
    const p = one('user_course_progress', { usuarioId: u.id, cursoId: curso.id });
    const patch = { progressPercent: percent.toFixed(2), completedClasses: done, completed: percent >= 100, lastAccessed: nowIso() };
    if (p) update('user_course_progress', p, { ...patch, ...(percent >= 100 && !p.completed ? { completionDate: nowIso() } : {}) });
    else create('user_course_progress', { usuarioId: u.id, cursoId: curso.id, progreso: Math.round(percent), ...patch, completionDate: percent >= 100 ? nowIso() : null });
    return { success: true, message: 'Clase marcada como completada exitosamente', classId, courseId: curso.id, progressPercent: percent, completedClasses: done, totalClasses: ids.length, completedClassesCount: done.length };
  }],
  ['GET', '/api/user/events', () => userEvents(requireUser())],
  ['GET', '/api/user/events/:eventId', ({ params }) => userEventDetail(requireUser(), params.eventId)],

  // --- contenido de curso (alumna inscripta o permiso de edición) ---
  ['GET', '/api/courses/:id', ({ params }) => {
    if (!isNum(params.id)) return NEXT;
    requireUser();
    return courseById(params.id);
  }],

  // --- exámenes ---
  ['GET', '/api/exams/courses/:courseId/exams/user', ({ params }) => {
    const u = requireUser();
    const id = Number(params.courseId);
    if (!owns(u.id, id)) return status(403, { error: 'No tienes acceso a este curso' });
    if (!byPk('courses', id)) return status(404, { error: 'Curso no encontrado' });
    const exams = findAll('examenes', { where: { cursoId: id }, include: [{ as: 'preguntas', attributes: ['id'] }], order: [['created_at', 'DESC']] });
    return {
      exams: exams.map((e) => {
        const r = one('examen_resultados', { usuarioId: u.id, examenId: e.id });
        return { ...e, preguntasCount: e.preguntas.length, userResult: r ? { puntaje: r.puntaje, aprobado: r.aprobado, fecha: r.created_at } : null };
      }),
    };
  }],
  ['GET', '/api/exams/:examId/take', ({ params }) => {
    const u = requireUser();
    const exam = byPk('examenes', params.examId);
    if (!exam) return status(404, { error: 'Examen no encontrado' });
    return {
      exam: toJSON('examenes', exam, { include: [{ as: 'preguntas', include: [{ as: 'respuestas', attributes: ['id', 'texto', 'orden'] }] }, { as: 'curso', attributes: ['id', 'nombre'] }] }),
      userAnswers: findAll('examen_respuestas_usuario', { where: { usuarioId: u.id, examenId: exam.id } }),
      result: toJSON('examen_resultados', one('examen_resultados', { usuarioId: u.id, examenId: exam.id })),
    };
  }],
  ['POST', '/api/exams/:examId/answer', ({ params, body }) => {
    const u = requireUser();
    const { preguntaId, respuestaId } = body;
    if (!preguntaId || !respuestaId) return status(400, { error: 'preguntaId y respuestaId son requeridos' });
    const exam = byPk('examenes', params.examId);
    if (!exam) return status(404, { error: 'Examen no encontrado' });
    const preg = one('preguntas', { id: Number(preguntaId), examenId: exam.id });
    if (!preg) return status(400, { error: 'La pregunta no pertenece a este examen' });
    const resp = one('respuestas', { id: Number(respuestaId), preguntaId: preg.id });
    if (!resp) return status(400, { error: 'La respuesta no pertenece a esta pregunta' });
    const ex = one('examen_respuestas_usuario', { usuarioId: u.id, examenId: exam.id, preguntaId: preg.id });
    if (ex) {
      update('examen_respuestas_usuario', ex, { respuestaId: resp.id, esCorrecta: resp.esCorrecta });
      return { message: 'Respuesta actualizada exitosamente', userAnswer: { ...ex } };
    }
    const nuevo = create('examen_respuestas_usuario', { usuarioId: u.id, examenId: exam.id, preguntaId: preg.id, respuestaId: resp.id, esCorrecta: resp.esCorrecta });
    return status(201, { message: 'Respuesta guardada exitosamente', userAnswer: { ...nuevo } });
  }],
  ['POST', '/api/exams/:examId/submit', ({ params }) => {
    const u = requireUser();
    const exam = byPk('examenes', params.examId);
    if (!exam) return status(404, { error: 'Examen no encontrado' });
    const r = examResult(exam.id, u.id);
    const ex = one('examen_resultados', { usuarioId: u.id, examenId: exam.id });
    if (ex) {
      update('examen_resultados', ex, { puntaje: r.puntaje.toFixed(2), aprobado: r.aprobado });
      return { message: 'Resultado del examen actualizado exitosamente', result: { ...ex }, details: r };
    }
    const nuevo = create('examen_resultados', { usuarioId: u.id, examenId: exam.id, puntaje: r.puntaje.toFixed(2), aprobado: r.aprobado });
    return status(201, { message: 'Examen enviado exitosamente', result: { ...nuevo }, details: r });
  }],
  ['GET', '/api/exams/:examId/results', ({ params }) => {
    const u = requireUser();
    const r = one('examen_resultados', { usuarioId: u.id, examenId: Number(params.examId) });
    if (!r) return status(404, { error: 'No has completado este examen aún' });
    const corr = correction(params.examId, u.id);
    return { result: toJSON('examen_resultados', r, { include: [{ as: 'examen', attributes: ['id', 'titulo', 'descripcion', 'notaMinima'] }] }), correction: corr, summary: summaryOf(corr) };
  }],

  // --- compras propias ---
  ['GET', '/api/orders', () => ({ orders: userOrders(requireUser()) })],
  ['GET', '/api/orders/:id', ({ params }) => {
    if (!isNum(params.id)) return NEXT;
    const u = requireUser();
    const o = one('orders', { id: Number(params.id), userId: u.id });
    if (!o) return status(404, { error: 'Orden no encontrada' });
    const order = toJSON('orders', o, { include: [{ as: 'items', include: ['product'] }] });
    return { order, items: order.items };
  }],
  ['GET', '/api/orders/:id/items', ({ params }) => {
    const u = requireUser();
    const o = one('orders', { id: Number(params.id), userId: u.id });
    if (!o) return status(404, { error: 'Orden no encontrada' });
    return { items: related('orders', o, 'items').map((i) => toJSON('order_items', i, { include: ['product'] })) };
  }],
];

export { examResult, correction };
