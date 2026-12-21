/* Panel de cursos: cursos, módulos, clases, materiales, categorías y exámenes (CourseControllers + ExamController). */
import { table, findById } from '../db.js';
import { findAll, create, update, destroy } from '../orm.js';
import { requireUser, requirePerm, hasPermName, isAdmin, hasPerm, status, sanitize, defined, filesOf, uploadedFile, bool, P, NEXT } from './util.js';

const byOrdenThenCreated = (a, b) => (a.orden || 0) - (b.orden || 0) || String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id;
const byCreated = (a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id;
const int = (v) => Number.parseInt(v, 10);

/* hasPermissionById del controlador: Admin o el permiso puntual. */
const canById = (u, id) => isAdmin(u) || hasPerm(u, id);

function modulesWithClases(courseId, classAttrs) {
  return table('modules').filter((m) => m.courseId === courseId).map((m) => ({
    ...m,
    clases: table('classes').filter((c) => c.moduleId === m.id).map((c) => (classAttrs ? Object.fromEntries(classAttrs.map((k) => [k, c[k]])) : { ...c })),
  }));
}
const minutesOf = (clases) => (clases || []).reduce((s, c) => s + (c.minutes || 0), 0);

function normClass(c) {
  return {
    ...c,
    titulo: c.nombre || 'Clase sin título', title: c.nombre || 'Clase sin título', name: c.nombre || 'Clase sin título',
    descripcion: c.descripcionBreve || c.descripcionCompleta || '', description: c.descripcionBreve || c.descripcionCompleta || '',
    shortDescription: c.descripcionBreve || '', descripcionBreve: c.descripcionBreve || '',
    extendedDescription: c.descripcionCompleta || '', descripcionCompleta: c.descripcionCompleta || '',
    videoUrl: c.linkVideo || '', linkVideo: c.linkVideo || '', orderIndex: c.orden || 0, orden: c.orden || 0,
    minutes: c.minutes || 0, duration: c.minutes || 0, duracionMinutos: c.minutes || 0, duracion: c.minutes || 0,
  };
}

function updatedCourseJson(courseId) {
  const course = findById('courses', courseId);
  const cat = course.categoriaId ? findById('categoria_cursos', course.categoriaId) : null;
  const modulos = table('modules').filter((m) => m.courseId === courseId).map((m) => ({ id: m.id, clases: table('classes').filter((c) => c.moduleId === m.id).map((c) => ({ id: c.id, minutes: c.minutes })) }));
  const d = { ...course, categoria: cat ? { id: cat.id, nombre: cat.nombre } : null, modulos };
  d.moduleCount = modulos.length;
  d.classCount = modulos.reduce((s, m) => s + m.clases.length, 0);
  d.totalMinutes = modulos.reduce((t, m) => t + minutesOf(m.clases), 0);
  d.titulo = d.nombre;
  d.estado = d.estado ? 'activo' : 'inactivo';
  d.descripcion = d.descripcionExtendida || '';
  d.descripcionBreve = d.descripcionBreve || '';
  d.descripcionExtendida = d.descripcionExtendida || '';
  return d;
}

/* ---------- exámenes ---------- */
const examGuard = (msg) => {
  const u = requirePerm(P.EDITAR_EXAMENES_CURSOS);
  if (!hasPermName(u, 'EditarExamenesCursos')) return status(403, { error: msg, code: 'INSUFFICIENT_PERMISSIONS' });
  return null;
};
function examFull(examId) {
  const ex = findById('examenes', int(examId));
  if (!ex) return null;
  const curso = findById('courses', ex.cursoId);
  return {
    ...ex,
    preguntas: table('preguntas').filter((q) => q.examenId === ex.id).sort((a, b) => (a.orden || 0) - (b.orden || 0))
      .map((q) => ({ ...q, respuestas: table('respuestas').filter((r) => r.preguntaId === q.id).sort((a, b) => (a.orden || 0) - (b.orden || 0)) })),
    curso: curso ? { id: curso.id, nombre: curso.nombre } : null,
  };
}

export default [
  /* ---------- cursos ---------- */
  ['GET', '/api/courses', ({ query }) => {
    requirePerm(P.VER_CURSOS, P.VER_PANEL_CURSOS);
    const showArchived = query.archived === 'true';
    const courses = findAll('courses', { where: { archivado: showArchived }, include: [{ as: 'categoria', attributes: ['id', 'nombre'] }], order: [['created_at', 'DESC']] });
    return {
      courses: courses.map((c) => {
        const modules = modulesWithClases(c.id, ['id', 'minutes']).map((m) => ({ id: m.id, clases: m.clases }));
        return {
          ...c,
          titulo: c.nombre,
          estado: c.estado ? 'activo' : 'inactivo',
          categoria: c.categoria ? { id: c.categoria.id, nombre: c.categoria.nombre } : null,
          categoriaId: c.categoriaId || null,
          modules,
          moduleCount: modules.length,
          classCount: modules.reduce((s, m) => s + m.clases.length, 0),
          totalMinutes: modules.reduce((s, m) => s + minutesOf(m.clases), 0),
        };
      }),
    };
  }],
  ['GET', '/api/courses/stats', () => {
    requirePerm(P.VER_CURSOS, P.VER_PANEL_CURSOS);
    const cs = table('courses');
    return {
      activeCourses: cs.filter((c) => !c.archivado && c.estado === true).length,
      inactiveCourses: cs.filter((c) => !c.archivado && c.estado === false).length,
      archivedCourses: cs.filter((c) => c.archivado).length,
      totalCourses: cs.length,
    };
  }],
  ['GET', '/api/courses/categories', () => ({ categories: table('categoria_cursos').slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))).map((c) => ({ ...c })) })],
  ['GET', '/api/courses/public/:id', ({ params }) => {
    const course = findById('courses', int(params.id));
    if (!course) return status(404, { error: 'Curso no encontrado' });
    const modulos = table('modules').filter((m) => m.courseId === course.id).map((m) => ({
      ...m,
      clases: table('classes').filter((c) => c.moduleId === m.id).map((c) => ({
        ...c, materials: table('materials').filter((x) => x.classId === c.id).map(({ id, fileName, filePath, fileType, fileSize }) => ({ id, fileName, filePath, fileType, fileSize })),
      })),
    }));
    const data = { ...course, modulos };
    data.modules = modulos.map((m) => ({
      ...m, title: m.nombre, description: m.descripcionBreve,
      classes: m.clases.map((c) => ({ ...c, title: c.nombre, description: c.descripcionBreve || c.descripcionCompleta, duration: c.minutes || 0 })),
    }));
    return { course: data };
  }],
  ['POST', '/api/courses', ({ body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const titulo = body.titulo;
    if (!titulo || String(titulo).trim() === '') return status(400, { error: 'El título del curso es requerido' });
    const c = create('courses', { nombre: sanitize(String(titulo).trim()), descripcionBreve: null, descripcionExtendida: null, imagen: null, estado: false, archivado: false, categoriaId: null, discountPercent: 0 });
    return status(201, { message: 'Curso creado exitosamente', courseId: c.id });
  }],
  ['PUT', '/api/courses/:id', async ({ params, body }) => {
    const u = requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const courseId = int(params.id);
    const { titulo, descripcionBreve, descripcion, estado, discountPercent, categoriaId } = body;
    let { archivado } = body;
    const file = filesOf(body)[0];
    const hasTitle = titulo !== undefined && titulo !== '';
    if (!file && !hasTitle && descripcionBreve === undefined && descripcion === undefined && estado === undefined && archivado === undefined && discountPercent === undefined && categoriaId === undefined) {
      return status(400, { error: 'Se requiere al menos un campo para actualizar' });
    }
    const current = findById('courses', courseId);
    if (!current) return status(404, { error: 'Curso no encontrado' });
    let estadoBool = current.estado;
    if (estado !== undefined) estadoBool = typeof estado === 'string' ? (estado === 'activo' || estado === 'true') : (estado === true || estado === 1);
    if (estado !== undefined && estadoBool !== current.estado && !canById(u, P.ACTIVAR_CURSOS)) {
      return status(403, { error: 'Acceso denegado', message: 'No tienes permiso para activar/desactivar cursos. Se requiere el permiso ActivarCursos.' });
    }
    if (typeof archivado === 'string') archivado = bool(archivado);
    if (archivado !== undefined && archivado !== current.archivado && !canById(u, P.ARCHIVAR_CURSO)) {
      return status(403, { error: 'Acceso denegado', message: 'No tienes permiso para archivar/desarchivar cursos. Se requiere el permiso ArchivarCurso.' });
    }
    const up = file ? await uploadedFile(file, 'course') : null;
    update('courses', current, {
      nombre: titulo ? sanitize(String(titulo).trim()) : current.nombre,
      descripcionBreve: descripcionBreve !== undefined ? (String(descripcionBreve).trim() || null) : current.descripcionBreve,
      descripcionExtendida: descripcion !== undefined ? (String(descripcion).trim() || null) : current.descripcionExtendida,
      imagen: up ? up.publicUrl : current.imagen,
      estado: estadoBool,
      archivado: archivado !== undefined ? archivado : current.archivado || false,
      discountPercent: discountPercent !== undefined ? Number(discountPercent) : current.discountPercent || 0,
      categoriaId: categoriaId !== undefined ? (categoriaId === '' || categoriaId === null ? null : int(categoriaId)) : current.categoriaId,
    });
    if (estado !== undefined && estadoBool === true && !table('products').some((p) => p.type === 'course' && p.referenceId === courseId)) {
      create('products', { name: current.nombre || 'Curso sin nombre', description: current.descripcionBreve || null, price: '0.00', currency: 'ARS', type: 'course', productType: 'course', referenceId: courseId, sku: `COURSE-${courseId}`, status: 'draft', featured: false, sortOrder: 0 });
      if (!table('course_products').some((cp) => cp.courseId === courseId)) create('course_products', { courseId, accessDuration: -1, certificateIncluded: true, supportIncluded: true });
    }
    return { message: 'Curso actualizado exitosamente', course: updatedCourseJson(courseId) };
  }],
  ['DELETE', '/api/courses/:id', ({ params }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const id = int(params.id);
    if (!findById('courses', id)) return status(404, { error: 'Curso no encontrado' });
    destroy('courses', { id });
    return { message: 'Curso eliminado exitosamente' };
  }],
  ['GET', '/api/courses/:id/modules', ({ params }) => {
    requireUser();
    const courseId = int(params.id);
    if (!Number.isFinite(courseId)) return NEXT;
    const modules = table('modules').filter((m) => m.courseId === courseId).sort(byCreated);
    return {
      modules: modules.map((m, i) => {
        const clases = table('classes').filter((c) => c.moduleId === m.id).sort(byOrdenThenCreated)
          .map((c) => normClass(Object.fromEntries(['id', 'nombre', 'descripcionBreve', 'descripcionCompleta', 'linkVideo', 'orden', 'minutes'].map((k) => [k, c[k]]))));
        return {
          ...m, titulo: m.nombre, nombre: m.nombre, descripcion: m.descripcionBreve || '', orden: i + 1, orderIndex: i + 1,
          classCount: clases.length, totalClasses: clases.length, totalMinutes: minutesOf(clases), clases, classes: clases,
        };
      }),
    };
  }],
  ['POST', '/api/courses/:id/modules', ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const courseId = int(params.id);
    if (!body.name) return status(400, { error: 'El nombre del módulo es requerido' });
    if (!findById('courses', courseId)) return status(404, { error: 'Curso no encontrado' });
    const m = create('modules', { courseId, nombre: sanitize(body.name), descripcionBreve: body.shortDescription ? sanitize(body.shortDescription) : null });
    return status(201, { message: 'Módulo creado exitosamente', moduleId: m.id });
  }],
  ['PUT', '/api/courses/modules/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    if (!body.name) return status(400, { error: 'El nombre del módulo es requerido' });
    const m = findById('modules', int(params.id));
    if (!m) return status(500, { error: 'Error interno del servidor' });
    update('modules', m, defined({ nombre: sanitize(body.name), descripcionBreve: body.shortDescription !== undefined ? (String(body.shortDescription).trim() || null) : undefined }));
    return { message: 'Módulo actualizado exitosamente', module: { ...m, titulo: m.nombre, nombre: m.nombre, descripcion: m.descripcionBreve || '', descripcionBreve: m.descripcionBreve || '' } };
  }],
  ['GET', '/api/courses/modules/:id/classes', ({ params }) => {
    requireUser();
    const moduleId = int(params.id);
    return table('classes').filter((c) => c.moduleId === moduleId).sort(byOrdenThenCreated).map((c) => {
      const materials = table('materials').filter((x) => x.classId === c.id).map((x) => ({ id: x.id }));
      return { ...normClass({ ...c, materials }), materialCount: materials.length };
    });
  }],
  ['GET', '/api/courses/classes/:id', ({ params }) => {
    requireUser();
    const c = findById('classes', int(params.id));
    if (!c) return status(404, { error: 'Clase no encontrada' });
    return { ...c, materials: table('materials').filter((x) => x.classId === c.id).map((x) => ({ ...x })) };
  }],
  ['POST', '/api/courses/modules/:id/classes', ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    if (!body.name) return status(400, { error: 'El nombre de la clase es requerido' });
    const c = create('classes', {
      moduleId: int(params.id), nombre: sanitize(body.name), descripcionBreve: body.shortDescription ? sanitize(body.shortDescription) : null,
      descripcionCompleta: body.extendedDescription ? sanitize(body.extendedDescription) : null, linkVideo: body.videoUrl || null,
      orden: body.orderIndex || 0, minutes: body.minutes ? int(body.minutes) : 0,
    });
    return status(201, { message: 'Clase creada exitosamente', classId: c.id });
  }],
  ['PUT', '/api/courses/classes/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    if (!body.name) return status(400, { error: 'El nombre de la clase es requerido' });
    const c = findById('classes', int(params.id));
    if (!c) return status(500, { error: 'Error interno del servidor' });
    update('classes', c, defined({
      nombre: sanitize(body.name),
      descripcionBreve: body.shortDescription !== undefined ? (String(body.shortDescription).trim() || null) : undefined,
      descripcionCompleta: body.extendedDescription !== undefined ? (String(body.extendedDescription).trim() || null) : undefined,
      linkVideo: body.videoUrl || null, orden: body.orderIndex || 0, minutes: body.minutes !== undefined ? int(body.minutes) : undefined,
    }));
    const n = normClass(c);
    return { message: 'Clase actualizada exitosamente', class: { ...c, titulo: c.nombre, nombre: c.nombre, descripcion: n.descripcion, descripcionBreve: n.descripcionBreve, descripcionCompleta: n.descripcionCompleta, shortDescription: n.shortDescription, extendedDescription: n.extendedDescription, videoUrl: n.videoUrl, linkVideo: n.linkVideo, orderIndex: n.orderIndex, orden: n.orden, minutes: n.minutes, duration: n.duration, duracionMinutos: n.duracionMinutos, duracion: n.duracion } };
  }],
  ['GET', '/api/courses/classes/:id/materials', ({ params }) => {
    requireUser();
    return table('materials').filter((x) => x.classId === int(params.id)).sort(byCreated).map((x) => ({ ...x }));
  }],
  ['POST', '/api/courses/classes/:id/materials', async ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const files = filesOf(body);
    if (!files.length) return status(400, { error: 'No se subieron archivos' });
    for (const f of files) {
      const up = await uploadedFile(f, 'material');
      create('materials', { classId: int(params.id), fileName: up.originalName, filePath: up.publicUrl, fileType: up.mimetype, fileSize: up.size });
    }
    return status(201, { message: `${files.length} materiales subidos exitosamente` });
  }],
  ['GET', '/api/courses/materials/:materialId/file', async ({ params }) => {
    requireUser();
    const m = findById('materials', int(params.materialId));
    if (!m) return status(404, { error: 'No encontrado' });
    const src = String(m.filePath || '');
    const url = /^(data:|blob:)/.test(src) ? src : (src.startsWith('/uploads/') ? `.${src}` : null);
    const res = url ? await fetch(url).catch(() => null) : null;
    if (!res || !res.ok) return status(404, { error: 'No encontrado' });
    return { __response: new Response(await res.blob(), { status: 200 }) };
  }],
  ['POST', '/api/courses/categories', ({ body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    if (!body.nombre || String(body.nombre).trim() === '') return status(400, { error: 'El nombre de la categoría es requerido' });
    const c = create('categoria_cursos', { nombre: sanitize(String(body.nombre).trim()) });
    return status(201, { message: 'Categoría creada exitosamente', category: { ...c } });
  }],
  ['PUT', '/api/courses/categories/:id', ({ params, body }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    if (!body.nombre || String(body.nombre).trim() === '') return status(400, { error: 'El nombre de la categoría es requerido' });
    const c = findById('categoria_cursos', int(params.id));
    if (!c) return status(500, { error: 'Error interno del servidor' });
    update('categoria_cursos', c, { nombre: sanitize(String(body.nombre).trim()) });
    return { message: 'Categoría actualizada exitosamente', category: { ...c } };
  }],
  ['DELETE', '/api/courses/categories/:id', ({ params }) => {
    requirePerm(P.EDITAR_CONTENIDO_CURSOS);
    const id = int(params.id);
    const n = table('courses').filter((c) => c.categoriaId === id).length;
    if (n > 0) return status(400, { error: `No se puede eliminar la categoría porque tiene ${n} curso(s) asociado(s)` });
    destroy('categoria_cursos', { id });
    return { message: 'Categoría eliminada exitosamente' };
  }],

  /* ---------- exámenes (panel) ---------- */
  ['GET', '/api/exams/courses/:courseId/exams', ({ params }) => {
    const denied = examGuard('No tienes permisos para ver exámenes');
    if (denied) return denied;
    const courseId = int(params.courseId);
    if (!findById('courses', courseId)) return status(404, { error: 'Curso no encontrado' });
    const exams = findAll('examenes', { where: { cursoId: courseId }, include: [{ as: 'preguntas', attributes: ['id'] }], order: [['created_at', 'DESC']] });
    return { exams: exams.map((e) => ({ ...e, preguntasCount: (e.preguntas || []).length })) };
  }],
  ['POST', '/api/exams', ({ body }) => {
    const denied = examGuard('No tienes permisos para crear exámenes');
    if (denied) return denied;
    const { cursoId, titulo, descripcion, notaMinima } = body;
    if (!cursoId || !titulo) return status(400, { error: 'cursoId y titulo son requeridos' });
    if (!findById('courses', int(cursoId))) return status(404, { error: 'Curso no encontrado' });
    const ex = create('examenes', { cursoId: int(cursoId), titulo, descripcion: descripcion || null, notaMinima: notaMinima || 6.0 });
    return status(201, { message: 'Examen creado exitosamente', exam: { ...ex } });
  }],
  ['GET', '/api/exams/:examId', ({ params }) => {
    if (!/^\d+$/.test(params.examId)) return NEXT;
    const denied = examGuard('No tienes permisos para ver exámenes');
    if (denied) return denied;
    const ex = examFull(params.examId);
    if (!ex) return status(404, { error: 'Examen no encontrado' });
    return { exam: ex };
  }],
  ['PUT', '/api/exams/:examId', ({ params, body }) => {
    const denied = examGuard('No tienes permisos para editar exámenes');
    if (denied) return denied;
    const ex = findById('examenes', int(params.examId));
    if (!ex) return status(404, { error: 'Examen no encontrado' });
    update('examenes', ex, defined({ titulo: body.titulo, descripcion: body.descripcion, notaMinima: body.notaMinima }));
    return { message: 'Examen actualizado exitosamente', exam: { ...ex } };
  }],
  ['DELETE', '/api/exams/:examId', ({ params }) => {
    const denied = examGuard('No tienes permisos para eliminar exámenes');
    if (denied) return denied;
    const id = int(params.examId);
    if (!findById('examenes', id)) return status(404, { error: 'Examen no encontrado' });
    const qs = table('preguntas').filter((q) => q.examenId === id).map((q) => q.id);
    destroy('respuestas', (r) => qs.includes(r.preguntaId));
    destroy('preguntas', { examenId: id });
    destroy('examenes', { id });
    return { message: 'Examen eliminado exitosamente' };
  }],
  ['GET', '/api/exams/:examId/questions', ({ params }) => {
    const denied = examGuard('No tienes permisos para ver preguntas');
    if (denied) return denied;
    const ex = examFull(params.examId);
    return ex ? { questions: ex.preguntas } : status(404, { error: 'Examen no encontrado' });
  }],
  ['GET', '/api/exams/questions/:questionId/answers', ({ params }) => {
    const denied = examGuard('No tienes permisos para ver respuestas');
    if (denied) return denied;
    const id = int(params.questionId);
    if (!findById('preguntas', id)) return status(404, { error: 'Pregunta no encontrada' });
    return { answers: table('respuestas').filter((r) => r.preguntaId === id).sort((a, b) => (a.orden || 0) - (b.orden || 0)).map((r) => ({ ...r })) };
  }],
  ['POST', '/api/exams/:examId/questions', ({ params, body }) => {
    const denied = examGuard('No tienes permisos para crear preguntas');
    if (denied) return denied;
    if (!body.pregunta) return status(400, { error: 'pregunta es requerida' });
    const examenId = int(params.examId);
    if (!findById('examenes', examenId)) return status(404, { error: 'Examen no encontrado' });
    const last = table('preguntas').filter((q) => q.examenId === examenId).sort((a, b) => b.orden - a.orden)[0];
    const q = create('preguntas', { examenId, pregunta: body.pregunta, tipo: body.tipo || 'unica', orden: last ? last.orden + 1 : 1 });
    return status(201, { message: 'Pregunta creada exitosamente', question: { ...q } });
  }],
  ['PUT', '/api/exams/questions/:questionId', ({ params, body }) => {
    const denied = examGuard('No tienes permisos para editar preguntas');
    if (denied) return denied;
    const q = findById('preguntas', int(params.questionId));
    if (!q) return status(404, { error: 'Pregunta no encontrada' });
    update('preguntas', q, defined({ pregunta: body.pregunta, tipo: body.tipo, orden: body.orden }));
    return { message: 'Pregunta actualizada exitosamente', question: { ...q } };
  }],
  ['POST', '/api/exams/questions/:questionId/answers', ({ params, body }) => {
    const denied = examGuard('No tienes permisos para crear respuestas');
    if (denied) return denied;
    if (!body.texto) return status(400, { error: 'texto es requerido' });
    const preguntaId = int(params.questionId);
    if (!findById('preguntas', preguntaId)) return status(404, { error: 'Pregunta no encontrada' });
    const last = table('respuestas').filter((r) => r.preguntaId === preguntaId).sort((a, b) => b.orden - a.orden)[0];
    const r = create('respuestas', { preguntaId, texto: body.texto, esCorrecta: body.esCorrecta || false, orden: last ? last.orden + 1 : 1 });
    return status(201, { message: 'Respuesta creada exitosamente', answer: { ...r } });
  }],
  ['PUT', '/api/exams/answers/:answerId', ({ params, body }) => {
    const denied = examGuard('No tienes permisos para editar respuestas');
    if (denied) return denied;
    const r = findById('respuestas', int(params.answerId));
    if (!r) return status(404, { error: 'Respuesta no encontrada' });
    update('respuestas', r, defined({ texto: body.texto, esCorrecta: body.esCorrecta, orden: body.orden }));
    return { message: 'Respuesta actualizada exitosamente', answer: { ...r } };
  }],
];

