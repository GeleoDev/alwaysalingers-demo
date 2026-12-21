/*
 * Módulo de salud simulado: preevaluación, turnos, pago de la consulta (simulado),
 * agenda de la profesional y reembolsos. Réplica de SaludPacienteController,
 * SaludAdminController, saludAgenda y saludPagos.
 * Las recetas y estudios están suspendidos igual que en el sitio (403 RECETAS_SUSPENDIDAS).
 */
import { table, findById, insert, save, sendDemoMail } from '../db.js';
import { nowIso } from '../orm.js';
import { requireUser, hasPerm, status, HttpError } from './util.js';
import {
  PREGUNTAS, PREGUNTA_FINAL, CUESTIONARIO_VERSION, CONSENTIMIENTO, senalesDe,
  arParts, arLargo, arCorta, arToday, addDays, arToUtc, isFecha, isHora, cleanText, toInt,
} from './saludCommon.js';

const MIN_ANTICIPACION_MIN = 120;
const HORIZONTE_DIAS = 60;
const HORAS_CANCELACION = 24;
const RESERVA_MIN = 20;
const GRACIA_MIN = 5;
const LINK_VENTANA_MIN = 15;

const P = { PANEL_SALUD: 962748, VER_PREEVALUACIONES: 417293, GESTIONAR_AGENDA: 528304, EMITIR_RECETAS: 639415, REVISAR_ESTUDIOS: 740526 };

const iso = (d) => new Date(d).toISOString();
const ms = (d) => new Date(d).getTime();
const httpError = (st, message, code) => Object.assign(new Error(message), { status: st, code });
const touch = (row, patch) => { Object.assign(row, patch, { updated_at: nowIso() }); save(); return row; };
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

const profesionales = () => table('salud_profesional');
const turnos = () => table('salud_turno');
const slots = () => table('salud_turno_slot');
const pagos = () => table('salud_pago');
const pagoDe = (t) => pagos().find((p) => p.turno_id === t.id) || null;
const profDe = (t) => findById('salud_profesional', t.profesional_id);
const nombre = (u) => (u && u.nombre) || '';

function mail(user, subject, text, path) {
  if (!user || !user.email) return;
  sendDemoMail({ to: user.email, subject, text, link: path ? `#${path}` : null, linkLabel: path ? 'Abrir' : null });
}
function avisoProfesional(prof, asunto, texto) {
  const u = prof && findById('users', prof.user_id);
  if (u) mail(u, asunto, texto, '/admin/recetas-pacientes');
}

/* ---------- agenda (services/saludAgenda.js) ---------- */
function getProfesional(id) {
  return profesionales().filter((p) => p.activo !== false && p.activo !== 0 && (!id || p.id === id)).sort((a, b) => a.id - b.id)[0] || null;
}
function ensureSlots(profesionalId, desde, hasta) {
  const hoy = arToday();
  const start = desde < hoy ? hoy : desde;
  const limite = addDays(hoy, Math.max(HORIZONTE_DIAS, 7) + 7);
  const end = hasta > limite ? limite : hasta;
  if (start > end) return 0;
  const reglas = table('salud_agenda_regla').filter((r) => r.profesional_id === profesionalId && r.activo !== false && r.activo !== 0);
  if (!reglas.length) return 0;
  const existentes = new Set(slots().filter((s) => s.profesional_id === profesionalId).map((s) => iso(s.inicio)));
  let n = 0;
  for (let f = start; f <= end; f = addDays(f, 1)) {
    const { dow } = arParts(arToUtc(f, '12:00'));
    for (const r of reglas) {
      if (Number(r.dia_semana) !== dow) continue;
      const dur = Math.max(10, Number(r.duracion_min) || 30);
      for (let t = toMin(r.desde); t + dur <= toMin(r.hasta); t += dur) {
        const inicio = iso(arToUtc(f, toHHMM(t)));
        if (existentes.has(inicio)) continue;
        existentes.add(inicio);
        insert('salud_turno_slot', { profesional_id: profesionalId, inicio, fin: iso(arToUtc(f, toHHMM(t + dur))), tipo: r.tipo, estado: 'disponible', created_at: nowIso(), updated_at: nowIso() });
        n += 1;
      }
    }
  }
  return n;
}
function disponibilidad(profesionalId, { desde, hasta, tipo }) {
  ensureSlots(profesionalId, desde, hasta);
  const minInicio = Date.now() + MIN_ANTICIPACION_MIN * 60000;
  const desdeMs = Math.max(ms(arToUtc(desde, '00:00')), minInicio);
  const hastaMs = ms(arToUtc(addDays(hasta, 1), '00:00'));
  const dias = {};
  slots().filter((s) => s.profesional_id === profesionalId && s.tipo === tipo && s.estado === 'disponible' && ms(s.inicio) >= desdeMs && ms(s.inicio) < hastaMs)
    .sort((a, b) => ms(a.inicio) - ms(b.inicio))
    .forEach((s) => {
      const { fecha, hora } = arParts(s.inicio);
      (dias[fecha] = dias[fecha] || []).push({ slotId: s.id, hora, fin: arParts(s.fin).hora });
    });
  return dias;
}
function lockSlotDisponible(slotId, { tipo, profesionalId }) {
  const slot = findById('salud_turno_slot', slotId);
  if (!slot || (profesionalId && slot.profesional_id !== profesionalId)) throw httpError(404, 'Horario inexistente');
  if (tipo && slot.tipo !== tipo) throw httpError(409, 'Ese horario no corresponde a este tipo de turno');
  if (slot.estado !== 'disponible') throw httpError(409, 'Ese horario ya no está disponible. Elegí otro.');
  if (ms(slot.inicio) < Date.now() + MIN_ANTICIPACION_MIN * 60000) throw httpError(409, 'Ese horario está demasiado cerca. Elegí uno con más anticipación.');
  return slot;
}

/* ---------- pagos simulados (services/saludPagos.js) ---------- */
function liberarSinPago(turnoId, { motivo = 'No se completó el pago', estadoPago = 'vencido', userId = null } = {}) {
  const t = findById('salud_turno', turnoId);
  if (!t || t.estado !== 'pendiente_pago') return false;
  if (t.slot_id) { const s = findById('salud_turno_slot', t.slot_id); if (s) touch(s, { estado: 'disponible' }); }
  touch(t, { estado: 'cancelado', slot_id: null, motivo_cancelacion: motivo, cancelado_por: userId, cancelado_at: nowIso() });
  pagos().filter((p) => p.turno_id === t.id && p.estado === 'pendiente').forEach((p) => touch(p, { estado: estadoPago }));
  return true;
}
/* En la demo, "Mercado Pago" es la pantalla de pago simulado: guarda el resultado en el pago. */
function sincronizarPago(pago) {
  const resultado = pago.demo_resultado || null;
  if (resultado === 'approved' && !pago.mp_payment_id) {
    const t = findById('salud_turno', pago.turno_id);
    const datos = { mp_payment_id: `DEMO-${Date.now()}`, pagado_at: nowIso() };
    const user = findById('users', t.paciente_id);
    const cuando = arLargo(t.inicio);
    if (t.estado === 'pendiente_pago') {
      touch(pago, { ...datos, estado: 'aprobado' });
      touch(t, { estado: 'confirmado' });
      mail(user, 'Tu consulta virtual está confirmada', `Hola ${nombre(user)}, tu consulta virtual quedó agendada para el ${cuando} (hora de Argentina). ${t.link_video ? 'El link de la videollamada se habilita en “Mis turnos” 15 minutos antes.' : 'Te vamos a enviar el link de la videollamada antes de la consulta.'} Podés reprogramar o cancelar sin cargo hasta 24 h antes.`, '/mis-turnos');
      avisoProfesional(profDe(t), 'Nuevo turno virtual', `Se reservó y pagó una consulta virtual para el ${cuando}.`);
    } else {
      touch(pago, { ...datos, estado: 'a_reembolsar', detalle: 'El pago entró cuando el horario ya se había liberado' });
      mail(user, 'Recibimos tu pago, pero el horario ya no está', `Hola ${nombre(user)}, recibimos tu pago de la consulta del ${cuando}, pero la reserva ya había vencido y ese horario no está disponible. Vamos a gestionar el reembolso.`, '/turnos');
      avisoProfesional(profDe(t), 'Hay un pago para reembolsar', `Entró un pago de una consulta del ${cuando} cuyo horario ya no estaba reservado.`);
    }
  }
  return { ultimoEstado: resultado };
}
function vencerReservasImpagas() {
  pagos().filter((p) => p.estado === 'pendiente' && ms(p.vence_at) < Date.now() - GRACIA_MIN * 60000).forEach((p) => {
    sincronizarPago(p);
    liberarSinPago(p.turno_id);
  });
}

/* ---------- serializadores ---------- */
function profesionalPublico(p) {
  if (!p) return null;
  return {
    id: p.id, nombre: p.nombre_publico, nombreCorto: p.nombre_corto || p.nombre_publico, especialidad: p.especialidad, matricula: p.matricula,
    fotoUrl: p.foto_url, plataformaVideo: p.plataforma_video, duracionVirtualMin: p.duracion_virtual_min, duracionPresencialMin: p.duracion_presencial_min,
    precioConsulta: p.precio_consulta != null ? Number(p.precio_consulta) : null, direccionCentro: p.direccion_centro,
  };
}
function preevaluacionDto(p) {
  if (!p) return null;
  return { id: p.id, version: p.version_cuestionario, respuestas: p.respuestas, comentario: p.comentario, estado: p.estado, senales: senalesDe(p.respuestas), enviadaAt: p.created_at };
}
function turnoDto(t, { recetas = 0, now = Date.now() } = {}) {
  const inicio = ms(t.inicio);
  const fin = ms(t.fin);
  const { fecha, hora } = arParts(t.inicio);
  const activo = t.estado === 'confirmado';
  const linkVisible = activo && t.tipo === 'virtual' && now >= inicio - LINK_VENTANA_MIN * 60000 && now <= fin + 30 * 60000;
  const prof = profDe(t);
  const pago = pagoDe(t);
  return {
    id: t.id, tipo: t.tipo, titulo: t.tipo === 'virtual' ? 'Consulta virtual' : 'Visita presencial', inicio: t.inicio, fin: t.fin, fecha, hora,
    duracionMin: Math.round((fin - inicio) / 60000), estado: t.estado, motivo: t.motivo, motivoCancelacion: t.motivo_cancelacion, resumen: t.resumen,
    lugar: t.tipo === 'virtual' ? 'Videollamada' : ((prof && prof.direccion_centro) || 'Centro Always Aligners'),
    profesional: prof ? { nombre: prof.nombre_publico } : null,
    link: linkVisible ? t.link_video : null,
    linkPendiente: activo && t.tipo === 'virtual' && !t.link_video,
    enCurso: activo && now >= inicio - LINK_VENTANA_MIN * 60000 && now <= fin,
    modificable: activo && inicio - now > HORAS_CANCELACION * 3600000,
    recetas,
    pago: pago ? {
      estado: pago.estado, monto: Number(pago.monto), moneda: pago.moneda, venceAt: pago.vence_at,
      url: t.estado === 'pendiente_pago' && ms(pago.vence_at) > now ? pago.init_point : null,
    } : null,
  };
}
const pacienteDto = (u) => (u ? { id: u.id, nombre: `${u.nombre || ''} ${u.apellido || ''}`.trim(), email: u.email } : null);
const ultimaPreevaluacion = (userId) => table('salud_preevaluacion').filter((p) => p.user_id === userId)
  .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id)[0] || null;

/* ---------- paciente ---------- */
function turnoPropio(user, idParam) {
  const id = toInt(idParam);
  if (!id) throw httpError(400, 'Turno inválido');
  const t = turnos().find((x) => x.id === id && x.paciente_id === user.id);
  if (!t) throw httpError(404, 'Turno no encontrado');
  return t;
}
function exigirModificable(t) {
  if (t.estado !== 'confirmado') throw httpError(409, 'Este turno ya no se puede modificar.');
  if (ms(t.inicio) - Date.now() <= HORAS_CANCELACION * 3600000) throw httpError(409, `Faltan menos de ${HORAS_CANCELACION} h: para cambiarlo, escribinos.`, 'TOO_LATE');
}
const recetasPorTurno = () => table('salud_receta').reduce((m, r) => ({ ...m, [r.turno_id]: (m[r.turno_id] || 0) + 1 }), {});
const pacienteErr = (e) => status(e.status || 500, { error: (e.status || 500) >= 500 ? 'No se pudo completar la operación' : e.message, ...(e.code ? { code: e.code } : {}) });
const guard = (fn) => (req) => { try { vencerReservasImpagas(); return fn(req); } catch (e) { if (e && e.status && !(e instanceof HttpError)) return pacienteErr(e); throw e; } };

/* ---------- profesional ---------- */
function clinical(...wanted) {
  const u = requireUser();
  if (!wanted.some((id) => hasPerm(u, id))) throw httpError(403, 'Acceso denegado', 'CLINICAL_PERMISSION_REQUIRED');
  const profesional = profesionales().find((p) => p.user_id === u.id && p.activo !== false && p.activo !== 0) || null;
  return { user: u, profesional };
}
function requireProfesional(c) {
  if (!c.profesional) throw httpError(403, 'Tu usuario no tiene una ficha de profesional activa', 'NO_PROFESIONAL');
  return c.profesional;
}
const anyClinical = () => clinical(P.PANEL_SALUD, P.VER_PREEVALUACIONES, P.GESTIONAR_AGENDA, P.EMITIR_RECETAS, P.REVISAR_ESTUDIOS);
const lunesDe = (fecha) => { const { dow } = arParts(arToUtc(fecha, '12:00')); return addDays(fecha, dow === 0 ? -6 : 1 - dow); };
function proximoTurnoPorPaciente(ids) {
  const map = {};
  turnos().filter((t) => ids.includes(t.paciente_id) && t.estado === 'confirmado' && ms(t.fin) > Date.now())
    .sort((a, b) => ms(a.inicio) - ms(b.inicio))
    .forEach((t) => { if (!map[t.paciente_id]) map[t.paciente_id] = { id: t.id, tipo: t.tipo, ...arParts(t.inicio) }; });
  return map;
}
function configDto(prof) {
  if (!prof) return { profesional: null, reglas: [] };
  const reglas = table('salud_agenda_regla').filter((r) => r.profesional_id === prof.id)
    .sort((a, b) => a.dia_semana - b.dia_semana || String(a.desde).localeCompare(String(b.desde)));
  return {
    profesional: { ...profesionalPublico(prof), linkVideoDefault: prof.link_video_default, pinConfigurado: !!prof.pin_hash },
    reglas: reglas.map((r) => ({ id: r.id, diaSemana: r.dia_semana, desde: r.desde, hasta: r.hasta, duracionMin: r.duracion_min, tipo: r.tipo, activo: r.activo !== false && r.activo !== 0 })),
  };
}
const RECETAS_OFF = () => status(403, { error: 'La función de recetas no está disponible por el momento.', code: 'RECETAS_SUSPENDIDAS' });

export default [
  /* recetas y estudios: suspendidos como en el sitio */
  ['GET', '/api/salud/verificar/:codigo', RECETAS_OFF], ['GET', '/api/salud/recetas/mias', RECETAS_OFF], ['GET', '/api/salud/recetas/:codigo', RECETAS_OFF],
  ['POST', '/api/salud/recetas/:codigo/estudios/upload', RECETAS_OFF], ['GET', '/api/salud/estudios/:id/archivo', RECETAS_OFF],
  ['GET', '/api/salud/admin/recetas', RECETAS_OFF], ['POST', '/api/salud/admin/recetas', RECETAS_OFF], ['GET', '/api/salud/admin/recetas/:codigo/estudios', RECETAS_OFF],
  ['POST', '/api/salud/admin/recetas/:codigo/informe', RECETAS_OFF], ['PATCH', '/api/salud/admin/estudios/:id', RECETAS_OFF],
  ['POST', '/api/salud/admin/estudios/:id/hallazgos', RECETAS_OFF], ['PATCH', '/api/salud/admin/hallazgos/:id', RECETAS_OFF],
  ['DELETE', '/api/salud/admin/hallazgos/:id', RECETAS_OFF], ['POST', '/api/salud/admin/pin', RECETAS_OFF],

  /* públicas */
  ['GET', '/api/salud/cuestionario', () => ({ version: CUESTIONARIO_VERSION, preguntas: PREGUNTAS, preguntaFinal: PREGUNTA_FINAL, consentimiento: CONSENTIMIENTO.preevaluacion })],
  ['GET', '/api/salud/profesionales', () => ({ profesionales: profesionales().filter((p) => p.activo !== false && p.activo !== 0).sort((a, b) => a.id - b.id).map(profesionalPublico) })],

  /* paciente */
  ['POST', '/api/salud/preevaluaciones', guard(({ body }) => {
    const u = requireUser();
    const { version, respuestas, comentario, consentimiento } = body || {};
    if (consentimiento !== true) return status(400, { error: 'Necesitamos tu consentimiento para guardar datos de salud.', code: 'CONSENT_REQUIRED' });
    if (version !== CUESTIONARIO_VERSION) return status(409, { error: 'El cuestionario cambió. Recargá la página y respondé de nuevo.', code: 'VERSION_MISMATCH' });
    if (!Array.isArray(respuestas) || respuestas.length !== PREGUNTAS.length) return status(400, { error: 'Faltan respuestas.' });
    const filas = PREGUNTAS.map((p, i) => {
      if (!p.o.includes(respuestas[i])) throw httpError(400, `Respuesta inválida en la pregunta ${i + 1}.`);
      return { k: p.k, label: p.label, pregunta: p.q, respuesta: respuestas[i] };
    });
    const recientes = table('salud_preevaluacion').filter((p) => p.user_id === u.id && ms(p.created_at) >= Date.now() - 86400000).length;
    if (recientes >= 5) return status(429, { error: 'Ya enviaste varias preevaluaciones hoy. Probá mañana.' });
    const c = insert('salud_consentimiento', { user_id: u.id, tipo: 'preevaluacion', version: CONSENTIMIENTO.preevaluacion.version, texto_hash: 'demo', ip: '127.0.0.1', user_agent: 'demo', aceptado_at: nowIso() });
    const pre = insert('salud_preevaluacion', {
      user_id: u.id, version_cuestionario: CUESTIONARIO_VERSION, respuestas: filas, comentario: cleanText(comentario, 1000), estado: 'nueva',
      notas_privadas: null, revisada_por: null, revisada_at: null, consentimiento_id: c.id, created_at: nowIso(), updated_at: nowIso(),
    });
    mail(u, 'Recibimos tu preevaluación', `¡Gracias, ${nombre(u)}! Recibimos tus respuestas. La profesional las va a revisar antes de tu consulta. El próximo paso es elegir un horario para tu consulta virtual.`, '/turnos');
    avisoProfesional(getProfesional(), 'Nueva preevaluación', 'Un paciente envió una preevaluación nueva.');
    return status(201, { preevaluacion: preevaluacionDto(pre) });
  })],
  ['GET', '/api/salud/preevaluaciones/mia', guard(() => ({ preevaluacion: preevaluacionDto(ultimaPreevaluacion(requireUser().id)) }))],
  ['GET', '/api/salud/turnos/disponibilidad', guard(({ query }) => {
    requireUser();
    const prof = getProfesional(toInt(query.profesionalId));
    if (!prof) return { profesional: null, dias: {} };
    const hoy = arToday();
    const desde = isFecha(query.desde) && query.desde > hoy ? query.desde : hoy;
    const max = addDays(hoy, HORIZONTE_DIAS);
    let hasta = isFecha(query.hasta) ? query.hasta : addDays(desde, 31);
    if (hasta > max) hasta = max;
    if (hasta < desde) return { profesional: profesionalPublico(prof), dias: {}, hasta: max };
    const tipo = query.tipo === 'presencial' ? 'presencial' : 'virtual';
    return { profesional: profesionalPublico(prof), dias: disponibilidad(prof.id, { desde, hasta, tipo }), horizonte: max };
  })],
  ['POST', '/api/salud/turnos', guard(({ body }) => {
    const u = requireUser();
    const slotId = toInt(body && body.slotId);
    if (!slotId) return status(400, { error: 'Elegí un horario.' });
    const pre = ultimaPreevaluacion(u.id);
    if (!pre) return status(409, { error: 'Primero completá tu preevaluación.', code: 'PREEVAL_REQUIRED' });
    const actual = turnos().find((t) => t.paciente_id === u.id && t.tipo === 'virtual' && ['confirmado', 'pendiente_pago'].includes(t.estado) && ms(t.inicio) > Date.now());
    if (actual && actual.estado === 'pendiente_pago') return status(409, { error: 'Ya tenés un horario reservado esperando el pago. Completalo o cancelalo desde Mis turnos.', code: 'PAYMENT_PENDING' });
    if (actual) return status(409, { error: 'Ya tenés una consulta virtual agendada. Si necesitás otro horario, reprogramala desde Mis turnos.', code: 'ALREADY_BOOKED' });
    const impagos = pagos().filter((p) => p.paciente_id === u.id && ['vencido', 'cancelado'].includes(p.estado) && ms(p.created_at) >= Date.now() - 86400000).length;
    if (impagos >= 5) return status(429, { error: 'Reservaste varios horarios sin completar el pago. Probá de nuevo mañana o escribinos.' });
    const slot = lockSlotDisponible(slotId, { tipo: 'virtual' });
    const prof = findById('salud_profesional', slot.profesional_id);
    const precio = Number(prof && prof.precio_consulta);
    if (!(precio > 0)) return status(409, { error: 'La consulta todavía no tiene un precio definido. Probá más tarde.' });
    const t = insert('salud_turno', {
      slot_id: slot.id, profesional_id: slot.profesional_id, paciente_id: u.id, preevaluacion_id: pre.id, tipo: 'virtual', inicio: slot.inicio, fin: slot.fin,
      motivo: cleanText(body.motivo, 1000), estado: 'pendiente_pago', link_video: (prof && prof.link_video_default) || null, motivo_cancelacion: null,
      cancelado_por: null, cancelado_at: null, reprogramaciones: 0, resumen: null, origen: 'paciente', created_at: nowIso(), updated_at: nowIso(),
    });
    touch(slot, { estado: 'reservado' });
    insert('salud_pago', {
      turno_id: t.id, paciente_id: u.id, profesional_id: t.profesional_id, monto: precio.toFixed(2), moneda: 'ARS', estado: 'pendiente',
      referencia: `salud_${t.id}_demo${Date.now().toString(16)}`, mp_preference_id: `DEMO-PREF-${t.id}`, mp_payment_id: null,
      init_point: `#/demo/pago-simulado?turno=${t.id}`, vence_at: new Date(Date.now() + RESERVA_MIN * 60000).toISOString(), pagado_at: null,
      detalle: null, reembolsado_por: null, reembolsado_at: null, created_at: nowIso(), updated_at: nowIso(),
    });
    return status(201, { turno: turnoDto(t) });
  })],
  ['GET', '/api/salud/turnos/mios', guard(() => {
    const u = requireUser();
    const now = Date.now();
    const rx = recetasPorTurno();
    const all = turnos().filter((t) => t.paciente_id === u.id).sort((a, b) => ms(a.inicio) - ms(b.inicio)).map((t) => turnoDto(t, { recetas: rx[t.id] || 0, now }));
    return {
      proximos: all.filter((t) => ['confirmado', 'pendiente_pago'].includes(t.estado) && ms(t.fin) > now),
      anteriores: all.filter((t) => t.estado === 'realizado' || t.estado === 'ausente' || (t.estado === 'confirmado' && ms(t.fin) <= now)).reverse(),
      cancelados: all.filter((t) => t.estado === 'cancelado').reverse(),
    };
  })],
  ['POST', '/api/salud/turnos/:id/verificar-pago', guard(({ params }) => {
    const u = requireUser();
    let t = turnoPropio(u, params.id);
    const pago = pagoDe(t);
    if (!pago) return status(409, { error: 'Este turno no tiene un pago asociado.' });
    let ultimoEstado = null;
    if (!pago.mp_payment_id) ({ ultimoEstado } = sincronizarPago(pago));
    t = turnoPropio(u, params.id);
    return { turno: turnoDto(t), rechazado: t.estado === 'pendiente_pago' && ultimoEstado === 'rejected' };
  })],
  ['POST', '/api/salud/turnos/:id/cancelar', guard(({ params, body }) => {
    const u = requireUser();
    let t = turnoPropio(u, params.id);
    if (t.estado === 'pendiente_pago') {
      sincronizarPago(pagoDe(t));
      if (liberarSinPago(t.id, { motivo: 'Cancelado antes de pagar', estadoPago: 'cancelado', userId: u.id })) return { turno: turnoDto(turnoPropio(u, params.id)) };
      t = turnoPropio(u, params.id);
    }
    exigirModificable(t);
    const pago = pagoDe(t);
    const reembolsar = !!pago && pago.estado === 'aprobado';
    if (reembolsar) touch(pago, { estado: 'a_reembolsar', detalle: 'El paciente canceló con más de 24 h' });
    if (t.slot_id) { const s = findById('salud_turno_slot', t.slot_id); if (s) touch(s, { estado: 'disponible' }); }
    touch(t, { estado: 'cancelado', slot_id: null, motivo_cancelacion: cleanText(body && body.motivo, 255) || 'Sin motivo', cancelado_por: u.id, cancelado_at: nowIso() });
    const cuando = arLargo(t.inicio);
    mail(u, 'Cancelaste tu turno', `Hola ${nombre(u)}, cancelamos tu turno del ${cuando}.${reembolsar ? ' Como ya estaba pago, vamos a gestionar el reembolso y te llega por Mercado Pago.' : ''} Cuando quieras, podés pedir uno nuevo.`, '/turnos');
    avisoProfesional(profDe(t), 'Turno cancelado', `Un paciente canceló su turno del ${cuando}.${reembolsar ? ' Ya estaba pago: hay que hacer el reembolso.' : ''}`);
    return { turno: turnoDto(t) };
  })],
  ['POST', '/api/salud/turnos/:id/reprogramar', guard(({ params, body }) => {
    const u = requireUser();
    const t = turnoPropio(u, params.id);
    exigirModificable(t);
    const slotId = toInt(body && body.slotId);
    if (!slotId) return status(400, { error: 'Elegí el nuevo horario.' });
    if (slotId === t.slot_id) return status(400, { error: 'Elegí un horario distinto al actual.' });
    if (t.reprogramaciones >= 3) return status(409, { error: 'Ya reprogramaste este turno varias veces. Escribinos para coordinar.' });
    const nuevo = lockSlotDisponible(slotId, { tipo: t.tipo, profesionalId: t.profesional_id });
    if (t.slot_id) { const viejo = findById('salud_turno_slot', t.slot_id); if (viejo) touch(viejo, { estado: 'disponible' }); }
    touch(t, { slot_id: nuevo.id, inicio: nuevo.inicio, fin: nuevo.fin, reprogramaciones: (t.reprogramaciones || 0) + 1 });
    touch(nuevo, { estado: 'reservado' });
    const cuando = arLargo(t.inicio);
    mail(u, 'Reprogramaste tu turno', `Hola ${nombre(u)}, tu turno ahora es el ${cuando} (hora de Argentina).`, '/mis-turnos');
    avisoProfesional(profDe(t), 'Turno reprogramado', `Un paciente movió su turno al ${cuando}.`);
    return { turno: turnoDto(t) };
  })],
  ['GET', '/api/salud/turnos/:id/ics', guard(({ params }) => {
    const u = requireUser();
    const t = turnoPropio(u, params.id);
    if (t.estado === 'cancelado') return status(409, { error: 'El turno está cancelado.' });
    if (t.estado === 'pendiente_pago') return status(409, { error: 'El turno todavía no está confirmado.' });
    const prof = profDe(t);
    const icsDate = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const icsText = (s) => String(s || '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
    const titulo = t.tipo === 'virtual' ? 'Consulta virtual · Always Aligners' : 'Visita presencial · Always Aligners';
    const lugar = t.tipo === 'virtual' ? 'Videollamada (link en Mis turnos)' : ((prof && prof.direccion_centro) || 'Centro Always Aligners');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Always Aligners//Turnos//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:turno-${t.id}@alwaysaligners.com`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(t.inicio)}`, `DTEND:${icsDate(t.fin)}`,
      `SUMMARY:${icsText(titulo)}`, `LOCATION:${icsText(lugar)}`,
      `DESCRIPTION:${icsText(`Con ${(prof && prof.nombre_publico) || 'la profesional'}. Podés ver o cambiar el turno en alwaysaligners.com/mis-turnos`)}`,
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Recordatorio de turno', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    return { __response: new Response(ics, { status: 200, headers: { 'Content-Type': 'text/calendar; charset=utf-8' } }) };
  })],

  /* pantalla de pago simulado (solo demo) */
  ['GET', '/api/demo/salud-pago/:turnoId', guard(({ params }) => {
    const u = requireUser();
    const t = turnoPropio(u, params.turnoId);
    const pago = pagoDe(t);
    if (!pago) return status(404, { error: 'Pago no encontrado' });
    return { turnoId: t.id, titulo: 'Consulta virtual - Always Aligners', cuando: arLargo(t.inicio), monto: Number(pago.monto), moneda: pago.moneda, estado: pago.estado, turnoEstado: t.estado, venceAt: pago.vence_at, profesional: (profDe(t) || {}).nombre_publico || null };
  })],
  ['POST', '/api/demo/salud-pago/:turnoId', guard(({ params, body }) => {
    const u = requireUser();
    const t = turnoPropio(u, params.turnoId);
    const pago = pagoDe(t);
    if (!pago) return status(404, { error: 'Pago no encontrado' });
    if (pago.estado === 'pendiente') touch(pago, { demo_resultado: body && body.resultado === 'rejected' ? 'rejected' : 'approved' });
    return { ok: true };
  })],

  /* profesional */
  ['GET', '/api/salud/admin/resumen', guard(() => {
    anyClinical();
    const lunes = lunesDe(arToday());
    const desde = ms(arToUtc(lunes));
    const hasta = ms(arToUtc(addDays(lunes, 7)));
    return {
      evaluacionesSinRevisar: table('salud_preevaluacion').filter((p) => p.estado === 'nueva').length,
      turnosSemana: turnos().filter((t) => t.estado === 'confirmado' && ms(t.inicio) >= desde && ms(t.inicio) < hasta).length,
      estudiosParaRevisar: table('salud_receta').filter((r) => r.estado === 'cargada').length,
      recetasEmitidas: table('salud_receta').length,
    };
  })],
  ['GET', '/api/salud/admin/config', guard(() => configDto(anyClinical().profesional))],
  ['PUT', '/api/salud/admin/config', guard(({ body }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const b = body || {};
    const patch = {};
    const text = (k, col, max) => { if (k in b) patch[col] = cleanText(b[k], max); };
    text('nombre', 'nombre_publico', 160); text('nombreCorto', 'nombre_corto', 80); text('especialidad', 'especialidad', 160);
    text('matricula', 'matricula', 60); text('plataformaVideo', 'plataforma_video', 60); text('direccionCentro', 'direccion_centro', 255);
    if ('linkVideoDefault' in b) {
      const v = cleanText(b.linkVideoDefault, 500);
      if (v && !/^https:\/\//i.test(v)) return status(400, { error: 'El link de videollamada tiene que empezar con https://' });
      patch.link_video_default = v;
    }
    if ('duracionVirtualMin' in b) patch.duracion_virtual_min = Math.min(180, Math.max(10, toInt(b.duracionVirtualMin) || 30));
    if ('duracionPresencialMin' in b) patch.duracion_presencial_min = Math.min(240, Math.max(10, toInt(b.duracionPresencialMin) || 60));
    if ('precioConsulta' in b) {
      const n = b.precioConsulta === null || b.precioConsulta === '' ? null : Number(b.precioConsulta);
      if (n !== null && (!Number.isFinite(n) || n <= 0 || n > 99999999)) return status(400, { error: 'El precio tiene que ser mayor a 0.' });
      patch.precio_consulta = n === null ? null : n.toFixed(2);
    }
    if (patch.nombre_publico === null) delete patch.nombre_publico;
    touch(prof, patch);
    return configDto(prof);
  })],
  ['POST', '/api/salud/admin/reglas', guard(({ body }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const { diaSemana, desde, hasta, duracionMin, tipo } = body || {};
    const dia = Number(diaSemana);
    if (!(dia >= 0 && dia <= 6) || !isHora(desde) || !isHora(hasta) || desde >= hasta) return status(400, { error: 'Revisá el día y el horario de la regla.' });
    const r = insert('salud_agenda_regla', {
      profesional_id: prof.id, dia_semana: dia, desde, hasta,
      duracion_min: Math.min(240, Math.max(10, toInt(duracionMin) || (tipo === 'presencial' ? prof.duracion_presencial_min : prof.duracion_virtual_min))),
      tipo: tipo === 'presencial' ? 'presencial' : 'virtual', activo: true, created_at: nowIso(), updated_at: nowIso(),
    });
    return status(201, { regla: r });
  })],
  ['DELETE', '/api/salud/admin/reglas/:id', guard(({ params }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const r = table('salud_agenda_regla').find((x) => x.id === toInt(params.id) && x.profesional_id === prof.id);
    if (!r) return status(404, { error: 'Regla no encontrada' });
    touch(r, { activo: false });
    return { ok: true };
  })],
  ['GET', '/api/salud/admin/preevaluaciones', guard(() => {
    clinical(P.VER_PREEVALUACIONES);
    const rows = table('salud_preevaluacion').slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id).slice(0, 1000);
    const seen = new Set();
    const ultimas = rows.filter((r) => (seen.has(r.user_id) ? false : seen.add(r.user_id)));
    const prox = proximoTurnoPorPaciente(ultimas.map((r) => r.user_id));
    return {
      preevaluaciones: ultimas.map((r) => ({
        ...preevaluacionDto(r), fecha: arCorta(r.created_at), paciente: pacienteDto(findById('users', r.user_id)),
        proximoTurno: prox[r.user_id] || null, tieneNotas: !!r.notas_privadas,
      })),
    };
  })],
  ['GET', '/api/salud/admin/preevaluaciones/:id', guard(({ params }) => {
    clinical(P.VER_PREEVALUACIONES);
    const r = findById('salud_preevaluacion', toInt(params.id));
    if (!r) return status(404, { error: 'No encontrada' });
    const prox = proximoTurnoPorPaciente([r.user_id]);
    return { preevaluacion: { ...preevaluacionDto(r), fecha: arCorta(r.created_at), paciente: pacienteDto(findById('users', r.user_id)), notas: r.notas_privadas, proximoTurno: prox[r.user_id] || null } };
  })],
  ['PATCH', '/api/salud/admin/preevaluaciones/:id', guard(({ params, body, }) => {
    const { user } = clinical(P.VER_PREEVALUACIONES);
    const r = findById('salud_preevaluacion', toInt(params.id));
    if (!r) return status(404, { error: 'No encontrada' });
    const patch = {};
    if ('notas' in (body || {})) patch.notas_privadas = cleanText(body.notas, 4000);
    if (body && body.estado === 'revisada' && r.estado === 'nueva') Object.assign(patch, { estado: 'revisada', revisada_por: user.id, revisada_at: nowIso() });
    touch(r, patch);
    return { preevaluacion: { ...preevaluacionDto(r), notas: r.notas_privadas } };
  })],
  ['GET', '/api/salud/admin/agenda', guard(({ query }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const base = isFecha(query.semana) ? query.semana : arToday();
    const lunes = lunesDe(base);
    const domingo = addDays(lunes, 6);
    ensureSlots(prof.id, lunes, domingo);
    const desde = ms(arToUtc(lunes));
    const hasta = ms(arToUtc(addDays(lunes, 7)));
    const dias = Array.from({ length: 7 }, (_, i) => ({ fecha: addDays(lunes, i), slots: [] }));
    slots().filter((s) => s.profesional_id === prof.id && ms(s.inicio) >= desde && ms(s.inicio) < hasta).sort((a, b) => ms(a.inicio) - ms(b.inicio)).forEach((s) => {
      const { fecha, hora } = arParts(s.inicio);
      const d = dias.find((x) => x.fecha === fecha);
      if (!d) return;
      const t = turnos().find((x) => x.slot_id === s.id);
      d.slots.push({
        id: s.id, hora, tipo: s.tipo, estado: s.estado, pasado: ms(s.inicio) < Date.now(),
        turno: t ? { id: t.id, estado: t.estado, paciente: pacienteDto(findById('users', t.paciente_id)), preevaluacionId: t.preevaluacion_id, link: t.link_video } : null,
      });
    });
    const proximos = turnos().filter((t) => t.profesional_id === prof.id && t.estado === 'confirmado' && ms(t.fin) > Date.now()).sort((a, b) => ms(a.inicio) - ms(b.inicio)).slice(0, 8);
    return {
      semana: { desde: lunes, hasta: domingo },
      dias,
      proximos: proximos.map((t) => ({ id: t.id, tipo: t.tipo, ...arParts(t.inicio), paciente: pacienteDto(findById('users', t.paciente_id)), preevaluacionId: t.preevaluacion_id, link: t.link_video, motivo: t.motivo })),
    };
  })],
  ['PATCH', '/api/salud/admin/slots/:id', guard(({ params, body }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const estado = body && body.estado;
    if (!['disponible', 'bloqueado'].includes(estado)) return status(400, { error: 'Estado inválido' });
    const s = slots().find((x) => x.id === toInt(params.id) && x.profesional_id === prof.id);
    if (!s) return status(404, { error: 'Horario no encontrado' });
    if (s.estado === 'reservado') return status(409, { error: 'Ese horario está reservado: cancelá o reprogramá el turno primero.' });
    touch(s, { estado });
    return { slot: { id: s.id, estado: s.estado } };
  })],
  ['PATCH', '/api/salud/admin/turnos/:id', guard(({ params, body }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const t = turnos().find((x) => x.id === toInt(params.id) && x.profesional_id === prof.id);
    if (!t) return status(404, { error: 'Turno no encontrado' });
    const b = body || {};
    const patch = {};
    if ('link' in b) {
      const v = cleanText(b.link, 500);
      if (v && !/^https:\/\//i.test(v)) return status(400, { error: 'El link tiene que empezar con https://' });
      patch.link_video = v;
    }
    if ('resumen' in b) patch.resumen = cleanText(b.resumen, 4000);
    if (['realizado', 'ausente'].includes(b.estado) && t.estado === 'confirmado') patch.estado = b.estado;
    touch(t, patch);
    return { turno: { id: t.id, estado: t.estado, link: t.link_video, resumen: t.resumen } };
  })],
  ['GET', '/api/salud/admin/presencial/disponibilidad', guard(() => {
    const prof = requireProfesional(clinical(P.REVISAR_ESTUDIOS, P.GESTIONAR_AGENDA));
    const hoy = arToday();
    ensureSlots(prof.id, hoy, addDays(hoy, 45));
    const min = Date.now() + MIN_ANTICIPACION_MIN * 60000;
    const list = slots().filter((s) => s.profesional_id === prof.id && s.tipo === 'presencial' && s.estado === 'disponible' && ms(s.inicio) >= min)
      .sort((a, b) => ms(a.inicio) - ms(b.inicio)).slice(0, 8);
    return { slots: list.map((s) => ({ slotId: s.id, ...arParts(s.inicio) })) };
  })],
  ['POST', '/api/salud/admin/turnos/presencial', guard(({ body }) => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const slotId = toInt(body && body.slotId);
    const pre = findById('salud_preevaluacion', toInt(body && body.preevaluacionId));
    const paciente = pre && findById('users', pre.user_id);
    if (!paciente) return status(404, { error: 'Paciente no encontrado' });
    if (!slotId) return status(400, { error: 'Elegí un horario.' });
    const slot = lockSlotDisponible(slotId, { tipo: 'presencial', profesionalId: prof.id });
    const ya = turnos().some((t) => t.paciente_id === pre.user_id && t.profesional_id === prof.id && t.tipo === 'presencial' && t.estado === 'confirmado' && ms(t.inicio) > Date.now());
    if (ya) throw httpError(409, 'Este paciente ya tiene una visita presencial agendada.', 'ALREADY_BOOKED');
    const t = insert('salud_turno', {
      slot_id: slot.id, profesional_id: prof.id, paciente_id: pre.user_id, preevaluacion_id: pre.id, tipo: 'presencial', inicio: slot.inicio, fin: slot.fin,
      motivo: 'Visita presencial', estado: 'confirmado', link_video: null, motivo_cancelacion: null, cancelado_por: null, cancelado_at: null,
      reprogramaciones: 0, resumen: null, origen: 'profesional', created_at: nowIso(), updated_at: nowIso(),
    });
    touch(slot, { estado: 'reservado' });
    const cuando = arLargo(t.inicio);
    mail(paciente, 'Te agendamos una visita presencial', `Hola ${nombre(paciente)}, la profesional te agendó una visita presencial para el ${cuando} (hora de Argentina)${prof.direccion_centro ? ` en ${prof.direccion_centro}` : ''}. Si no podés ir, reprogramala o cancelala desde “Mis turnos” hasta 24 h antes.`, '/mis-turnos');
    return status(201, { turno: { id: t.id, tipo: t.tipo, ...arParts(t.inicio) } });
  })],
  ['GET', '/api/salud/admin/pagos/reembolsos', guard(() => {
    const prof = requireProfesional(clinical(P.GESTIONAR_AGENDA));
    const rows = pagos().filter((p) => p.profesional_id === prof.id && p.estado === 'a_reembolsar').sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)));
    return {
      reembolsos: rows.map((p) => {
        const t = findById('salud_turno', p.turno_id);
        return { id: p.id, monto: Number(p.monto), moneda: p.moneda, mpPaymentId: p.mp_payment_id, detalle: p.detalle, paciente: pacienteDto(findById('users', p.paciente_id)), turno: t ? arParts(t.inicio) : null };
      }),
    };
  })],
  ['POST', '/api/salud/admin/pagos/:id/reembolsado', guard(({ params }) => {
    const c = clinical(P.GESTIONAR_AGENDA);
    const prof = requireProfesional(c);
    const p = pagos().find((x) => x.id === toInt(params.id) && x.profesional_id === prof.id);
    if (!p) return status(404, { error: 'Pago no encontrado' });
    if (p.estado !== 'a_reembolsar') return status(409, { error: 'Este pago no está pendiente de reembolso.' });
    touch(p, { estado: 'reembolsado', reembolsado_por: c.user.id, reembolsado_at: nowIso() });
    return { ok: true };
  })],
];

