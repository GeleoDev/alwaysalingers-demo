import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { hardNavigate } from '../../lib/router.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import AaIcon from '../../components/AaIcon/index.js';
const asistenteImg = 'assets/rework/asistente.jpg';
const draImg = 'assets/rework/dra-tarquini.jpg';
import { saludApi } from '../../services/saludApi.js';
import {
  MONTH_ES, DAY_ES, ymdOf, dateFromYmd, longDay, monAbbr, formatPrice, useProfesional,
} from '../../data/saludUi.js';



const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const fmtDate = (iso) => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

/** Solicitar turno (consulta virtual): agenda real y reserva transaccional en el server. */
const SolicitarTurnoPage = () => {
  const today = useMemo(() => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; }, []);
  const prof = useProfesional();
  const [preeval, setPreeval] = useState(undefined);
  const [preguntas, setPreguntas] = useState([]);
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [dias, setDias] = useState({});
  const [loadingDias, setLoadingDias] = useState(true);
  const [day, setDay] = useState(null);
  const [slot, setSlot] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [booked, setBooked] = useState([]);
  const [confirmed, setConfirmed] = useState(null);
  const [autoMonth, setAutoMonth] = useState(true);

  useEffect(() => {
    saludApi.miPreevaluacion().then(({ preevaluacion }) => setPreeval(preevaluacion)).catch(() => setPreeval(null));
    saludApi.cuestionario().then(({ preguntas: p }) => setPreguntas(p || [])).catch(() => {});
  }, []);

  const loadBooked = useCallback(() => {
    saludApi.misTurnos().then(({ proximos }) => setBooked((proximos || []).filter((t) => t.tipo === 'virtual'))).catch(() => {});
  }, []);
  useEffect(() => { loadBooked(); }, [loadBooked]);

  const loadDias = useCallback(async (v) => {
    setLoadingDias(true);
    try {
      const desde = ymdOf(new Date(v.getFullYear(), v.getMonth(), 1));
      const hasta = ymdOf(new Date(v.getFullYear(), v.getMonth() + 1, 0));
      const data = await saludApi.disponibilidad({ desde, hasta, tipo: 'virtual' });
      setDias(data.dias || {});
      return data.dias || {};
    } catch (err) {
      setError(err.message);
      setDias({});
      return {};
    } finally {
      setLoadingDias(false);
    }
  }, []);

  useEffect(() => {
    loadDias(view).then((d) => {
      // Si el mes actual ya no tiene horarios, pasamos solo una vez al siguiente.
      if (autoMonth && Object.keys(d).length === 0 && view.getMonth() === today.getMonth()) {
        setAutoMonth(false);
        setView(new Date(view.getFullYear(), view.getMonth() + 1, 1));
      }
    });
  }, [view, loadDias]); // eslint-disable-line react-hooks/exhaustive-deps

  const isAvail = (d) => d >= today && (dias[ymdOf(d)] || []).length > 0;

  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const offset = (new Date(view.getFullYear(), view.getMonth(), 1).getDay() + 6) % 7;
  const firstAvail = useMemo(() => {
    const keys = Object.keys(dias).sort();
    return keys.length ? dateFromYmd(keys[0]) : null;
  }, [dias]);

  const selDay = day && day.getMonth() === view.getMonth() ? day : firstAvail;
  const slots = selDay ? (dias[ymdOf(selDay)] || []) : [];
  const dayLong = selDay ? longDay(ymdOf(selDay)) : 'Sin días disponibles';
  const canPrev = view > new Date(today.getFullYear(), today.getMonth(), 1);

  const hasPre = !!preeval;
  const step = status === 'confirmed' ? 3 : (hasPre ? 2 : 1);
  const answerRows = (preeval?.respuestas || []).map((r, i) => ({ q: preguntas[i]?.short || r.label, v: r.respuesta || '—' }))
    .concat(hasPre ? [{ q: 'Comentario adicional', v: preeval.comentario || 'Sin comentarios' }] : []);
  const yaTieneTurno = booked.length > 0;
  const precio = prof?.precioConsulta != null ? formatPrice(prof.precioConsulta) : 'A confirmar';
  const sinPrecio = !!prof && prof.precioConsulta == null;
  const pendientePago = booked.find((b) => b.estado === 'pendiente_pago');
  const duracion = prof?.duracionVirtualMin || 30;

  const confirm = async () => {
    if (!slot) return;
    setStatus('confirming'); setError('');
    try {
      const { turno } = await saludApi.reservarTurno(slot.slotId, motivo);
      if (turno.pago?.url) {
        // Queda en "confirming" hasta que el navegador sale hacia Mercado Pago.
        hardNavigate(turno.pago.url);
        return;
      }
      setConfirmed(turno);
      setStatus('confirmed');
      setMotivo('');
      loadBooked();
    } catch (err) {
      setError(err.message);
      setStatus('idle');
      setSlot(null);
      loadDias(view);
    }
  };

  const reset = () => { setStatus('idle'); setSlot(null); setConfirmed(null); loadDias(view); };

  const cancelBooked = async (id) => {
    setError('');
    try {
      await saludApi.cancelarTurno(id, 'Cancelado desde Solicitar turno');
      reset();
      loadBooked();
    } catch (err) {
      setError(err.message);
    }
  };

  const stepCls = (n) => (n < step ? 'is-done' : (n === step ? 'is-current' : ''));
  const changeMonth = (delta) => { setView(new Date(view.getFullYear(), view.getMonth() + delta, 1)); setDay(null); setSlot(null); };

  if (preeval === undefined) {
    return (
      __html`<div class="aa-page st-page"${__attr("style", { minHeight: '50vh', display: 'grid', placeItems: 'center' })}><div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando…</div></div>`
    );
  }

  return (
    __html`<div class="aa-page st-page"><section class="aa-pagehead"><div class="aa-pagehead__inner aa-pagehead__row"><div class="st-head"><nav aria-label="Ruta" class="aa-crumbs">${__h(Link, {to: "/", children: __lazy(() => __html`Inicio`)})} <span aria-hidden="true">/</span> Turnos</nav><h1>Solicitar turno</h1><p>Consulta virtual por videollamada${prof ? ` con la ${prof.nombre}` : ''}.</p></div><ol aria-label="Pasos" class="st-steps">${['Preevaluación', 'Día y horario', 'Confirmación'].map((l, i) => (
              __html`<li${__attr("data-key", l)}${__attr("class", stepCls(i + 1))}${__attr("aria-current", step === i + 1 ? 'step' : undefined)}><span>${i + 1 < step ? __h(AaIcon, {name: "check", size: 12, strokeWidth: 3}) : i + 1}</span>${l}</li>`
            ))}</ol></div></section><main class="aa-main">${error && __html`<p role="alert" class="aa-mockbar st-error">${__h(AaIcon, {name: "alert", size: 16})}${error}</p>`}${!hasPre && (
          __html`<div class="st-locked aa-in"><img${__attr("src", asistenteImg)} alt=""><div class="st-locked__copy"><span class="aa-pill aa-pill--amber">${__h(AaIcon, {name: "lock", size: 16})}Paso previo necesario</span><h2>Para pedir un turno, primero completá tu preevaluación</h2><p>Son preguntas breves con nuestra asistente virtual. La doctora las revisa antes de tu consulta, así aprovechás mejor el turno.</p><div class="st-row">${__h(Link, {to: "/", state: { openPreeval: true }, className: "aa-btn aa-btn--primary", children: __lazy(() => __html`Hacer mi preevaluación`)})}${__h(Link, {to: "/", className: "aa-btn aa-btn--soft", children: __lazy(() => __html`Volver al inicio`)})}</div></div></div>`
        )}${hasPre && (
          __html`<div class="st-prebar"><span class="st-prebar__ok"><span class="st-prebar__ico">${__h(AaIcon, {name: "check", size: 16, strokeWidth: 3})}</span>Preevaluación completada el ${fmtDate(preeval.enviadaAt)} · enviada a la doctora</span><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("aria-expanded", showAnswers)}${__on("click", () => setShowAnswers((v) => !v))}>${showAnswers ? 'Ocultar mis respuestas' : 'Ver mis respuestas'}</button></div>${showAnswers && (
              __html`<div class="st-answers aa-in">${answerRows.map((a) => (
                  __html`<div${__attr("data-key", a.q)}><span>${a.q}</span><strong>${a.v}</strong></div>`
                ))}</div>`
            )}<div class="st-layout"><div class="st-left"><div class="aa-card"><div class="st-cal__head"><h2>1. Elegí el día</h2><div class="st-cal__nav"><button type="button" class="aa-iconbtn" aria-label="Mes anterior"${__attr("disabled", !canPrev || status === 'confirmed')}${__on("click", () => changeMonth(-1))}>${__h(AaIcon, {name: "chevronLeft", size: 16, strokeWidth: 2.2})}</button><span>${MONTH_ES[view.getMonth()].replace(/^./, (c) => c.toUpperCase())} ${view.getFullYear()}</span><button type="button" class="aa-iconbtn" aria-label="Mes siguiente"${__attr("disabled", status === 'confirmed')}${__on("click", () => changeMonth(1))}>${__h(AaIcon, {name: "chevronRight", size: 16, strokeWidth: 2.2})}</button></div></div><div class="st-cal__dow" aria-hidden="true">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => __html`<span${__attr("data-key", d)}>${d}</span>`)}</div><div class="st-cal__grid"${__attr("aria-busy", loadingDias)}>${Array.from({ length: offset }).map((_, i) => __html`<span${__attr("data-key", `b${i}`)}></span>`)}${Array.from({ length: daysInMonth }).map((_, i) => {
                      const d = new Date(view.getFullYear(), view.getMonth(), i + 1);
                      const avail = isAvail(d);
                      const sel = sameDay(d, selDay);
                      return (
                        __html`<button${__attr("data-key", i)} type="button"${__attr("class", `st-day ${sel ? 'is-sel' : ''} ${avail ? 'is-avail' : ''}`)}${__attr("disabled", !avail)}${__attr("aria-pressed", sel)}${__attr("aria-label", `${DAY_ES[d.getDay()]} ${i + 1} de ${MONTH_ES[d.getMonth()]}${avail ? '' : ', sin disponibilidad'}`)}${__on("click", () => { if (status !== 'confirmed') { setDay(d); setSlot(null); } })}>${i + 1}<span></span></button>`
                      );
                    })}</div><div class="st-cal__legend"><span><span class="st-dot st-dot--on"></span>Con horarios disponibles</span><span><span class="st-dot"></span>Sin disponibilidad</span></div></div><div class="aa-card st-slots"><div class="st-slots__head"><h2>2. Elegí el horario</h2><span>${dayLong} · hora de Argentina</span></div>${loadingDias && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Buscando horarios…</div>`}${!loadingDias && (slots.length ? (
                    __html`<div class="st-slots__grid">${slots.map((s, i) => (
                        __html`<button${__attr("data-key", s.slotId)} type="button" class="aa-choice aa-in"${__attr("style", { animationDelay: `${i * 40}ms` })}${__attr("aria-pressed", slot?.slotId === s.slotId)}${__on("click", () => { if (status !== 'confirmed') setSlot(s); })}>${s.hora}</button>`
                      ))}</div>`
                  ) : __html`<p class="st-muted">No hay horarios disponibles este mes. Probá con el mes siguiente.</p>`)}<label for="aa-motivo" class="aa-label">Motivo de consulta <span class="st-muted st-normal">(opcional)</span></label><textarea id="aa-motivo"${__attr("rows", 3)}${__attr("maxlength", 1000)} class="aa-textarea"${__attr("value", motivo)}${__on("change", (e) => setMotivo(e.target.value))} placeholder="Contale a la doctora qué te gustaría consultar…"></textarea></div></div><aside class="st-right"><div class="aa-card aa-card--flush"><div class="st-doc"><img${__attr("src", prof?.fotoUrl || draImg)}${__attr("alt", prof?.nombre || '')}><span><strong>${prof?.nombre || 'Profesional'}</strong><span>${prof?.especialidad || ''}</span></span></div>${status !== 'confirmed' ? (
                    __html`<div class="st-summary"><h2>3. Confirmá tu turno</h2><dl><div><dt>Modalidad</dt><dd>Videollamada · ${duracion} min</dd></div><div><dt>Día</dt><dd>${dayLong}</dd></div><div><dt>Horario</dt><dd${__attr("class", slot ? '' : 'st-muted')}>${slot ? `${slot.hora} h` : 'Sin elegir'}</dd></div><div><dt>Valor</dt><dd>${precio}</dd></div></dl>${status === 'confirming' ? (
                        __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Reservando y abriendo Mercado Pago…</div>`
                      ) : pendientePago ? (
                        __html`<p class="st-small">Tenés un horario reservado esperando el pago. Completalo o cancelalo desde ${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Mis turnos`)})}.</p>`
                      ) : yaTieneTurno ? (
                        __html`<p class="st-small">Ya tenés una consulta virtual agendada. Si necesitás otro horario, reprogramala desde ${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Mis turnos`)})}.</p>`
                      ) : sinPrecio ? (
                        __html`<p class="st-small">La doctora todavía no definió el valor de la consulta, así que por ahora no se pueden reservar turnos.</p>`
                      ) : (
                        __html`<button type="button" class="aa-btn aa-btn--primary aa-btn--lg aa-btn--block"${__attr("disabled", !slot)}${__on("click", confirm)}>${slot ? `Pagar ${precio} y reservar` : 'Elegí un horario para continuar'}</button>`
                      )}<p class="st-small">El pago es online con Mercado Pago. Te guardamos el horario 20 minutos para completarlo. Podés reprogramar o cancelar sin cargo hasta 24 h antes. El link de la videollamada aparece en Mis turnos antes de la consulta. Al pagar aceptás los ${__h(Link, {to: "/terminos#consultas", children: __lazy(() => __html`Términos y condiciones`)})}. No uses la consulta virtual para una urgencia.</p></div>`
                  ) : (
                    __html`<div class="st-done aa-in"><span class="st-done__ok aa-pop">${__h(AaIcon, {name: "check", size: 32, strokeWidth: 2.6, pathClassName: "aa-check"})}</span><h2>¡Turno confirmado!</h2><p>${confirmed ? `${longDay(confirmed.fecha)} a las ${confirmed.hora} h` : ''}. Te enviamos la confirmación por email.</p><div class="st-row st-row--center">${__h(Link, {to: "/mis-turnos", className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`${__h(AaIcon, {name: "calendar", size: 16})}Ver mis turnos`)})}</div></div>`
                  )}</div></aside></div><div class="aa-card st-mine" id="mis-turnos"><div class="st-mine__head"><h2>Mis turnos</h2>${__h(Link, {to: "/mis-turnos", children: __lazy(() => __html`Ver todos mis turnos →`)})}</div>${booked.length === 0 && __html`<p class="st-muted">Todavía no tenés turnos agendados.</p>`}${booked.map((b) => (
                __html`<div${__attr("data-key", b.id)} class="st-mine__row aa-in"><span class="aa-datechip"><span class="aa-datechip__mon">${monAbbr(b.fecha)}</span><span class="aa-datechip__day">${dateFromYmd(b.fecha).getDate()}</span></span><span class="st-mine__txt"><strong>${b.titulo} · ${b.hora} h</strong><span>${b.profesional?.nombre || ''} · ${b.lugar} · ${b.duracionMin} min</span></span>${b.estado === 'pendiente_pago'
                    ? __html`<span class="aa-pill aa-pill--amber">Pago pendiente</span>`
                    : __html`<span class="aa-pill aa-pill--green">Confirmado</span>`}<span class="st-row">${__h(Link, {to: "/mis-turnos", className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`${b.estado === 'pendiente_pago' ? 'Completar pago' : 'Reprogramar'}`)})}${b.modificable && __html`<button type="button" class="aa-btn aa-btn--danger aa-btn--sm"${__on("click", () => cancelBooked(b.id))}>Cancelar</button>`}</span></div>`
              ))}</div>`
        )}</main></div>`
  );
};

export default SolicitarTurnoPage;
