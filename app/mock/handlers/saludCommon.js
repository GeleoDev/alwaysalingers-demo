/* Copia de server/utils/saludCommon.js (fechas en hora argentina, cuestionario, tipos). */
export const AR_TZ = 'America/Argentina/Buenos_Aires';
const AR_OFFSET_H = 3;

const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' + 'HH:mm' (hora Argentina) → Date UTC */
export function arToUtc(fecha, hora = '00:00') {
    const [y, m, d] = fecha.split('-').map(Number);
    const [hh, mm] = hora.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, d, hh + AR_OFFSET_H, mm));
}

/** Date UTC → { fecha, hora, dow } en hora Argentina */
export function arParts(date) {
    const t = new Date(new Date(date).getTime() - AR_OFFSET_H * 3600000);
    return {
        fecha: `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`,
        hora: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`,
        dow: t.getUTCDay(),
    };
}

/** Hoy en Argentina como 'YYYY-MM-DD' */
export const arToday = () => arParts(new Date()).fecha;

/** Suma días a 'YYYY-MM-DD' */
export function addDays(fecha, n) {
    const [y, m, d] = fecha.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export const isFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isHora = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "martes 3 de noviembre a las 09:30 h" */
export function arLargo(date) {
    const { fecha, hora, dow } = arParts(date);
    const [, m, d] = fecha.split('-').map(Number);
    return `${DIAS[dow]} ${d} de ${MESES[m - 1]} a las ${hora} h`;
}

/** dd/mm/aaaa en hora Argentina */
export function arCorta(date) {
    const [y, m, d] = arParts(date).fecha.split('-');
    return `${d}/${m}/${y}`;
}
/* ================= Cuestionario de preevaluación =================
 * Fijo y versionado (decisión 1: sin IA). Si cambia una pregunta, subí la versión:
 * las respuestas guardan el texto de cada pregunta, así el admin siempre las
 * interpreta bien aunque el cuestionario cambie después.
 */
export const CUESTIONARIO_VERSION = '2026-11';

export const PREGUNTAS = [
    { k: 'kinesiologia', label: 'Kinesiología', short: 'Kinesiólogo o fisioterapeuta', q: '¿Alguna vez realizaste tratamiento con un kinesiólogo o fisioterapeuta?', o: ['No', 'Sí, por cuello o postura', 'Sí, por mandíbula o ATM', 'Sí, por otro motivo'] },
    { k: 'fonoaudiologia', label: 'Fonoaudiología', short: 'Fonoaudiólogo o terapeuta del habla', q: '¿Consultaste alguna vez a un fonoaudiólogo o terapeuta del habla?', o: ['No', 'Sí, por dificultades del habla', 'Sí, por deglución o función lingual', 'Sí, por otro motivo'] },
    { k: 'deglucion', label: 'Deglución', short: 'Dificultad para tragar', q: '¿Tenés dificultad para tragar alimentos, líquidos o saliva?', o: ['No', 'Sí, ocasionalmente', 'Sí, frecuentemente'] },
    { k: 'lengua', label: 'Lengua', short: 'La lengua empuja los dientes', q: '¿Sentís que tu lengua empuja los dientes o se interpone al tragar?', o: ['No', 'Sí', 'No lo sé'] },
    { k: 'habla', label: 'Habla', short: 'Dificultad para pronunciar', q: '¿Tenés dificultades para pronunciar determinados sonidos o hablar claramente?', o: ['No', 'Sí', 'A veces'] },
    { k: 'respiracion', label: 'Respiración bucal', short: 'Respiración bucal', q: '¿Habitualmente respirás por la boca?', o: ['No', 'Sí, durante el día', 'Sí, al dormir', 'No lo sé'] },
    { k: 'masticacion', label: 'Masticación', short: 'Dificultad para masticar', q: '¿Tenés dificultad para masticar o utilizás preferentemente un lado de la boca?', o: ['No', 'Sí, por dolor', 'Sí, por dificultad para masticar', 'Sí, por costumbre'] },
    { k: 'postura', label: 'Postura cervical', short: 'Antecedentes de postura cervical', q: '¿Tenés antecedentes de tratamiento por postura cervical, dolor de cuello o problemas musculares?', o: ['No', 'Sí', 'No lo sé'] },
];

export const PREGUNTA_FINAL = '¿Hay algo más sobre tu respiración, habla, deglución o masticación que quieras contarnos?';

/** Una respuesta es "señal" si no es No / No lo sé. */
export const esSenal = (v) => !!v && v !== 'No' && v !== 'No lo sé';

/** Señales (labels) a partir de las respuestas guardadas. */
export function senalesDe(respuestas) {
    return (Array.isArray(respuestas) ? respuestas : [])
        .filter((r) => r && esSenal(r.respuesta))
        .map((r) => r.label || r.k);
}

/* ================= Consentimiento ================= */
export const CONSENTIMIENTO = {
    preevaluacion: {
        version: '2026-12',
        texto: 'Acepto que Always Aligners trate mis respuestas de la preevaluación, que son datos de salud (datos sensibles según la Ley 25.326), con el único fin de que la profesional las revise y prepare mi consulta. Puedo pedir acceso, corrección o eliminación de mis datos en cualquier momento.',
    },
    estudios: {
        version: '2026-12',
        texto: 'Acepto que Always Aligners guarde de forma privada y cifrada los estudios médicos que subo, con el único fin de que la profesional los revise.',
    },
};


/* ================= Tipos ================= */
export const TIPOS_RECETA = {
    orden_estudios: 'Orden de estudios',
    interconsulta: 'Interconsulta',
    receta_medica: 'Receta médica',
};

export const CONCLUSIONES = {
    apto: 'Apto para alineadores',
    apto_complementario: 'Apto con abordaje complementario',
    estudios_adicionales: 'Requiere estudios adicionales',
    derivar: 'Derivar a otro especialista',
};

/** Texto plano, recortado, sin caracteres de control. */
export function cleanText(v, max = 2000) {
    if (v == null) return null;
    const s = String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
    return s ? s.slice(0, max) : null;
}

export const toInt = (v) => {
    const n = Number.parseInt(v, 10);
    return Number.isInteger(n) && n > 0 ? n : null;
};
