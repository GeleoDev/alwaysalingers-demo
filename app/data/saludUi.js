/**
 * Constantes y helpers de interfaz del módulo de salud.
 * Los datos (preguntas, profesional, turnos, recetas) vienen de la API: ver services/saludApi.js.
 */
import { useEffect, useState } from '../lib/runtime.js';
import { saludApi } from '../services/saludApi.js';

export const MONTH_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DAY_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Estudios e indicaciones frecuentes para el formulario de receta. */
export const RX_STUDIES = ['Radiografía panorámica', 'Telerradiografía de perfil', 'Tomografía cone beam (CBCT)', 'Fotografías clínicas', 'Escaneo intraoral digital', 'Evaluación fonoaudiológica', 'Evaluación kinesiológica'];
export const RX_TYPES = [
  { value: 'orden_estudios', label: 'Orden de estudios' },
  { value: 'interconsulta', label: 'Interconsulta' },
  { value: 'receta_medica', label: 'Receta médica' },
];

export const CONCLUSIONES = [
  { value: 'apto', label: 'Apto para alineadores', sub: 'Puede iniciar la planificación del tratamiento.' },
  { value: 'apto_complementario', label: 'Apto con abordaje complementario', sub: 'Iniciar junto con interconsultas sugeridas.' },
  { value: 'estudios_adicionales', label: 'Requiere estudios adicionales', sub: 'Se emitirá una nueva orden antes de avanzar.' },
  { value: 'derivar', label: 'Derivar a otro especialista', sub: 'Los alineadores no son la primera indicación.' },
];

export const isFlagAnswer = (v) => !!v && v !== 'No' && v !== 'No lo sé' && v !== '—';
export const initials = (n = '') => n.split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** 'YYYY-MM-DD' → Date local a mediodía (para mostrar día/mes sin corrimientos). */
export const dateFromYmd = (ymd) => {
  const [y, m, d] = String(ymd).split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ddmm = (ymd) => { const d = dateFromYmd(ymd); return `${d.getDate()}/${d.getMonth() + 1}`; };
export const longDay = (ymd) => { const d = dateFromYmd(ymd); return `${DAY_ES[d.getDay()]} ${d.getDate()} de ${MONTH_ES[d.getMonth()]}`; };
export const shortDay = (ymd) => { const d = dateFromYmd(ymd); return `${DAY_ES[d.getDay()].slice(0, 3)} ${d.getDate()}/${d.getMonth() + 1}`; };
export const monAbbr = (ymd) => MONTH_ES[dateFromYmd(ymd).getMonth()].slice(0, 3).toUpperCase();

/** Color de avatar estable a partir de un id. */
const AVATAR_COLORS = ['#1A5FC4', '#0E7490', '#7C3AED', '#B45309', '#BE185D', '#15803D', '#4338CA'];
export const avatarColor = (id) => AVATAR_COLORS[Math.abs(Number(id) || 0) % AVATAR_COLORS.length];

export const formatPrice = (n) => (n == null ? null : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n));

/** Placeholder cuando un dato de la profesional todavía no está cargado. */
export const orPending = (v, label) => v || `[${label} a confirmar]`;

let profesionalCache = null;

/** Profesional activa (hoy hay una sola). */
export function useProfesional() {
  const [prof, setProf] = useState(profesionalCache);
  useEffect(() => {
    if (profesionalCache) return undefined;
    let alive = true;
    saludApi.profesionales()
      .then(({ profesionales }) => {
        profesionalCache = profesionales?.[0] || null;
        if (alive) setProf(profesionalCache);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return prof;
}

/** Suma días a una fecha YYYY-MM-DD. */
export const addDaysYmd = (ymd, n) => { const d = dateFromYmd(ymd); d.setDate(d.getDate() + n); return ymdOf(d); };
