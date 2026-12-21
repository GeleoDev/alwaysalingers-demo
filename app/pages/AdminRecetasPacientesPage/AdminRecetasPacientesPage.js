import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import { AdminNotificationsProvider } from '../../components/AdminNotifications/index.js';
import AaIcon from '../../components/AaIcon/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { PERMISSION_IDS } from '../../utils/permissions.js';
import { saludApi } from '../../services/saludApi.js';
import {
  DAY_ES, MONTH_ES, RX_STUDIES, RX_TYPES, addDaysYmd, avatarColor, dateFromYmd, initials, formatPrice, isFlagAnswer, shortDay,
} from '../../data/saludUi.js';
import { FEATURES } from '../../config/features.js';




const ST = {
  nueva: { label: 'Nueva', cls: 'aa-pill--blue' },
  revisada: { label: 'Revisada', cls: 'aa-pill--green' },
  con_receta: FEATURES.RECETAS ? { label: 'Con receta', cls: 'aa-pill--purple' } : { label: 'Revisada', cls: 'aa-pill--green' },
};
const RXST = {
  pendiente: { label: 'Estudios pendientes', cls: 'aa-pill--amber' },
  cargada: { label: 'Estudios cargados', cls: 'aa-pill--blue' },
  completada: { label: 'Completada', cls: 'aa-pill--green' },
};
const SLOT_KIND = { reservado: 'b', disponible: 'a', bloqueado: 'x' };
const DIAS_REGLA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const CLINICAL_GUARD = { clinical: PERMISSION_IDS.PANEL_SALUD };

const weekLabel = (desde, hasta) => {
  const a = dateFromYmd(desde); const b = dateFromYmd(hasta);
  return a.getMonth() === b.getMonth()
    ? `Semana del ${a.getDate()} al ${b.getDate()} de ${MONTH_ES[b.getMonth()]}`
    : `Semana del ${a.getDate()} de ${MONTH_ES[a.getMonth()]} al ${b.getDate()} de ${MONTH_ES[b.getMonth()]}`;
};

/** Admin · Recetas pacientes: preevaluaciones, agenda y recetas reales (solo rol con permiso clínico). */
const AdminRecetasPacientesInner = () => {
  useAdminGuard(CLINICAL_GUARD);
  const navigate = useNavigate();

  const [tab, setTab] = useState('eval');
  const [resumen, setResumen] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const toastMsg = (t) => { setToast(t); timers.current.push(setTimeout(() => setToast(''), 3500)); };

  // Evaluaciones
  const [evals, setEvals] = useState(null);
  const [selId, setSelId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notas, setNotas] = useState('');
  const [savingNotas, setSavingNotas] = useState(false);
  const [q, setQ] = useState('');
  const [evalFilter, setEvalFilter] = useState('all');

  // Agenda
  const [semana, setSemana] = useState(null);
  const [agenda, setAgenda] = useState(null);
  const [editing, setEditing] = useState(false);
  const [turnoModal, setTurnoModal] = useState(null);

  // Recetas
  const [rx, setRx] = useState(null);
  const [formPatient, setFormPatient] = useState('');
  const [formType, setFormType] = useState(RX_TYPES[0].value);
  const [studies, setStudies] = useState([]);
  const [extra, setExtra] = useState('');
  const [dx, setDx] = useState('');
  const [indic, setIndic] = useState('');
  const [pin, setPin] = useState('');
  const [signing, setSigning] = useState(false);
  const [formError, setFormError] = useState('');
  const [flashCode, setFlashCode] = useState('');

  // Modales de configuración
  const [pinModal, setPinModal] = useState(false);
  const [configModal, setConfigModal] = useState(false);
  const [precioModal, setPrecioModal] = useState(false);
  const [presencialFor, setPresencialFor] = useState(null);
  const [reembolsos, setReembolsos] = useState([]);

  const handleSidebarNavigate = useCallback((item) => {
    navigate(item.eventKey === 'dashboard' ? '/admin' : item.path);
  }, [navigate]);

  const loadResumen = useCallback(() => saludApi.admin.resumen().then(setResumen).catch(() => {}), []);
  const loadConfig = useCallback(() => saludApi.admin.config().then(setConfig).catch((e) => setError(e.message)), []);
  const loadEvals = useCallback(async () => {
    try {
      const { preevaluaciones } = await saludApi.admin.preevaluaciones();
      setEvals(preevaluaciones);
      setSelId((id) => id ?? preevaluaciones[0]?.id ?? null);
    } catch (e) { setError(e.message); setEvals([]); }
  }, []);
  const loadAgenda = useCallback(async (s) => {
    try { setAgenda(await saludApi.admin.agenda(s)); } catch (e) { setError(e.message); }
  }, []);
  const loadReembolsos = useCallback(() => saludApi.admin.reembolsos().then((d) => setReembolsos(d.reembolsos)).catch(() => {}), []);
  const loadRx = useCallback(async () => {
    if (!FEATURES.RECETAS) return;
    try { setRx((await saludApi.admin.recetas()).recetas); } catch (e) { setError(e.message); setRx([]); }
  }, []);

  useEffect(() => { loadResumen(); loadConfig(); loadEvals(); loadRx(); loadReembolsos(); }, [loadResumen, loadConfig, loadEvals, loadRx, loadReembolsos]);
  useEffect(() => { loadAgenda(semana); }, [semana, loadAgenda]);

  useEffect(() => {
    if (!selId) { setDetail(null); return undefined; }
    let alive = true;
    setDetail(null);
    saludApi.admin.preevaluacion(selId)
      .then(({ preevaluacion }) => { if (alive) { setDetail(preevaluacion); setNotas(preevaluacion.notas || ''); } })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [selId]);

  const patchEval = (id, changes) => setEvals((list) => (list || []).map((x) => (x.id === id ? { ...x, ...changes } : x)));

  const saveNotas = async (marcar) => {
    if (!detail) return;
    setSavingNotas(true);
    try {
      const body = { notas };
      if (marcar) body.estado = 'revisada';
      const { preevaluacion } = await saludApi.admin.actualizarPreevaluacion(detail.id, body);
      setDetail((d) => ({ ...d, estado: preevaluacion.estado, notas: preevaluacion.notas }));
      patchEval(detail.id, { estado: preevaluacion.estado, tieneNotas: !!preevaluacion.notas });
      if (marcar) loadResumen();
      toastMsg(marcar ? 'Evaluación marcada como revisada' : 'Notas guardadas');
    } catch (e) { setError(e.message); } finally { setSavingNotas(false); }
  };

  const toggleSlot = async (slot, fecha) => {
    if (slot.turno) { setTurnoModal({ ...slot.turno, fecha, hora: slot.hora, tipo: slot.tipo }); return; }
    if (!editing || slot.pasado) return;
    const estado = slot.estado === 'disponible' ? 'bloqueado' : 'disponible';
    setAgenda((a) => ({ ...a, dias: a.dias.map((d) => ({ ...d, slots: d.slots.map((s) => (s.id === slot.id ? { ...s, estado } : s)) })) }));
    try { await saludApi.admin.actualizarSlot(slot.id, estado); } catch (e) { setError(e.message); loadAgenda(semana); }
  };

  const marcarReembolsado = async (id) => {
    try {
      await saludApi.admin.marcarReembolsado(id);
      setReembolsos((l) => l.filter((x) => x.id !== id));
      toastMsg('Reembolso registrado');
    } catch (e) { setError(e.message); loadReembolsos(); }
  };

  const openEval = (preevaluacionId, pacienteId) => {
    const target = evals?.find((x) => x.id === preevaluacionId) || evals?.find((x) => x.paciente?.id === pacienteId);
    setTab('eval');
    if (target) setSelId(target.id);
  };

  const pacientes = useMemo(() => (evals || []).map((e) => e.paciente).filter(Boolean), [evals]);
  const formEval = (evals || []).find((e) => String(e.paciente?.id) === formPatient);
  const pinOk = /^\d{4,6}$/.test(pin);
  const items = studies.concat(extra.trim() ? [extra.trim()] : []);
  const anyItem = items.length > 0;
  const pinConfigurado = !!config?.profesional?.pinConfigurado;
  const cantSign = !(formPatient && pinOk && anyItem && pinConfigurado);
  let signLabel = 'Firmar y enviar al paciente';
  if (!pinConfigurado) signLabel = 'Configurá tu PIN de firma primero';
  else if (!formPatient) signLabel = 'Elegí un paciente';
  else if (!anyItem) signLabel = 'Agregá al menos un estudio o indicación';
  else if (!pinOk) signLabel = 'Ingresá tu PIN para firmar';

  const submitRx = async (e) => {
    e.preventDefault();
    if (cantSign) return;
    setSigning(true); setFormError('');
    try {
      const { receta } = await saludApi.admin.emitirReceta({
        pacienteId: Number(formPatient), tipo: formType, items, diagnostico: dx, indicaciones: indic, pin,
      });
      setRx((list) => [{ ...receta, requiereCarga: receta.estado !== 'completada' }].concat(list || []));
      if (formEval) patchEval(formEval.id, { estado: 'con_receta' });
      setPin(''); setStudies([]); setExtra(''); setDx(''); setIndic(''); setFlashCode(receta.codigo);
      loadResumen();
      toastMsg(`Receta ${receta.codigo} firmada y enviada a ${receta.paciente?.nombre || 'el paciente'}`);
    } catch (err) {
      setFormError(err.message);
      if (err.code === 'PIN_INVALID' || err.code === 'PIN_LOCKED') setPin('');
    } finally { setSigning(false); }
  };

  const startRxFor = (pacienteId) => {
    setTab('rx'); setFormPatient(String(pacienteId)); setStudies([]); setFormError('');
  };

  const ql = q.trim().toLowerCase();
  const rows = (evals || []).filter((e) => (!ql || `${e.paciente?.nombre} ${e.paciente?.email}`.toLowerCase().includes(ql))
    && (evalFilter === 'all' || (evalFilter === 'new' ? e.estado === 'nueva' : e.estado !== 'nueva')));
  const newCount = (evals || []).filter((e) => e.estado === 'nueva').length;

  const kpis = [
    { label: 'Evaluaciones sin revisar', value: resumen?.evaluacionesSinRevisar ?? '—', icon: 'doc' },
    { label: 'Turnos esta semana', value: resumen?.turnosSemana ?? '—', icon: 'calendar' },
    ...(FEATURES.RECETAS ? [
      { label: 'Estudios para revisar', value: resumen?.estudiosParaRevisar ?? '—', icon: 'eye' },
      { label: 'Recetas emitidas', value: resumen?.recetasEmitidas ?? '—', icon: 'signature' },
    ] : [
      { label: 'Precio de la consulta', value: config ? (formatPrice(config.profesional?.precioConsulta) || 'Sin definir') : '—', icon: 'doc' },
      { label: 'Reembolsos pendientes', value: reembolsos.length, icon: 'alert' },
    ]),
  ];

  const prof = config?.profesional;
  const visibleDays = agenda ? agenda.dias.filter((d, i) => i < 5 || d.slots.length > 0) : [];

  if (config && !prof) {
    return (
      __html`<div class="admin-page arp-page">${__h(AdminSidebar, {activeKey: "recetas-pacientes", onNavigate: handleSidebarNavigate})}<div class="admin-content arp-content"><div class="aa-card arp-pad"><h1>Pacientes y turnos</h1><p class="arp-muted">Tu cuenta tiene el permiso clínico pero todavía no tiene un perfil profesional. Pedile al administrador que lo cree con el script <code>salud-profesional.js</code>.</p></div></div></div>`
    );
  }

  return (
    __html`<div class="admin-page arp-page">${__h(AdminSidebar, {activeKey: "recetas-pacientes", onNavigate: handleSidebarNavigate})}<div class="admin-content arp-content"><div class="arp-hero"><div><h1>Pacientes y turnos</h1><p>${FEATURES.RECETAS ? 'Evaluaciones preliminares, turnos y recetas de tus pacientes.' : 'Evaluaciones preliminares, agenda y cobro de tus consultas.'}</p></div>${FEATURES.RECETAS
            ? __html`<button type="button" class="aa-btn aa-btn--primary"${__on("click", () => setTab('rx'))}>${__h(AaIcon, {name: "plus"})}Nueva receta</button>`
            : __html`<button type="button" class="aa-btn aa-btn--primary"${__attr("disabled", !config)}${__on("click", () => setPrecioModal(true))}>${__h(AaIcon, {name: "edit"})}Precio de la consulta</button>`}</div>${error && (
          __html`<p role="alert" class="aa-mockbar arp-error">${__h(AaIcon, {name: "alert", size: 16})}${error}<button type="button" class="aa-linkbtn arp-error__close"${__on("click", () => setError(''))}>Cerrar</button></p>`
        )}${config && prof.precioConsulta == null && (
          __html`<p class="aa-mockbar">${__h(AaIcon, {name: "alert", size: 16})}Todavía no definiste el precio de la consulta virtual: hasta entonces los pacientes no pueden reservar.<button type="button" class="aa-linkbtn"${__on("click", () => setPrecioModal(true))}>Definir precio</button></p>`
        )}${FEATURES.RECETAS && config && !pinConfigurado && (
          __html`<p class="aa-mockbar">${__h(AaIcon, {name: "alert", size: 16})}Todavía no configuraste tu PIN de firma: lo necesitás para emitir recetas.<button type="button" class="aa-linkbtn"${__on("click", () => setPinModal(true))}>Configurar PIN</button></p>`
        )}<div class="arp-kpis">${kpis.map((k) => (
            __html`<div${__attr("data-key", k.label)} class="arp-kpi"><span class="arp-kpi__ico">${__h(AaIcon, {name: k.icon, size: 20})}</span><span class="arp-kpi__label">${k.label}</span><span class="arp-kpi__value">${k.value}</span></div>`
          ))}</div><div role="tablist" aria-label="Secciones" class="aa-tabs arp-tabs">${[['eval', 'Evaluaciones preliminares', newCount], ['turnos', 'Agenda de turnos', 0]].concat(FEATURES.RECETAS ? [['rx', 'Recetas', 0]] : []).map(([k, label, c]) => (
            __html`<button${__attr("data-key", k)} type="button" role="tab"${__attr("aria-selected", tab === k)} class="aa-tab"${__on("click", () => setTab(k))}>${label}${c > 0 && __html`<span class="aa-tab__count">${c}</span>`}</button>`
          ))}</div>${tab === 'eval' && (
          __html`<div class="arp-grid aa-in"><div class="aa-card arp-table-card"><div class="arp-tools"><span class="arp-search">${__h(AaIcon, {name: "search", size: 18})}<label for="arp-search" class="aa-sr">Buscar paciente</label><input id="arp-search" type="search"${__attr("value", q)}${__on("change", (e) => setQ(e.target.value))} placeholder="Buscar paciente…"></span><span class="aa-actions">${[['all', 'Todas'], ['new', 'Nuevas'], ['rev', 'Revisadas']].map(([k, label]) => (
                    __html`<button${__attr("data-key", k)} type="button" class="aa-choice arp-filter"${__attr("aria-pressed", evalFilter === k)}${__on("click", () => setEvalFilter(k))}>${label}</button>`
                  ))}</span></div><div role="table" aria-label="Evaluaciones preliminares" class="arp-table"><div role="row" class="arp-tr arp-tr--head"><span role="columnheader">Paciente</span><span role="columnheader">Fecha</span><span role="columnheader">Señales</span><span role="columnheader">Estado</span></div>${!evals && __html`<div role="status" class="aa-status-busy arp-pad"><span class="aa-spinner"></span>Cargando…</div>`}${rows.map((e) => {
                  const fl = e.senales || [];
                  const st = ST[e.estado] || ST.nueva;
                  return (
                    __html`<button${__attr("data-key", e.id)} type="button" role="row"${__attr("aria-selected", selId === e.id)}${__attr("class", `arp-tr ${selId === e.id ? 'is-sel' : ''}`)}${__on("click", () => setSelId(e.id))}><span role="cell" class="arp-who"><span class="aa-avatar"${__attr("style", { background: avatarColor(e.paciente?.id) })}>${initials(e.paciente?.nombre)}</span><span><strong>${e.paciente?.nombre || 'Paciente'}</strong><span>${e.paciente?.email}</span></span></span><span role="cell" class="arp-date">${e.fecha}</span><span role="cell" class="arp-flags">${fl.slice(0, 2).concat(fl.length > 2 ? [`+${fl.length - 2}`] : []).map((f) => __html`<span${__attr("data-key", f)} class="arp-flag">${f}</span>`)}${fl.length === 0 && __html`<span class="arp-noflag">Sin señales</span>`}</span><span role="cell"><span${__attr("class", `aa-pill ${st.cls}`)}>${st.label}</span></span></button>`
                  );
                })}${evals && rows.length === 0 && __html`<p class="arp-muted arp-pad">${evals.length ? 'No hay pacientes que coincidan.' : 'Todavía no hay preevaluaciones.'}</p>`}</div></div><aside${__attr("data-key", selId || 'none')} class="aa-card arp-detail aa-in">${!selId && __html`<p class="arp-muted">Elegí una evaluación para ver las respuestas.</p>`}${selId && !detail && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando evaluación…</div>`}${detail && (
                __html`<div class="arp-detail__head"><span class="aa-avatar arp-detail__av"${__attr("style", { background: avatarColor(detail.paciente?.id) })}>${initials(detail.paciente?.nombre)}</span><span class="arp-detail__who"><strong>${detail.paciente?.nombre}</strong><span>Preevaluación del ${detail.fecha} · ${detail.proximoTurno ? `Turno ${shortDay(detail.proximoTurno.fecha)} ${detail.proximoTurno.hora} h` : 'Sin turno'}</span></span><span${__attr("class", `aa-pill ${(ST[detail.estado] || ST.nueva).cls}`)}>${(ST[detail.estado] || ST.nueva).label}</span></div><div class="arp-answers">${(detail.respuestas || []).map((r) => (
                      __html`<div${__attr("data-key", r.k)}${__attr("class", `arp-answer ${isFlagAnswer(r.respuesta) ? 'is-flag' : ''} ${r.respuesta === 'No lo sé' ? 'is-unsure' : ''}`)}${__attr("title", r.pregunta)}><span>${r.label}</span><strong>${r.respuesta}</strong></div>`
                    ))}${detail.comentario && (
                      __html`<div class="arp-answer arp-answer--comment"><span>Comentario del paciente</span><strong>${detail.comentario}</strong></div>`
                    )}</div><label for="arp-notes" class="aa-label">Notas clínicas (privadas)</label><textarea id="arp-notes"${__attr("rows", 3)} class="aa-textarea"${__attr("value", notas)}${__attr("maxlength", 4000)}${__on("change", (e) => setNotas(e.target.value))} placeholder="Agregá observaciones para la consulta…"></textarea><div class="arp-detail__actions">${detail.estado === 'nueva'
                      ? __html`<button type="button" class="aa-btn aa-btn--soft"${__attr("disabled", savingNotas)}${__on("click", () => saveNotas(true))}>Marcar como revisada</button>`
                      : __html`<button type="button" class="aa-btn aa-btn--soft"${__attr("disabled", savingNotas || notas === (detail.notas || ''))}${__on("click", () => saveNotas(false))}>${notas === (detail.notas || '') ? '✓ Notas guardadas' : 'Guardar notas'}</button>`}${FEATURES.RECETAS && __html`<button type="button" class="aa-btn aa-btn--primary"${__on("click", () => startRxFor(detail.paciente?.id))}>Emitir receta</button>`}${detail.proximoTurno?.tipo !== 'presencial' && __html`<button type="button" class="aa-btn aa-btn--soft"${__on("click", () => setPresencialFor(detail))}>Agendar visita presencial</button>`}</div><button type="button" class="aa-linkbtn"${__on("click", () => setTab('turnos'))}>Ver agenda de turnos →</button>`
              )}</aside></div>`
        )}${tab === 'turnos' && (
          __html`<div class="arp-grid aa-in"><div class="aa-card arp-week"><div class="arp-week__head"><span class="aa-actions"><button type="button" class="aa-iconbtn" aria-label="Semana anterior"${__attr("disabled", !agenda)}${__on("click", () => setSemana(addDaysYmd(agenda.semana.desde, -7)))}>${__h(AaIcon, {name: "chevronLeft", size: 16})}</button><strong>${agenda ? weekLabel(agenda.semana.desde, agenda.semana.hasta) : 'Cargando…'}</strong><button type="button" class="aa-iconbtn" aria-label="Semana siguiente"${__attr("disabled", !agenda)}${__on("click", () => setSemana(addDaysYmd(agenda.semana.desde, 7)))}>${__h(AaIcon, {name: "chevronRight", size: 16})}</button>${semana && __html`<button type="button" class="aa-linkbtn"${__on("click", () => setSemana(null))}>Hoy</button>`}</span><button type="button"${__attr("class", `aa-btn aa-btn--sm ${editing ? 'aa-btn--primary' : 'aa-btn--soft'}`)}${__attr("aria-pressed", editing)}${__on("click", () => setEditing((v) => !v))}>${__h(AaIcon, {name: editing ? 'check' : 'edit', size: 16})}${editing ? 'Listo' : 'Editar disponibilidad'}</button></div>${editing && __html`<p class="arp-edit-hint aa-in">Tocá un horario libre para bloquearlo o uno bloqueado para habilitarlo. Los pacientes lo ven al instante.</p>`}<div class="arp-days"${__attr("style", { gridTemplateColumns: `repeat(${Math.max(visibleDays.length, 5)}, minmax(120px, 1fr))` })}>${visibleDays.map((d) => {
                  const date = dateFromYmd(d.fecha);
                  return (
                    __html`<div${__attr("data-key", d.fecha)} class="arp-day"><div class="arp-day__head"><span>${DAY_ES[date.getDay()]}</span><strong>${date.getDate()}</strong></div>${d.slots.map((s) => {
                        const kind = SLOT_KIND[s.estado] || 'x';
                        let sub = kind === 'a' ? 'Disponible' : 'Bloqueado';
                        if (s.turno) sub = `${s.turno.paciente?.nombre || 'Reservado'}${s.turno.estado === 'pendiente_pago' ? ' · esperando pago' : ''}`;
                        return (
                          __html`<button${__attr("data-key", s.id)} type="button"${__attr("class", `arp-slot arp-slot--${kind} ${s.pasado ? 'is-past' : ''} ${editing && !s.turno && !s.pasado ? 'is-editable' : ''}`)}${__attr("aria-label", `${s.hora}, ${s.tipo}, ${s.turno ? `reservado por ${sub}` : sub.toLowerCase()}`)}${__on("click", () => toggleSlot(s, d.fecha))}><strong>${s.hora}${s.tipo === 'presencial' && __html`<span class="arp-slot__tag">Presencial</span>`}</strong><span>${sub}</span></button>`
                        );
                      })}${d.slots.length === 0 && __html`<span class="arp-day__empty">Sin atención</span>`}</div>`
                  );
                })}</div><div class="arp-legend"><span><span class="arp-sw arp-sw--b"></span>Reservado</span><span><span class="arp-sw arp-sw--a"></span>Disponible</span><span><span class="arp-sw arp-sw--x"></span>Bloqueado</span></div></div><aside class="arp-side"><div class="aa-card arp-upcoming"><h2>Próximos turnos</h2>${agenda && agenda.proximos.length === 0 && __html`<p class="arp-muted">No hay turnos confirmados.</p>`}${agenda?.proximos.map((u, k) => (
                  __html`<div${__attr("data-key", u.id)}${__attr("class", `arp-up ${k === 0 ? 'is-first' : ''}`)}><span class="arp-who"><span class="aa-avatar"${__attr("style", { background: avatarColor(u.paciente?.id) })}>${initials(u.paciente?.nombre)}</span><span><strong>${u.paciente?.nombre}</strong><span>${shortDay(u.fecha)} · ${u.hora} h · ${u.tipo === 'virtual' ? 'videollamada' : 'presencial'}</span></span></span><span class="aa-actions">${u.tipo === 'virtual' && (u.link
                        ? __html`<a${__attr("href", u.link)} target="_blank" rel="noopener noreferrer" class="aa-btn aa-btn--primary aa-btn--sm">${__h(AaIcon, {name: "video", size: 16})}Iniciar videollamada</a>`
                        : __html`<button type="button" class="aa-btn aa-btn--primary aa-btn--sm"${__on("click", () => setTurnoModal({ ...u }))}>${__h(AaIcon, {name: "video", size: 16})}Cargar link</button>`)}<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => openEval(u.preevaluacionId, u.paciente?.id))}>Ver evaluación</button><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => setTurnoModal({ ...u }))}>Gestionar</button></span></div>`
                ))}</div>${reembolsos.length > 0 && (
                __html`<div class="aa-card arp-upcoming"><h2>Reembolsos pendientes</h2><p class="arp-muted arp-small">Hacé la devolución desde Mercado Pago y después marcala acá.</p>${reembolsos.map((r) => (
                    __html`<div${__attr("data-key", r.id)} class="arp-up"><span class="arp-who"><span><strong>${r.paciente?.nombre} · ${formatPrice(r.monto)}</strong><span>${r.detalle}</span><span>Operación ${r.mpPaymentId}</span></span></span><span class="aa-actions"><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => marcarReembolsado(r.id))}>Ya lo reembolsé</button></span></div>`
                  ))}</div>`
              )}<div class="aa-card arp-config"><h2>Configuración de la agenda</h2><span><span>Precio de la consulta</span><strong>${formatPrice(prof?.precioConsulta) || 'Sin definir'}</strong></span><span><span>Consulta virtual</span><strong>${prof ? `${prof.duracionVirtualMin} min` : '—'}</strong></span><span><span>Visita presencial</span><strong>${prof ? `${prof.duracionPresencialMin} min` : '—'}</strong></span><span><span>Plataforma</span><strong>${prof?.plataformaVideo || '—'}</strong></span><span><span>Cancelación sin cargo</span><strong>hasta 24 h antes</strong></span>${FEATURES.RECETAS && __html`<span><span>PIN de firma</span><strong>${pinConfigurado ? 'Configurado' : 'Sin configurar'}</strong></span>`}<span class="aa-actions arp-config__actions"><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => setConfigModal(true))}>${__h(AaIcon, {name: "edit", size: 16})}Editar agenda y perfil</button><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("disabled", !config)}${__on("click", () => setPrecioModal(true))}>Cambiar precio</button>${FEATURES.RECETAS && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => setPinModal(true))}>${pinConfigurado ? 'Cambiar PIN' : 'Configurar PIN'}</button>`}</span></div></aside></div>`
        )}${FEATURES.RECETAS && tab === 'rx' && (
          __html`<div class="arp-grid aa-in"><div class="aa-card arp-rxlist"><div class="arp-rxlist__head"><h2>Recetas emitidas</h2><span>${rx ? `${rx.length} en total` : ''}</span></div>${!rx && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando…</div>`}${rx && rx.length === 0 && __html`<p class="arp-muted">Todavía no emitiste recetas.</p>`}${rx?.map((x) => {
                const st = x.requiereCarga ? RXST[x.estado] : { label: 'Emitida', cls: 'aa-pill--green' };
                return (
                  __html`<div${__attr("data-key", x.codigo)}${__attr("class", `arp-rx ${x.codigo === flashCode ? 'aa-flash aa-in' : ''}`)}><span class="arp-rx__ico">${__h(AaIcon, {name: "doc", size: 20})}</span><span class="arp-rx__txt"><strong>${x.paciente?.nombre} · ${x.tipoLabel}</strong><span>${x.codigo} · ${x.fecha} · ${x.items.join(' · ')}</span></span><span${__attr("class", `aa-pill ${st.cls}`)}>${st.label}</span>${x.requiereCarga && x.estado !== 'pendiente' && (
                      __h(Link, {to: `/admin/recetas-pacientes/estudios/${x.codigo}`, className: "arp-rx__link", children: __lazy(() => __html`${x.estado === 'cargada' ? 'Revisar estudios →' : 'Ver revisión →'}`)})
                    )}</div>`
                );
              })}</div><form class="aa-card arp-form"${__on("submit", submitRx)}><h2>Nueva receta</h2><div class="aa-field"><label for="arp-pac" class="aa-label">Paciente</label><select id="arp-pac" class="aa-select"${__attr("value", formPatient)}${__on("change", (e) => setFormPatient(e.target.value))}><option value="">Elegí un paciente…</option>${pacientes.map((p) => __html`<option${__attr("data-key", p.id)}${__attr("value", String(p.id))}>${p.nombre} · ${p.email}</option>`)}</select></div>${formEval?.senales?.length > 0 && (
                __html`<div class="arp-formflags">Señales de la preevaluación:${formEval.senales.map((f) => __html`<span${__attr("data-key", f)} class="arp-flag">${f}</span>`)}</div>`
              )}<span class="aa-label">Tipo</span><div role="radiogroup" aria-label="Tipo de receta" class="arp-seg">${RX_TYPES.map((t) => (
                  __html`<button${__attr("data-key", t.value)} type="button" role="radio"${__attr("aria-checked", formType === t.value)}${__attr("class", formType === t.value ? 'is-on' : '')}${__on("click", () => setFormType(t.value))}>${t.label}</button>`
                ))}</div><span class="aa-label">Estudios / indicaciones</span><div class="arp-studies">${RX_STUDIES.map((label) => {
                  const on = studies.includes(label);
                  return (
                    __html`<label${__attr("data-key", label)}${__attr("class", `arp-study ${on ? 'is-on' : ''}`)}><input type="checkbox"${__attr("checked", on)}${__on("change", () => setStudies((s) => (on ? s.filter((x) => x !== label) : s.concat([label]))))}>${label}</label>`
                  );
                })}</div><div class="aa-field"><label for="arp-extra" class="aa-label">Otro estudio o medicación (opcional)</label><input id="arp-extra" class="aa-input"${__attr("value", extra)}${__attr("maxlength", 255)}${__on("change", (e) => setExtra(e.target.value))} placeholder="Ej.: Ibuprofeno 400 mg cada 8 h por 3 días"></div><div class="aa-field"><label for="arp-dx" class="aa-label">Diagnóstico presuntivo (opcional)</label><input id="arp-dx" class="aa-input"${__attr("value", dx)}${__attr("maxlength", 2000)}${__on("change", (e) => setDx(e.target.value))}></div><div class="aa-field"><label for="arp-ind" class="aa-label">Indicaciones para el paciente</label><textarea id="arp-ind"${__attr("rows", 3)} class="aa-textarea"${__attr("value", indic)}${__attr("maxlength", 2000)}${__on("change", (e) => setIndic(e.target.value))} placeholder="Ej.: realizar los estudios antes de la visita presencial y subirlos a la plataforma."></textarea></div><div class="arp-signbox"><span class="arp-signbox__ico">${__h(AaIcon, {name: "signature", size: 22})}</span><span class="arp-signbox__txt"><strong>Firma con PIN · ${prof?.nombre}</strong><span>${prof?.matricula || 'Matrícula a confirmar'}</span></span><label for="arp-pin" class="aa-sr">PIN de firma</label><input id="arp-pin" type="password" inputmode="numeric" autocomplete="off" class="aa-input arp-pin" placeholder="PIN"${__attr("value", pin)}${__attr("disabled", !pinConfigurado)}${__on("change", (e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6)))}></div>${formError && __html`<p role="alert" class="arp-form__error">${formError}</p>`}${signing
                ? __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Firmando y enviando…</div>`
                : __html`<button type="submit" class="aa-btn aa-btn--primary aa-btn--lg aa-btn--block"${__attr("disabled", cantSign)}>${signLabel}</button>`}${!pinConfigurado && __html`<button type="button" class="aa-linkbtn"${__on("click", () => setPinModal(true))}>Configurar PIN de firma →</button>`}</form></div>`
        )}${turnoModal && (
          __h(TurnoModal, {turno: turnoModal, onClose: () => setTurnoModal(null), onSaved: (msg) => { setTurnoModal(null); toastMsg(msg); loadAgenda(semana); loadResumen(); }, onOpenEval: () => { openEval(turnoModal.preevaluacionId, turnoModal.paciente?.id); setTurnoModal(null); }})
        )}${precioModal && (
          __h(PrecioModal, {actual: prof?.precioConsulta, onClose: () => setPrecioModal(false), onSaved: (c) => { setConfig(c); setPrecioModal(false); toastMsg('Precio de la consulta actualizado'); }})
        )}${presencialFor && (
          __h(PresencialModal, {evaluacion: presencialFor, onClose: () => setPresencialFor(null), onSaved: (turno) => {
              setDetail((d) => (d && d.id === presencialFor.id ? { ...d, proximoTurno: d.proximoTurno || turno } : d));
              setPresencialFor(null); loadAgenda(semana); loadResumen();
              toastMsg(`Visita agendada para el ${shortDay(turno.fecha).toLowerCase()} a las ${turno.hora} h`);
            }})
        )}${pinModal && (
          __h(PinModal, {cambiar: pinConfigurado, onClose: () => setPinModal(false), onSaved: () => { setPinModal(false); toastMsg('PIN de firma guardado'); loadConfig(); }})
        )}${configModal && config && (
          __h(ConfigModal, {config: config, onClose: () => setConfigModal(false), onChanged: (c) => { setConfig(c); loadAgenda(semana); }})
        )}${toast && (
          __html`<div role="status" class="aa-toast"><span class="aa-toast__ok">${__h(AaIcon, {name: "check", size: 14, strokeWidth: 3})}</span><span>${toast}</span></div>`
        )}</div></div>`
  );
};

/* ---------- Modales ---------- */

const Modal = ({ label, title, sub, onClose, children, wide }) => (
  __html`<div class="aa-scrim"${__on("click", onClose)}><div role="dialog" aria-modal="true"${__attr("aria-label", label)}${__attr("class", `aa-modal ${wide ? 'arp-modal--wide' : ''}`)}${__on("click", (e) => e.stopPropagation())}><div class="aa-modal__head"><span><p class="aa-modal__title">${title}</p>${sub && __html`<span class="arp-muted arp-small">${sub}</span>`}</span><button type="button" class="aa-iconbtn"${__on("click", onClose)} aria-label="Cerrar">${__h(AaIcon, {name: "close", size: 16})}</button></div>${children}</div></div>`
);

const TURNO_MSG = { realizado: 'Turno marcado como realizado', ausente: 'Turno marcado como ausente' };

const TurnoModal = ({ turno, onClose, onSaved, onOpenEval }) => {
  const [link, setLink] = useState(turno.link || '');
  const [resumen, setResumen] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async (estado) => {
    setBusy(true); setErr('');
    try {
      const body = {};
      if (turno.tipo !== 'presencial') body.link = link;
      if (resumen.trim()) body.resumen = resumen;
      if (estado) body.estado = estado;
      await saludApi.admin.actualizarTurno(turno.id, body);
      onSaved(TURNO_MSG[estado] || 'Turno actualizado');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const confirmado = !turno.estado || turno.estado === 'confirmado';
  const cuando = `${turno.fecha ? `${shortDay(turno.fecha)} · ` : ''}${turno.hora} h · ${turno.tipo === 'presencial' ? 'presencial' : 'videollamada'}`;
  return (
    __h(Modal, {label: "Gestionar turno", title: turno.paciente?.nombre || 'Turno', sub: cuando, onClose: onClose, children: __lazy(() => __html`${turno.tipo !== 'presencial' && (
        __html`<div class="aa-field"><label for="arp-link" class="aa-label">Link de la videollamada</label><input id="arp-link" type="url" class="aa-input"${__attr("value", link)}${__on("change", (e) => setLink(e.target.value))} placeholder="https://meet.google.com/…"><span class="arp-muted arp-small">El paciente lo ve 15 minutos antes del turno.</span></div>`
      )}<div class="aa-field"><label for="arp-res" class="aa-label">Resumen para el paciente (opcional)</label><textarea id="arp-res"${__attr("rows", 3)} class="aa-textarea"${__attr("value", resumen)}${__attr("maxlength", 4000)}${__on("change", (e) => setResumen(e.target.value))} placeholder="Lo va a ver en «Mis turnos», en la pestaña Anteriores."></textarea></div>${err && __html`<p role="alert" class="arp-form__error">${err}</p>`}<div class="arp-modal__actions"><button type="button" class="aa-linkbtn"${__on("click", onOpenEval)}>Ver evaluación</button><span class="arp-grow"></span>${confirmado && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("disabled", busy)}${__on("click", () => save('ausente'))}>Ausente</button>`}${confirmado && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("disabled", busy)}${__on("click", () => save('realizado'))}>Marcar realizado</button>`}<button type="button" class="aa-btn aa-btn--primary aa-btn--sm"${__attr("disabled", busy)}${__on("click", () => save())}>Guardar</button></div>`)})
  );
};

const PrecioModal = ({ actual, onClose, onSaved }) => {
  const [precio, setPrecio] = useState(actual ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ok = Number(precio) > 0;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr('');
    try { onSaved(await saludApi.admin.guardarConfig({ precioConsulta: Number(precio) })); } catch (er) { setErr(er.message); setBusy(false); }
  };
  return (
    __h(Modal, {label: "Precio de la consulta", title: "Precio de la consulta virtual", sub: "Es lo que paga el paciente por Mercado Pago al reservar. Los turnos ya reservados mantienen el precio anterior.", onClose: onClose, children: __lazy(() => __html`<form class="arp-modal__form"${__on("submit", submit)}><div class="aa-field"><label for="precio-consulta" class="aa-label">Precio en pesos (ARS)</label><input id="precio-consulta" type="number" inputmode="decimal" min="1" step="0.01" class="aa-input"${__attr("value", precio)}${__on("change", (e) => setPrecio(e.target.value))}>${ok && __html`<span class="arp-muted arp-small">El paciente va a ver ${formatPrice(Number(precio))}.</span>`}</div>${err && __html`<p role="alert" class="arp-form__error">${err}</p>`}<div class="arp-modal__actions"><span class="arp-grow"></span><button type="button" class="aa-btn aa-btn--soft"${__on("click", onClose)}>Cancelar</button><button type="submit" class="aa-btn aa-btn--primary"${__attr("disabled", !ok || busy)}>${busy ? 'Guardando…' : 'Guardar precio'}</button></div></form>`)})
  );
};

const PresencialModal = ({ evaluacion, onClose, onSaved }) => {
  const [slots, setSlots] = useState(null);
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    saludApi.admin.presencialDisponible().then((d) => setSlots(d.slots)).catch((e) => { setErr(e.message); setSlots([]); });
  }, []);
  const submit = async () => {
    setBusy(true); setErr('');
    try { onSaved((await saludApi.admin.agendarPresencial(evaluacion.id, sel)).turno); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    __h(Modal, {label: "Agendar visita presencial", title: "Agendar visita presencial", sub: evaluacion.paciente?.nombre, onClose: onClose, children: __lazy(() => __html`${!slots && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Buscando horarios…</div>`}${slots?.length === 0 && __html`<p class="arp-muted">No hay horarios presenciales libres. Agregalos en «Editar agenda y perfil».</p>`}<div class="aa-actions">${slots?.map((s) => (
          __html`<button${__attr("data-key", s.slotId)} type="button" class="aa-choice"${__attr("aria-pressed", sel === s.slotId)}${__on("click", () => setSel(s.slotId))}>${shortDay(s.fecha)} · ${s.hora} h</button>`
        ))}</div>${err && __html`<p role="alert" class="arp-form__error">${err}</p>`}<div class="arp-modal__actions"><span class="arp-grow"></span><button type="button" class="aa-btn aa-btn--soft"${__on("click", onClose)}>Cancelar</button><button type="button" class="aa-btn aa-btn--primary"${__attr("disabled", !sel || busy)}${__on("click", submit)}>${busy ? 'Agendando…' : 'Agendar y avisar al paciente'}</button></div>`)})
  );
};

const onlyDigits = (v) => v.replace(/[^0-9]/g, '').slice(0, 6);

const PinModal = ({ cambiar, onClose, onSaved }) => {
  const [password, setPassword] = useState('');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ok = password && /^\d{4,6}$/.test(pin1) && pin1 === pin2;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr('');
    try { await saludApi.admin.configurarPin(password, pin1); onSaved(); } catch (er) { setErr(er.message); } finally { setBusy(false); }
  };
  return (
    __h(Modal, {label: "PIN de firma", title: cambiar ? 'Cambiar PIN de firma' : 'Configurar PIN de firma', sub: "Lo usás para firmar recetas e informes. Cinco intentos fallidos lo bloquean 15 minutos.", onClose: onClose, children: __lazy(() => __html`<form class="arp-modal__form"${__on("submit", submit)}><div class="aa-field"><label for="pin-pass" class="aa-label">Contraseña de tu cuenta</label><input id="pin-pass" type="password" autocomplete="current-password" class="aa-input"${__attr("value", password)}${__on("change", (e) => setPassword(e.target.value))}></div><div class="aa-field"><label for="pin-1" class="aa-label">PIN nuevo (4 a 6 números)</label><input id="pin-1" type="password" inputmode="numeric" autocomplete="new-password" class="aa-input arp-pin"${__attr("value", pin1)}${__on("change", (e) => setPin1(onlyDigits(e.target.value)))}></div><div class="aa-field"><label for="pin-2" class="aa-label">Repetí el PIN</label><input id="pin-2" type="password" inputmode="numeric" autocomplete="new-password" class="aa-input arp-pin"${__attr("value", pin2)}${__on("change", (e) => setPin2(onlyDigits(e.target.value)))}>${pin2 && pin1 !== pin2 && __html`<span class="arp-small arp-warn">Los PIN no coinciden.</span>`}</div>${err && __html`<p role="alert" class="arp-form__error">${err}</p>`}<div class="arp-modal__actions"><span class="arp-grow"></span><button type="button" class="aa-btn aa-btn--soft"${__on("click", onClose)}>Cancelar</button><button type="submit" class="aa-btn aa-btn--primary"${__attr("disabled", !ok || busy)}>${busy ? 'Guardando…' : 'Guardar PIN'}</button></div></form>`)})
  );
};

const ConfigModal = ({ config, onClose, onChanged }) => {
  const p = config.profesional;
  const [form, setForm] = useState({
    nombre: p.nombre || '', especialidad: p.especialidad || '', matricula: p.matricula || '',
    direccionCentro: p.direccionCentro || '', plataformaVideo: p.plataformaVideo || '', linkVideoDefault: p.linkVideoDefault || '',
    duracionVirtualMin: p.duracionVirtualMin || 30, duracionPresencialMin: p.duracionPresencialMin || 60,
    precioConsulta: p.precioConsulta ?? '',
  });
  const [regla, setRegla] = useState({ diaSemana: 1, desde: '09:00', hasta: '12:00', tipo: 'virtual' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => { const { value } = e.target; setForm((f) => ({ ...f, [k]: value })); setSaved(false); };

  const run = async (fn) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (er) { setErr(er.message); } finally { setBusy(false); }
  };
  const guardar = (e) => {
    e.preventDefault();
    run(async () => {
      onChanged(await saludApi.admin.guardarConfig({ ...form, precioConsulta: form.precioConsulta === '' ? null : Number(form.precioConsulta) }));
      setSaved(true);
    });
  };
  const agregarRegla = () => run(async () => { await saludApi.admin.crearRegla(regla); onChanged(await saludApi.admin.config()); });
  const borrarRegla = (id) => run(async () => { await saludApi.admin.borrarRegla(id); onChanged(await saludApi.admin.config()); });

  const fields = [
    ['nombre', 'Nombre público'], ['especialidad', 'Especialidad'], ['matricula', 'Matrícula', 'text', 'M.N. 00000'],
    ['direccionCentro', 'Dirección del centro'], ['plataformaVideo', 'Plataforma de video', 'text', 'Google Meet'],
    ['linkVideoDefault', 'Link de video por defecto', 'url', 'https://…'],
    ['duracionVirtualMin', 'Duración virtual (min)', 'number'], ['duracionPresencialMin', 'Duración presencial (min)', 'number'],
    ['precioConsulta', 'Precio de la consulta en ARS (vacío: sin reservas)', 'number'],
  ];

  return (
    __h(Modal, {wide: true, label: "Configuración", title: "Agenda y perfil profesional", sub: "Estos datos se muestran en la página de turnos y en las recetas.", onClose: onClose, children: __lazy(() => __html`<form class="arp-modal__form"${__on("submit", guardar)}><div class="arp-formgrid">${fields.map(([k, label, type = 'text', ph]) => (
            __html`<div${__attr("data-key", k)} class="aa-field"><label${__attr("for", `cf-${k}`)} class="aa-label">${label}</label><input${__attr("id", `cf-${k}`)}${__attr("type", type)}${__attr("min", type === 'number' ? 0 : undefined)} class="aa-input"${__attr("value", form[k])}${__attr("placeholder", ph)}${__on("change", set(k))}></div>`
          ))}</div><div class="arp-modal__actions">${saved && __html`<span class="arp-small arp-ok">✓ Guardado</span>`}<span class="arp-grow"></span><button type="submit" class="aa-btn aa-btn--primary aa-btn--sm"${__attr("disabled", busy)}>Guardar perfil</button></div></form><h3 class="arp-subtitle">Horarios de atención</h3><p class="arp-muted arp-small">Los turnos se generan a partir de estas reglas. Borrar una regla no cancela los turnos ya reservados.</p><div class="arp-rules">${config.reglas.length === 0 && __html`<span class="arp-muted">No hay reglas: los pacientes no van a ver horarios.</span>`}${config.reglas.map((r) => (
          __html`<div${__attr("data-key", r.id)} class="arp-rule"><span><strong>${DIAS_REGLA[r.diaSemana]}</strong> ${r.desde} a ${r.hasta} · cada ${r.duracionMin} min</span><span${__attr("class", `aa-pill ${r.tipo === 'virtual' ? 'aa-pill--blue' : 'aa-pill--purple'}`)}>${r.tipo === 'virtual' ? 'Virtual' : 'Presencial'}</span><button type="button" class="aa-iconbtn"${__attr("aria-label", `Borrar regla del ${DIAS_REGLA[r.diaSemana]}`)}${__attr("disabled", busy)}${__on("click", () => borrarRegla(r.id))}>${__h(AaIcon, {name: "close", size: 14})}</button></div>`
        ))}</div><div class="arp-rule-add"><select aria-label="Día" class="aa-select"${__attr("value", regla.diaSemana)}${__on("change", (e) => setRegla((r) => ({ ...r, diaSemana: Number(e.target.value) })))}>${DIAS_REGLA.map((d, i) => __html`<option${__attr("data-key", d)}${__attr("value", i)}>${d}</option>`)}</select><input aria-label="Desde" type="time" class="aa-input"${__attr("value", regla.desde)}${__on("change", (e) => setRegla((r) => ({ ...r, desde: e.target.value })))}><input aria-label="Hasta" type="time" class="aa-input"${__attr("value", regla.hasta)}${__on("change", (e) => setRegla((r) => ({ ...r, hasta: e.target.value })))}><select aria-label="Tipo" class="aa-select"${__attr("value", regla.tipo)}${__on("change", (e) => setRegla((r) => ({ ...r, tipo: e.target.value })))}><option value="virtual">Virtual</option><option value="presencial">Presencial</option></select><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__attr("disabled", busy)}${__on("click", agregarRegla)}>${__h(AaIcon, {name: "plus", size: 16})}Agregar</button></div>${err && __html`<p role="alert" class="arp-form__error">${err}</p>`}`)})
  );
};

const AdminRecetasPacientesPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminRecetasPacientesInner, {})}`)})
);

export default AdminRecetasPacientesPage;
