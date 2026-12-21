import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link, useSearchParams } from '../../lib/router.js';
import AaIcon from '../../components/AaIcon/index.js';
const draImg = 'assets/rework/dra-tarquini.jpg';
import { saludApi, turnoIcsUrl } from '../../services/saludApi.js';
import {
  DAY_ES, MONTH_ES, dateFromYmd, formatPrice, monAbbr, shortDay, ymdOf,
} from '../../data/saludUi.js';
import { FEATURES } from '../../config/features.js';



const REASONS = ['No puedo en ese horario', 'Ya no necesito la consulta', 'Otro motivo'];

const whenOf = (a) => { const d = dateFromYmd(a.fecha); return `${DAY_ES[d.getDay()]} ${d.getDate()} de ${MONTH_ES[d.getMonth()]} · ${a.hora} h`; };
const PAGO_LABEL = { a_reembolsar: 'Reembolso en gestión', reembolsado: 'Pago reembolsado' };
const dayNum = (a) => dateFromYmd(a.fecha).getDate();

const countdown = (a) => {
  const ms = new Date(a.inicio) - new Date();
  if (ms <= 0) return 'Ahora';
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  if (days > 0) return `${days} d ${hours} h`;
  return hours > 0 ? `${hours} h ${mins} min` : `${mins} min`;
};

/** Mis turnos del paciente: datos reales, con cancelar/reprogramar validados en el server. */
const MisTurnosPage = () => {
  const [data, setData] = useState({ proximos: [], anteriores: [], cancelados: [] });
  const [loading, setLoading] = useState(true);
  const [pendientesCarga, setPendientesCarga] = useState(0);
  const [tab, setTab] = useState('next');
  const [modal, setModal] = useState(null);
  const [target, setTarget] = useState(null);
  const [resDias, setResDias] = useState(null);
  const [resDay, setResDay] = useState(null);
  const [resSlot, setResSlot] = useState(null);
  const [reason, setReason] = useState(0);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [camTested, setCamTested] = useState(false);
  const [, setTick] = useState(0);
  const [params, setParams] = useSearchParams();
  const [verificando, setVerificando] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Refresca la cuenta regresiva y la habilitación del link cada 30 s.
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 30000); return () => clearInterval(t); }, []);

  const load = useCallback(async () => {
    try {
      setData(await saludApi.misTurnos());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!FEATURES.RECETAS) return;
    saludApi.misRecetas()
      .then(({ recetas }) => setPendientesCarga((recetas || []).filter((r) => r.requiereCarga && r.estado === 'pendiente').length))
      .catch(() => {});
  }, [load]);

  // Si el link aparece cerca del horario, recargamos para traerlo.
  useEffect(() => {
    const first = data.proximos[0];
    if (!first || first.link || first.tipo !== 'virtual') return undefined;
    const ms = new Date(first.inicio) - Date.now() - 15 * 60000;
    if (ms <= 0 || ms > 6 * 3600000) return undefined;
    const t = setTimeout(load, ms + 2000);
    return () => clearTimeout(t);
  }, [data.proximos, load]);

  const toastMsg = (text) => {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3500);
  };

  const verificarPago = useCallback(async (id) => {
    setVerificando(true); setError('');
    try {
      const { turno, rechazado } = await saludApi.verificarPago(id);
      await load(); // antes del mensaje: load limpia el error al terminar bien
      if (turno.estado === 'confirmado') toastMsg('¡Pago recibido! Tu turno está confirmado.');
      else if (rechazado) setError('Mercado Pago rechazó el pago. Podés intentar de nuevo con otro medio.');
      else if (turno.pago?.estado === 'a_reembolsar') setError('Recibimos tu pago, pero la reserva ya había vencido. Vamos a gestionar el reembolso.');
      else if (turno.estado === 'pendiente_pago') setError('Todavía no recibimos el pago. Si acabás de pagar, probá de nuevo en unos segundos.');
    } catch (err) {
      setError(err.message);
    } finally {
      setVerificando(false);
    }
  }, [load]);

  // Al volver de Mercado Pago (?pago=<turno>) se consulta el pago en el server; no se
  // confía en los datos que agrega Mercado Pago a la URL.
  const pagoParam = params.get('pago');
  useEffect(() => {
    if (!pagoParam) return;
    setParams({}, { replace: true });
    if (/^\d+$/.test(pagoParam)) verificarPago(pagoParam);
  }, [pagoParam, setParams, verificarPago]);

  const cancelarImpago = async (id) => {
    setVerificando(true); setError('');
    try {
      await saludApi.cancelarTurno(id, 'Cancelado antes de pagar');
      toastMsg('Liberamos el horario.');
    } catch (err) { await load(); setError(err.message); setVerificando(false); return; }
    await load();
    setVerificando(false);
  };

  const impagos = data.proximos.filter((t) => t.estado === 'pendiente_pago');
  const up = data.proximos.filter((t) => t.estado !== 'pendiente_pago');
  const first = up[0];
  const others = up.slice(1);

  const openRes = async (a) => {
    setModal('res'); setTarget(a); setResDay(null); setResSlot(null); setResDias(null); setModalError('');
    try {
      const hoy = new Date();
      const { dias } = await saludApi.disponibilidad({ desde: ymdOf(hoy), hasta: ymdOf(new Date(hoy.getTime() + 45 * 86400000)), tipo: a.tipo });
      // Solo días a más de 24 h y distintos del horario actual.
      const limite = ymdOf(new Date(Date.now() + 86400000));
      setResDias(Object.fromEntries(Object.entries(dias || {}).filter(([f]) => f > limite).slice(0, 8)));
    } catch (err) {
      setModalError(err.message);
      setResDias({});
    }
  };
  const openCancel = (a) => { setModal('cancel'); setTarget(a); setReason(0); setModalError(''); };
  const closeModal = () => { if (!busy) setModal(null); };

  const confirmRes = async () => {
    if (!resSlot) return;
    setBusy(true); setModalError('');
    try {
      const { turno } = await saludApi.reprogramarTurno(target.id, resSlot.slotId);
      setModal(null);
      toastMsg(`Turno reprogramado para el ${shortDay(turno.fecha).toLowerCase()} a las ${turno.hora} h`);
      load();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    setBusy(true); setModalError('');
    try {
      await saludApi.cancelarTurno(target.id, REASONS[reason]);
      setModal(null);
      toastMsg('Turno cancelado. Te enviamos la confirmación por email.');
      load();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const downloadIcs = async (a) => {
    try {
      const res = await fetch(turnoIcsUrl(a.id));
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `turno-always-aligners-${a.fecha}.ics`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toastMsg('Evento descargado: abrilo para sumarlo a tu calendario.');
    } catch {
      setError('No pudimos generar el evento del calendario.');
    }
  };

  const prep = useMemo(() => [
    { t: 'Preevaluación enviada', d: 'La doctora ya tiene tus respuestas.', done: true },
    pendientesCarga > 0
      ? { t: 'Subí tus estudios', d: 'La doctora los revisa antes de avanzar.', done: false, action: 'Subir', to: '/mis-recetas' }
      : null,
    { t: 'Probá tu cámara y micrófono', d: camTested ? 'Listo. Si algo falla, probá con otro navegador.' : 'Te lleva 30 segundos.', done: camTested, action: 'Probar', onClick: () => setCamTested(true) },
  ].filter(Boolean), [pendientesCarga, camTested]);

  const tabs = [['next', 'Próximos', data.proximos.length], ['past', 'Anteriores', data.anteriores.length], ['cancel', 'Cancelados', data.cancelados.length]];
  const live = !!first?.enCurso;

  return (
    __html`<div class="aa-page mt-page"><section class="aa-pagehead"><div class="aa-pagehead__inner"><nav aria-label="Ruta" class="aa-crumbs">${__h(Link, {to: "/", children: __lazy(() => __html`Inicio`)})} <span aria-hidden="true">/</span> Mi cuenta <span aria-hidden="true">/</span> Mis turnos</nav><div class="aa-pagehead__row"><div class="mt-head"><h1>Mis turnos</h1><p>Tus consultas virtuales y visitas presenciales con Always Aligners.</p></div>${__h(Link, {to: "/turnos", className: "aa-btn aa-btn--primary", children: __lazy(() => __html`${__h(AaIcon, {name: "plus"})}Solicitar nuevo turno`)})}</div><div role="tablist" aria-label="Filtrar turnos" class="aa-tabs">${tabs.map(([k, label, count]) => (
              __html`<button${__attr("data-key", k)} type="button" role="tab"${__attr("aria-selected", tab === k)} class="aa-tab"${__on("click", () => setTab(k))}>${label}<span class="aa-tab__count">${count}</span></button>`
            ))}</div></div></section><main class="aa-main">${error && __html`<p role="alert" class="aa-mockbar mt-error">${__h(AaIcon, {name: "alert", size: 16})}${error}</p>`}${loading && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando tus turnos…</div>`}${!loading && tab === 'next' && (
          __html`${impagos.map((t) => (
              __html`<div${__attr("data-key", t.id)} class="mt-other mt-unpaid aa-in"><span class="aa-datechip"><span class="aa-datechip__mon">${monAbbr(t.fecha)}</span><span class="aa-datechip__day">${dayNum(t)}</span></span><span class="mt-other__txt"><span class="mt-other__title"><strong>${t.titulo} · ${formatPrice(t.pago?.monto)}</strong><span class="aa-pill aa-pill--amber">Pago pendiente</span></span><span>${whenOf(t)} · ${t.duracionMin} min</span><span>${t.pago?.url && new Date(t.pago.venceAt) > new Date()
                    ? `Te guardamos este horario hasta las ${new Date(t.pago.venceAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} h.`
                    : 'Se venció el plazo para pagar: el horario se libera en unos minutos.'}</span></span><span class="mt-other__actions">${t.pago?.url && new Date(t.pago.venceAt) > new Date() && __html`<a${__attr("href", t.pago.url)} class="aa-btn aa-btn--primary aa-btn--sm">Pagar con Mercado Pago</a>`}<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("disabled", verificando)}${__on("click", () => verificarPago(t.id))}>${verificando ? 'Consultando…' : 'Ya pagué'}</button><button type="button" class="aa-btn aa-btn--danger aa-btn--sm"${__attr("disabled", verificando)}${__on("click", () => cancelarImpago(t.id))}>Cancelar</button></span></div>`
            ))}${first && (
              __html`<div class="mt-next aa-in"><div class="mt-next__main"><div class="mt-next__top"><span class="mt-next__eyebrow">Tu próxima consulta</span>${live
                      ? __html`<span class="aa-pill aa-pill--green"><span class="mt-live"></span>En curso · la doctora te espera</span>`
                      : __html`<span class="aa-pill aa-pill--green">Confirmado</span>`}</div><div class="mt-next__info"><span class="aa-datechip mt-next__chip"><span class="aa-datechip__mon">${monAbbr(first.fecha)}</span><span class="aa-datechip__day">${dayNum(first)}</span><span class="aa-datechip__wd">${DAY_ES[dateFromYmd(first.fecha).getDay()].slice(0, 3)}</span></span><span class="mt-next__txt"><strong>${first.titulo}</strong><span>${whenOf(first)} · ${first.duracionMin} min</span><span class="mt-next__doc"><img${__attr("src", draImg)} alt="">${first.profesional?.nombre} · ${first.lugar}</span></span><span class="mt-next__count"><span>Faltan</span><strong>${live ? 'Ahora' : countdown(first)}</strong></span></div><div class="mt-next__actions">${first.tipo === 'virtual' && (first.link ? (
                      __html`<a${__attr("href", first.link)} target="_blank" rel="noopener noreferrer"${__attr("class", `aa-btn aa-btn--primary aa-btn--lg ${live ? 'aa-pulse' : ''}`)}>${__h(AaIcon, {name: "video"})}Unirse a la videollamada</a>`
                    ) : (
                      __html`<span class="mt-next__join"><button type="button" class="aa-btn aa-btn--lg" disabled>${__h(AaIcon, {name: "video"})}Unirse a la videollamada</button><span>${first.linkPendiente ? 'La doctora va a cargar el link antes de la consulta' : 'Se habilita 15 minutos antes del turno'}</span></span>`
                    ))}<span class="mt-grow"></span><button type="button" class="aa-btn aa-btn--soft"${__on("click", () => downloadIcs(first))}>${__h(AaIcon, {name: "calendar", size: 16})}Agregar al calendario</button>${first.modificable && __html`<button type="button" class="aa-btn aa-btn--soft"${__on("click", () => openRes(first))}>Reprogramar</button>`}${first.modificable && __html`<button type="button" class="aa-btn aa-btn--danger"${__on("click", () => openCancel(first))}>Cancelar</button>`}</div>${!first.modificable && !live && __html`<p class="mt-muted mt-note">Faltan menos de 24 h: si necesitás cambiar el turno, escribinos.</p>`}</div><div class="mt-prep"><h2>Antes de tu consulta</h2>${prep.map((p) => (
                    __html`<div${__attr("data-key", p.t)} class="mt-prep__row">${p.done
                        ? __html`<span class="mt-prep__ok aa-pop">${__h(AaIcon, {name: "check", size: 14, strokeWidth: 3})}</span>`
                        : __html`<span class="mt-prep__todo"></span>`}<span class="mt-prep__txt"><strong${__attr("class", p.done ? 'is-done' : '')}>${p.t}</strong><span>${p.d}</span></span>${!p.done && p.to && __h(Link, {to: p.to, className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`${p.action}`)})}${!p.done && p.onClick && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", p.onClick)}>${p.action}</button>`}</div>`
                  ))}</div></div>`
            )}${others.map((o) => (
              __html`<div${__attr("data-key", o.id)} class="mt-other aa-in"><span class="aa-datechip"><span class="aa-datechip__mon">${monAbbr(o.fecha)}</span><span class="aa-datechip__day">${dayNum(o)}</span></span><span class="mt-other__txt"><span class="mt-other__title"><strong>${o.titulo}</strong><span${__attr("class", `aa-pill ${o.tipo === 'virtual' ? 'aa-pill--blue' : 'mt-pill--teal'}`)}>${o.tipo === 'virtual' ? 'Virtual' : 'Presencial'}</span></span><span>${whenOf(o)} · ${o.duracionMin} min</span><span class="mt-other__place">${__h(AaIcon, {name: "pin", size: 16})}${o.lugar}</span></span><span class="mt-other__actions">${o.tipo !== 'virtual' && __html`<a${__attr("href", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.lugar)}`)} target="_blank" rel="noopener noreferrer" class="aa-btn aa-btn--soft aa-btn--sm">Cómo llegar</a>`}<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => downloadIcs(o))}>Calendario</button>${o.modificable && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => openRes(o))}>Reprogramar</button>`}${o.modificable && __html`<button type="button" class="aa-btn aa-btn--danger aa-btn--sm"${__on("click", () => openCancel(o))}>Cancelar</button>`}</span></div>`
            ))}${!first && impagos.length === 0 && (
              __html`<div class="mt-empty aa-in"><span class="mt-empty__ico">${__h(AaIcon, {name: "calendar", size: 28})}</span><strong>No tenés turnos próximos</strong><span>Cuando agendes una consulta, la vas a ver acá.</span>${__h(Link, {to: "/turnos", className: "aa-btn aa-btn--primary", children: __lazy(() => __html`Solicitar turno`)})}</div>`
            )}`
        )}${!loading && tab === 'past' && (data.anteriores.length === 0
          ? __html`<p class="mt-muted">Todavía no tenés consultas realizadas.</p>`
          : data.anteriores.map((pa) => (
            __html`<div${__attr("data-key", pa.id)} class="mt-past aa-in"><div class="mt-past__top"><span class="aa-datechip"><span class="aa-datechip__mon">${monAbbr(pa.fecha)}</span><span class="aa-datechip__day">${dayNum(pa)}</span></span><span class="mt-other__txt"><strong>${pa.titulo}</strong><span>${whenOf(pa)} · ${pa.profesional?.nombre}</span></span><span class="aa-pill aa-pill--gray">${pa.estado === 'ausente' ? 'Ausente' : 'Realizada'}</span></div><div class="mt-past__summary"><span>Resumen de la doctora</span><p>${pa.resumen || 'La doctora todavía no cargó el resumen de esta consulta.'}</p></div><div class="aa-actions">${FEATURES.RECETAS && pa.recetas > 0 && __h(Link, {to: "/mis-recetas", className: "aa-btn aa-btn--primary aa-btn--sm", children: __lazy(() => __html`${__h(AaIcon, {name: "doc", size: 16})}Ver recetas emitidas (${pa.recetas})`)})}${__h(Link, {to: "/turnos", className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`Ver mi preevaluación`)})}</div></div>`
          )))}${!loading && tab === 'cancel' && (
          data.cancelados.length === 0
            ? __html`<p class="mt-muted">No tenés turnos cancelados.</p>`
            : data.cancelados.map((c) => (
              __html`<div${__attr("data-key", c.id)} class="mt-cancel aa-in"><span class="mt-other__txt"><strong>${c.titulo} · ${whenOf(c)}</strong><span>Motivo: ${c.motivoCancelacion || '—'}</span>${PAGO_LABEL[c.pago?.estado] && __html`<span>${PAGO_LABEL[c.pago.estado]} · ${formatPrice(c.pago.monto)}</span>`}</span><span class="aa-pill aa-pill--gray">Cancelado</span>${__h(Link, {to: "/turnos", className: "mt-cancel__link", children: __lazy(() => __html`Volver a agendar →`)})}</div>`
            ))
        )}</main>${modal === 'res' && target && (
        __html`<div class="aa-scrim"${__on("click", closeModal)}><div role="dialog" aria-modal="true" aria-label="Reprogramar turno" class="aa-modal"${__on("click", (e) => e.stopPropagation())}><div class="aa-modal__head"><span><p class="aa-modal__title">Reprogramar turno</p><span class="mt-muted">Actual: ${whenOf(target)}</span></span><button type="button" class="aa-iconbtn"${__on("click", closeModal)} aria-label="Cerrar">${__h(AaIcon, {name: "close", size: 16})}</button></div>${!resDias && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Buscando horarios…</div>`}${resDias && (
              __html`<span class="aa-label">Nuevo día</span><div class="mt-chips">${Object.keys(resDias).length === 0 && __html`<span class="mt-muted">No hay horarios libres en las próximas semanas.</span>`}${Object.keys(resDias).map((f) => (
                    __html`<button${__attr("data-key", f)} type="button" class="aa-choice"${__attr("aria-pressed", resDay === f)}${__on("click", () => { setResDay(f); setResSlot(null); })}>${shortDay(f)}</button>`
                  ))}</div><span class="aa-label">Horario</span><div class="mt-chips">${resDay ? resDias[resDay].map((s, i) => (
                    __html`<button${__attr("data-key", s.slotId)} type="button" class="aa-choice aa-in"${__attr("style", { animationDelay: `${i * 40}ms` })}${__attr("aria-pressed", resSlot?.slotId === s.slotId)}${__on("click", () => setResSlot(s))}>${s.hora}</button>`
                  )) : __html`<span class="mt-muted">Elegí un día para ver los horarios.</span>`}</div>`
            )}${modalError && __html`<p role="alert" class="mt-modal__error">${modalError}</p>`}<div class="mt-modal__actions"><button type="button" class="aa-btn aa-btn--soft"${__on("click", closeModal)}>Volver</button><button type="button" class="aa-btn aa-btn--primary"${__attr("disabled", !resSlot || busy)}${__on("click", confirmRes)}>${busy ? 'Guardando…' : 'Confirmar nuevo horario'}</button></div></div></div>`
      )}${modal === 'cancel' && target && (
        __html`<div class="aa-scrim"${__on("click", closeModal)}><div role="dialog" aria-modal="true" aria-label="Cancelar turno" class="aa-modal"${__on("click", (e) => e.stopPropagation())}><span class="mt-cancel__ico">${__h(AaIcon, {name: "alert", size: 24})}</span><p class="aa-modal__title">¿Cancelar este turno?</p><span class="mt-muted">${target.titulo} · ${whenOf(target)}. Como faltan más de 24 h, la cancelación es sin cargo.${target.pago?.estado === 'aprobado' ? ` Vamos a gestionar el reembolso de ${formatPrice(target.pago.monto)}.` : ''}</span><span class="aa-label">Motivo</span><div role="radiogroup" aria-label="Motivo de cancelación" class="mt-reasons">${REASONS.map((label, i) => (
                __html`<button${__attr("data-key", label)} type="button" role="radio"${__attr("aria-checked", reason === i)}${__attr("class", `mt-reason ${reason === i ? 'is-on' : ''}`)}${__on("click", () => setReason(i))}><span></span>${label}</button>`
              ))}</div>${modalError && __html`<p role="alert" class="mt-modal__error">${modalError}</p>`}<div class="mt-modal__actions"><button type="button" class="aa-btn aa-btn--soft"${__on("click", closeModal)}>Mantener turno</button><button type="button" class="aa-btn mt-btn-danger"${__attr("disabled", busy)}${__on("click", confirmCancel)}>${busy ? 'Cancelando…' : 'Sí, cancelar'}</button></div></div></div>`
      )}${toast && (
        __html`<div role="status" class="aa-toast"><span class="aa-toast__ok">${__h(AaIcon, {name: "check", size: 14, strokeWidth: 3})}</span><span>${toast}</span></div>`
      )}</div>`
  );
};

export default MisTurnosPage;
