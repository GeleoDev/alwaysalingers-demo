/**
 * Cliente de la API del módulo de salud (/api/salud).
 * La sesión va por cookie; installApiFetch agrega credentials y el token CSRF.
 */
import { buildApiUrl } from '../config/apiConfig.js';
import { getCsrfToken } from '../utils/apiSession.js';

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, body, { form } = {}) {
  const init = { method, headers: {} };
  if (form) {
    init.body = form;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(buildApiUrl(`/api/salud${path}`), init);
  } catch {
    throw new ApiError('No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status === 401 ? 'Tu sesión expiró. Volvé a ingresar.' : 'No se pudo completar la operación.';
    throw new ApiError(data.error || data.message || fallback, res.status, data.code);
  }
  return data;
}

const get = (p) => request('GET', p);
const post = (p, b) => request('POST', p, b ?? {});
const patch = (p, b) => request('PATCH', p, b);
const put = (p, b) => request('PUT', p, b);
const del = (p) => request('DELETE', p);

/** Subida con progreso real (XHR), para los estudios. */
function upload(path, form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', buildApiUrl(`/api/salud${path}`));
    xhr.withCredentials = true;
    const csrf = getCsrfToken();
    if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch { /* respuesta vacía */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(data.error || 'No se pudieron subir los archivos.', xhr.status, data.code));
    };
    xhr.onerror = () => reject(new ApiError('Se cortó la conexión durante la carga.', 0));
    xhr.send(form);
  });
}

export const estudioUrl = (id, { inline = false } = {}) => buildApiUrl(`/api/salud/estudios/${id}/archivo${inline ? '?inline=1' : ''}`);
export const turnoIcsUrl = (id) => buildApiUrl(`/api/salud/turnos/${id}/ics`);

export const saludApi = {
  // Públicas
  cuestionario: () => get('/cuestionario'),
  profesionales: () => get('/profesionales'),

  // Paciente
  enviarPreevaluacion: (payload) => post('/preevaluaciones', payload),
  miPreevaluacion: () => get('/preevaluaciones/mia'),
  disponibilidad: (params = {}) => get(`/turnos/disponibilidad?${new URLSearchParams(params)}`),
  reservarTurno: (slotId, motivo) => post('/turnos', { slotId, motivo }),
  misTurnos: () => get('/turnos/mios'),
  cancelarTurno: (id, motivo) => post(`/turnos/${id}/cancelar`, { motivo }),
  reprogramarTurno: (id, slotId) => post(`/turnos/${id}/reprogramar`, { slotId }),
  verificarPago: (id) => post(`/turnos/${id}/verificar-pago`),
  misRecetas: () => get('/recetas/mias'),
  miReceta: (codigo) => get(`/recetas/${encodeURIComponent(codigo)}`),
  subirEstudios: (codigo, files, onProgress) => {
    const form = new FormData();
    files.forEach((f) => form.append('archivos', f, f.name));
    form.append('consentimiento', 'true');
    return upload(`/recetas/${encodeURIComponent(codigo)}/estudios/upload`, form, onProgress);
  },

  // Profesional
  admin: {
    resumen: () => get('/admin/resumen'),
    config: () => get('/admin/config'),
    guardarConfig: (b) => put('/admin/config', b),
    configurarPin: (password, pinNuevo) => post('/admin/pin', { password, pinNuevo }),
    preevaluaciones: () => get('/admin/preevaluaciones'),
    preevaluacion: (id) => get(`/admin/preevaluaciones/${id}`),
    actualizarPreevaluacion: (id, b) => patch(`/admin/preevaluaciones/${id}`, b),
    agenda: (semana) => get(`/admin/agenda${semana ? `?semana=${semana}` : ''}`),
    actualizarSlot: (id, estado) => patch(`/admin/slots/${id}`, { estado }),
    actualizarTurno: (id, b) => patch(`/admin/turnos/${id}`, b),
    agendarPresencial: (preevaluacionId, slotId) => post('/admin/turnos/presencial', { preevaluacionId, slotId }),
    reembolsos: () => get('/admin/pagos/reembolsos'),
    marcarReembolsado: (id) => post(`/admin/pagos/${id}/reembolsado`),
    crearRegla: (b) => post('/admin/reglas', b),
    borrarRegla: (id) => del(`/admin/reglas/${id}`),
    presencialDisponible: () => get('/admin/presencial/disponibilidad'),
    recetas: () => get('/admin/recetas'),
    emitirReceta: (b) => post('/admin/recetas', b),
    revision: (codigo) => get(`/admin/recetas/${encodeURIComponent(codigo)}/estudios`),
    actualizarEstudio: (id, estado, motivo) => patch(`/admin/estudios/${id}`, { estado, motivo }),
    crearHallazgo: (archivoId, b) => post(`/admin/estudios/${archivoId}/hallazgos`, b),
    actualizarHallazgo: (id, texto) => patch(`/admin/hallazgos/${id}`, { texto }),
    borrarHallazgo: (id) => del(`/admin/hallazgos/${id}`),
    firmarInforme: (codigo, b) => post(`/admin/recetas/${encodeURIComponent(codigo)}/informe`, b),
  },
};
