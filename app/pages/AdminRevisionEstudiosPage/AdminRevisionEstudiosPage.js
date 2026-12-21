import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr, ref as __ref } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link, useNavigate, useParams } from '../../lib/router.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import { AdminNotificationsProvider } from '../../components/AdminNotifications/index.js';
import AaIcon from '../../components/AaIcon/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { PERMISSION_IDS } from '../../utils/permissions.js';
import { saludApi, estudioUrl } from '../../services/saludApi.js';
import { CONCLUSIONES, avatarColor, initials, isFlagAnswer, shortDay } from '../../data/saludUi.js';




const STL = { pendiente: ['Sin revisar', '#F5B83D'], ok: ['Correcto', '#4ADE9B'], repetir: ['Repetir', '#FF8A80'] };
const REASONS = ['Imagen movida', 'Exposición incorrecta', 'Recorte incompleto', 'Otro motivo'];
const COMPS = ['Fonoaudiología', 'Otorrinolaringología', 'Kinesiología'];
const BASE_VIEW = { zoom: 1, rot: 0, panX: 0, panY: 0, inv: false, bright: 100, contrast: 100 };
const CLINICAL_GUARD = { clinical: PERMISSION_IDS.REVISAR_ESTUDIOS };
const IMG_EXT = ['jpg', 'jpeg', 'png'];
const NEEDS_VISIT = ['apto', 'apto_complementario'];

const kindOf = (f) => {
  const ext = String(f?.ext || '').toLowerCase();
  if (IMG_EXT.includes(ext)) return 'img';
  if (ext === 'pdf') return 'pdf';
  return 'other';
};
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Admin · Revisión de estudios: archivos reales (descifrados por el server), hallazgos y firma del informe. */
const AdminRevisionEstudiosInner = () => {
  useAdminGuard(CLINICAL_GUARD);
  const navigate = useNavigate();
  const { code } = useParams();

  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [blobs, setBlobs] = useState({});
  const [dims, setDims] = useState({});
  const [cur, setCur] = useState(0);
  const [mode, setMode] = useState('move');
  const [view, setView] = useState(BASE_VIEW);
  const [dragging, setDragging] = useState(false);
  const [showPins, setShowPins] = useState(true);
  const [selF, setSelF] = useState(0);
  const [flashF, setFlashF] = useState(0);

  const [dx, setDx] = useState('');
  const [comps, setComps] = useState([]);
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState(null);
  const [pin, setPin] = useState('');
  const [attach, setAttach] = useState(true);
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [editingInforme, setEditingInforme] = useState(false);

  const wrapRef = useRef(null);
  const drag = useRef(null);
  const timers = useRef([]);
  const blobsRef = useRef({});
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    Object.values(blobsRef.current).forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const handleSidebarNavigate = useCallback((item) => {
    navigate(item.eventKey === 'dashboard' ? '/admin' : item.path);
  }, [navigate]);

  const applyData = useCallback((d) => {
    setData(d);
    if (d.informe) {
      setDx(d.informe.conclusion);
      setComps(d.informe.interconsultas || []);
      setNotes(d.informe.mensaje || '');
      setAttach(d.informe.adjuntarImagenes);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    saludApi.admin.revision(code)
      .then((d) => { if (alive) applyData(d); })
      .catch((e) => alive && setLoadError(e.message));
    saludApi.admin.presencialDisponible()
      .then(({ slots: s }) => alive && setSlots(s))
      .catch(() => alive && setSlots([]));
    return () => { alive = false; };
  }, [code, applyData]);

  const files = useMemo(() => data?.archivos || [], [data]);
  const cf = files[cur];
  const kind = kindOf(cf);

  // Los archivos se piden con la sesión (fetch con credenciales) y se muestran como blob local.
  const loadBlob = useCallback(async (f) => {
    if (!f || blobsRef.current[f.id]) return;
    blobsRef.current[f.id] = 'loading';
    try {
      const res = await fetch(estudioUrl(f.id, { inline: true }));
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      blobsRef.current[f.id] = url;
      setBlobs((b) => ({ ...b, [f.id]: url }));
    } catch {
      delete blobsRef.current[f.id];
      setBlobs((b) => ({ ...b, [f.id]: 'error' }));
    }
  }, []);
  useEffect(() => { files.filter((f) => kindOf(f) === 'img').forEach(loadBlob); }, [files, loadBlob]);
  useEffect(() => { if (cf && kindOf(cf) === 'pdf') loadBlob(cf); }, [cf, loadBlob]);

  const download = async (f) => {
    try {
      const res = await fetch(estudioUrl(f.id));
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = f.nombre;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError('No se pudo descargar el archivo.'); }
  };

  const readOnly = data?.receta?.estado === 'completada' || (data?.informe && data.receta.estado === 'pendiente');
  const sent = !!data?.informe && !editingInforme && (readOnly || files.every((f) => f.estado !== 'pendiente'));

  const updateFile = (id, changes) => setData((d) => ({ ...d, archivos: d.archivos.map((f) => (f.id === id ? { ...f, ...changes } : f)) }));
  const selectFile = (i) => { setCur(i); setView(BASE_VIEW); setMode('move'); };

  const setStatus = async (v) => {
    if (readOnly || !cf) return;
    const estado = cf.estado === v ? 'pendiente' : v;
    const prev = { estado: cf.estado, motivoRepeticion: cf.motivoRepeticion };
    updateFile(cf.id, { estado, motivoRepeticion: null });
    try { await saludApi.admin.actualizarEstudio(cf.id, estado); } catch (e) { setError(e.message); updateFile(cf.id, prev); }
  };
  const setReason = async (label) => {
    const motivo = cf.motivoRepeticion === label ? '' : label;
    updateFile(cf.id, { motivoRepeticion: motivo });
    try { await saludApi.admin.actualizarEstudio(cf.id, 'repetir', motivo); } catch (e) { setError(e.message); }
  };

  const onPointerDown = (e) => {
    if (mode !== 'move' || e.target.closest('.are-pin')) return;
    drag.current = { x: e.clientX, y: e.clientY, px: view.panX, py: view.panY };
    setDragging(true);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const d = drag.current;
    setView((v) => ({ ...v, panX: d.px + (e.clientX - d.x), panY: d.py + (e.clientY - d.y) }));
  };
  const onPointerUp = () => { if (drag.current) { drag.current = null; setDragging(false); } };

  const addFinding = async (e) => {
    if (readOnly || mode !== 'mark' || kind !== 'img' || !wrapRef.current || e.target.closest('.are-pin')) return;
    const el = wrapRef.current;
    const r = el.getBoundingClientRect();
    const rn = ((view.rot % 360) + 360) % 360;
    const ow = el.offsetWidth;
    const oh = el.offsetHeight;
    const k = (rn % 180 === 0 ? r.width / (ow * view.zoom) : r.width / (oh * view.zoom)) || 1;
    const ddx = e.clientX - (r.left + r.width / 2);
    const ddy = e.clientY - (r.top + r.height / 2);
    const a = (-rn * Math.PI) / 180;
    const ux = (ddx * Math.cos(a) - ddy * Math.sin(a)) / (view.zoom * k);
    const uy = (ddx * Math.sin(a) + ddy * Math.cos(a)) / (view.zoom * k);
    const x = Math.max(1, Math.min(99, 50 + (ux / ow) * 100));
    const y = Math.max(1, Math.min(99, 50 + (uy / oh) * 100));
    try {
      const { hallazgo } = await saludApi.admin.crearHallazgo(cf.id, { x, y, texto: '' });
      updateFile(cf.id, { hallazgos: cf.hallazgos.concat([hallazgo]) });
      setSelF(hallazgo.id); setFlashF(hallazgo.id);
      timers.current.push(setTimeout(() => document.getElementById(`are-f-${hallazgo.id}`)?.focus({ preventScroll: true }), 60));
    } catch (er) { setError(er.message); }
  };
  const editFinding = (h, texto) => updateFile(cf.id, { hallazgos: cf.hallazgos.map((x) => (x.id === h.id ? { ...x, texto } : x)) });
  const saveFinding = async (h) => {
    try { await saludApi.admin.actualizarHallazgo(h.id, h.texto); } catch (e) { setError(e.message); }
  };
  const removeFinding = async (h) => {
    try {
      await saludApi.admin.borrarHallazgo(h.id);
      updateFile(cf.id, { hallazgos: cf.hallazgos.filter((x) => x.id !== h.id) });
      setSelF(0);
    } catch (e) { setError(e.message); }
  };

  if (loadError) {
    return (
      __html`<div class="admin-page are-page">${__h(AdminSidebar, {activeKey: "recetas-pacientes", onNavigate: handleSidebarNavigate})}<div class="admin-content are-content"><div class="aa-card are-empty"><h1>Revisión de estudios</h1><p class="are-small">${loadError}</p>${__h(Link, {to: "/admin/recetas-pacientes", className: "aa-btn aa-btn--soft", children: __lazy(() => __html`${__h(AaIcon, {name: "chevronLeft", size: 16})}Volver a recetas`)})}</div></div></div>`
    );
  }
  if (!data) {
    return (
      __html`<div class="admin-page are-page">${__h(AdminSidebar, {activeKey: "recetas-pacientes", onNavigate: handleSidebarNavigate})}<div class="admin-content are-content"><div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando estudios…</div></div></div>`
    );
  }

  const pac = data.paciente || {};
  const first = (pac.nombre || '').split(' ')[0] || 'el paciente';
  const pins = cf?.hallazgos || [];
  const allPins = files.reduce((n, f) => n + f.hallazgos.length, 0);
  const doneCount = files.filter((f) => f.estado !== 'pendiente').length;
  const pending = files.length - doneCount;
  const redoNames = files.filter((f) => f.estado === 'repetir').map((f) => f.nombre);
  const needsVisit = NEEDS_VISIT.includes(dx);
  const pinOk = /^\d{4,6}$/.test(pin);

  let sendLabel = `Firmar y enviar a ${first}`;
  if (!files.length) sendLabel = 'Todavía no hay estudios cargados';
  else if (pending > 0) sendLabel = `Revisá los estudios (faltan ${pending})`;
  else if (!dx) sendLabel = 'Elegí una conclusión';
  else if (needsVisit && !slot && !data.informe?.visita) sendLabel = 'Elegí un horario para la visita';
  else if (!pinOk) sendLabel = 'Ingresá tu PIN para firmar';
  const cantSend = !files.length || pending > 0 || !dx || (needsVisit && !slot && !data.informe?.visita) || !pinOk;

  const submit = async (e) => {
    e.preventDefault();
    if (cantSend) return;
    setSending(true); setError('');
    try {
      const d = await saludApi.admin.firmarInforme(data.receta.codigo, {
        conclusion: dx,
        interconsultas: dx === 'apto_complementario' ? comps : [],
        mensaje: notes,
        adjuntarImagenes: attach,
        slotId: needsVisit && slot ? slot.slotId : undefined,
        pin,
      });
      applyData(d);
      setEditingInforme(false); setPin(''); setSlot(null);
      saludApi.admin.presencialDisponible().then(({ slots: s }) => setSlots(s)).catch(() => {});
    } catch (er) {
      setError(er.message);
      if (er.code === 'PIN_INVALID' || er.code === 'PIN_LOCKED') setPin('');
    } finally { setSending(false); }
  };

  const rec = data.recorrido || {};
  const visita = rec.visitaPresencial;
  const steps = [
    ['Preevaluación', rec.preevaluacion || 'Sin datos', rec.preevaluacion ? 'done' : 'todo'],
    ['Consulta virtual', rec.consultaVirtual || 'Sin turno vinculado', rec.consultaVirtual ? 'done' : 'todo'],
    [data.receta.tipoLabel, rec.orden, 'done'],
    ['Estudios cargados', rec.estudiosCargados || 'Pendiente', rec.estudiosCargados ? 'done' : 'current'],
    ['Revisión', rec.revision || (files.length ? 'En curso' : 'Pendiente'), (() => {
      if (rec.revision) return 'done';
      return files.length ? 'current' : 'todo';
    })()],
    ['Visita presencial', visita ? `${shortDay(visita.fecha)} · ${visita.hora} h` : 'Pendiente', visita ? 'current' : 'todo'],
  ];

  const ctx = (data.preevaluacion?.respuestas || []).filter((r) => isFlagAnswer(r.respuesta) || r.respuesta === 'No lo sé');

  const A = (cf && dims[cf.id]) || (kind === 'pdf' ? 0.7071 : 1.4);
  const wrapStyle = {
    width: kind === 'pdf' ? 'min(100%, 640px)' : `min(100%, ${Math.round(500 * A)}px)`,
    aspectRatio: String(A),
    transform: `translate(${view.panX.toFixed(1)}px, ${view.panY.toFixed(1)}px) scale(${view.zoom}) rotate(${view.rot}deg)`,
    transition: dragging ? 'none' : 'transform .28s cubic-bezier(.2,.8,.2,1)',
  };
  const pinTf = `translate(-50%, -50%) rotate(${-view.rot}deg) scale(${(1 / view.zoom).toFixed(3)})`;
  const src = cf ? blobs[cf.id] : null;
  const estadoPill = (() => {
    if (data.receta.estado === 'completada') return ['Informe enviado', 'aa-pill--green'];
    if (data.receta.estado === 'pendiente') return [data.informe ? 'Esperando estudios repetidos' : 'Esperando estudios', 'aa-pill--amber'];
    return ['En revisión', 'aa-pill--blue'];
  })();

  return (
    __html`<div class="admin-page are-page">${__h(AdminSidebar, {activeKey: "recetas-pacientes", onNavigate: handleSidebarNavigate})}<div class="admin-content are-content"><nav aria-label="Ruta" class="aa-crumbs">${__h(Link, {to: "/admin/recetas-pacientes", children: __lazy(() => __html`Recetas pacientes`)})} <span aria-hidden="true">›</span> <span aria-current="page">${data.receta.codigo}</span></nav><div class="are-hero"><div><h1>Revisión de estudios</h1><p>Revisá las imágenes, marcá hallazgos y enviá el informe con la propuesta de visita presencial.</p></div>${__h(Link, {to: "/admin/recetas-pacientes", className: "aa-btn aa-btn--soft", children: __lazy(() => __html`${__h(AaIcon, {name: "chevronLeft", size: 16})}Volver a recetas`)})}</div>${error && (
          __html`<p role="alert" class="aa-mockbar are-error">${__h(AaIcon, {name: "alert", size: 16})}${error}<button type="button" class="aa-linkbtn are-error__close"${__on("click", () => setError(''))}>Cerrar</button></p>`
        )}<section aria-label="Paciente" class="aa-card are-patient"><div class="are-patient__head"><span class="aa-avatar are-patient__av"${__attr("style", { background: avatarColor(pac.id) })}>${initials(pac.nombre)}</span><span class="are-patient__who"><span class="are-patient__name"><strong>${pac.nombre}</strong><span${__attr("class", `aa-pill ${estadoPill[1]}`)}>${estadoPill[0]}</span></span><span>${pac.email} · ${data.receta.tipoLabel} ${data.receta.codigo} · emitida el ${data.receta.fecha}</span></span>${__h(Link, {to: "/admin/recetas-pacientes", className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`${__h(AaIcon, {name: "doc", size: 16})}Ver preevaluación`)})}</div><ol aria-label="Recorrido del paciente" class="are-steps">${steps.map(([label, date, k]) => (
              __html`<li${__attr("data-key", label)}${__attr("class", `is-${k}`)}${__attr("aria-current", k === 'current' ? 'step' : undefined)}><span class="are-steps__dot">${k === 'done' && __h(AaIcon, {name: "check", size: 12, strokeWidth: 3})}${k === 'current' && __html`<span class="are-steps__pulse"></span>`}</span><span class="are-steps__label">${label}</span><span class="are-steps__date">${date}</span></li>`
            ))}</ol></section>${files.length === 0 ? (
          __html`<div class="aa-card are-empty"><strong>${first.charAt(0).toUpperCase() + first.slice(1)} todavía no cargó los estudios.</strong><span class="are-small">Cuando los suba desde «Mis recetas», te avisamos y aparecen acá.</span></div>`
        ) : (
          __html`<div class="are-work"><section aria-label="Visor de estudios" class="are-viewer"><div role="tablist" aria-label="Archivos cargados" class="are-thumbs">${files.map((f, i) => {
                  const n = f.hallazgos.length;
                  const k = kindOf(f);
                  const st = STL[f.estado] || STL.pendiente;
                  return (
                    __html`<button${__attr("data-key", f.id)} type="button" role="tab"${__attr("aria-selected", cur === i)}${__attr("class", `are-thumb ${cur === i ? 'is-sel' : ''}`)}${__on("click", () => selectFile(i))}>${k === 'img' && blobs[f.id] && blobs[f.id] !== 'error'
                        ? __html`<img${__attr("src", blobs[f.id])} alt="">`
                        : __html`<span class="are-thumb__pdf"><span>${String(f.ext).toUpperCase()}</span></span>`}<span class="are-thumb__txt"><span class="are-thumb__name">${f.nombre}</span><span class="are-thumb__st"><span${__attr("style", { background: st[1] })}></span>${st[0]}${n > 0 && __html`<span> · ${n} ${n === 1 ? 'hallazgo' : 'hallazgos'}</span>`}</span></span></button>`
                  );
                })}</div><div role="toolbar" aria-label="Herramientas del visor" class="are-tools"><div role="radiogroup" aria-label="Modo" class="are-seg"><button type="button" role="radio"${__attr("aria-checked", mode === 'move')}${__attr("class", `are-tool ${mode === 'move' ? 'is-move' : ''}`)}${__on("click", () => setMode('move'))}>${__h(AaIcon, {name: "move", size: 16})}Mover</button><button type="button" role="radio"${__attr("aria-checked", mode === 'mark')}${__attr("disabled", readOnly || kind !== 'img')}${__attr("class", `are-tool ${mode === 'mark' ? 'is-mark' : ''}`)}${__on("click", () => setMode('mark'))}>${__h(AaIcon, {name: "target", size: 16})}Marcar hallazgo</button></div><span class="are-sep" aria-hidden="true"></span><button type="button" class="are-tool" aria-label="Alejar" title="Alejar"${__on("click", () => setView((v) => { const z = Math.max(0.5, Math.round((v.zoom / 1.25) * 100) / 100); return z <= 1 ? { ...v, zoom: z, panX: 0, panY: 0 } : { ...v, zoom: z }; }))}>${__h(AaIcon, {name: "zoomOut", size: 17})}</button><span class="are-zoom" aria-live="polite">${Math.round(view.zoom * 100)}%</span><button type="button" class="are-tool" aria-label="Acercar" title="Acercar"${__on("click", () => setView((v) => ({ ...v, zoom: Math.min(4, Math.round(v.zoom * 1.25 * 100) / 100) })))}>${__h(AaIcon, {name: "zoomIn", size: 17})}</button><button type="button" class="are-tool" aria-label="Ajustar a la ventana" title="Ajustar"${__on("click", () => setView((v) => ({ ...v, zoom: 1, panX: 0, panY: 0 })))}>${__h(AaIcon, {name: "fit", size: 17})}</button><span class="are-sep" aria-hidden="true"></span><button type="button" class="are-tool" aria-label="Rotar 90 grados" title="Rotar"${__on("click", () => setView((v) => ({ ...v, rot: v.rot + 90 })))}>${__h(AaIcon, {name: "rotate", size: 17})}</button><button type="button"${__attr("class", `are-tool ${view.inv ? 'is-on' : ''}`)} aria-label="Invertir" title="Invertir"${__attr("aria-pressed", view.inv)}${__attr("disabled", kind !== 'img')}${__on("click", () => setView((v) => ({ ...v, inv: !v.inv })))}>${__h(AaIcon, {name: "contrast", size: 17})}</button><button type="button"${__attr("class", `are-tool ${showPins ? 'is-on' : ''}`)} aria-label="Mostrar marcas" title="Mostrar marcas"${__attr("aria-pressed", showPins)}${__on("click", () => setShowPins((v) => !v))}>${__h(AaIcon, {name: "eye", size: 17})}</button><span class="are-grow"></span><button type="button" class="are-tool"${__on("click", () => setView(BASE_VIEW))}>${__h(AaIcon, {name: "restart", size: 16})}Restablecer</button><span class="are-pos">${cur + 1} de ${files.length}</span><button type="button" class="are-tool"${__on("click", () => selectFile((cur + 1) % files.length))}>Siguiente${__h(AaIcon, {name: "chevronRight", size: 16})}</button></div><div${__attr("class", `are-stage ${mode === 'mark' ? 'is-mark' : ''} ${dragging ? 'is-drag' : ''}`)}${__on("pointerdown", onPointerDown)}${__on("pointermove", onPointerMove)}${__on("pointerup", onPointerUp)}${__on("pointerleave", onPointerUp)}>${kind === 'other' ? (
                  __html`<div class="are-file-other"><span class="are-thumb__pdf"><span>${String(cf.ext).toUpperCase()}</span></span><strong>${cf.nombre}</strong><span class="are-small">${String(cf.ext).toLowerCase() === 'dcm' ? 'Los archivos DICOM se abren con tu visor de imágenes médicas.' : 'Descargá el archivo para verlo en tu equipo.'}</span><button type="button" class="aa-btn aa-btn--primary aa-btn--sm"${__on("click", () => download(cf))}>${__h(AaIcon, {name: "download", size: 16})}Descargar</button></div>`
                ) : (
                  __html`<div${__ref(wrapRef)} class="are-wrap"${__attr("style", wrapStyle)}${__on("click", addFinding)}>${!src && __html`<div role="status" class="aa-status-busy are-loading"><span class="aa-spinner"></span>Descifrando archivo…</div>`}${src === 'error' && __html`<p class="are-small are-loading">No se pudo abrir el archivo.</p>`}${src && src !== 'error' && kind === 'img' && (
                      __html`<img${__attr("src", src)}${__attr("alt", `${cf.nombre} de ${pac.nombre}`)} draggable="false"${__on("load", (e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h) setDims((d) => ({ ...d, [cf.id]: w / h })); })}${__attr("style", { filter: `brightness(${view.bright / 100}) contrast(${view.contrast / 100}) invert(${view.inv ? 1 : 0})` })}>`
                    )}${src && src !== 'error' && kind === 'pdf' && (
                      __html`<iframe${__attr("title", cf.nombre)}${__attr("src", src)} class="are-pdfframe"></iframe>`
                    )}${showPins && kind === 'img' && pins.map((f, k) => {
                      const on = selF === f.id;
                      return (
                        __html`<span${__attr("data-key", f.id)} class="are-pinwrap"${__attr("style", { left: `${f.x}%`, top: `${f.y}%`, transform: pinTf })}><button type="button"${__attr("class", `are-pin ${on ? 'is-on' : ''} ${f.id === flashF ? 'aa-pop' : ''}`)}${__attr("aria-label", `Hallazgo ${k + 1}${f.texto ? `: ${f.texto}` : ''}`)}${__on("click", (e) => { e.stopPropagation(); setSelF(f.id); })}>${k + 1}</button>${on && __html`<span class="are-pinlabel aa-in">${f.texto || 'Hallazgo sin descripción'}</span>`}</span>`
                      );
                    })}</div>`
                )}${mode === 'mark' && !readOnly && __html`<span class="are-stage__hint aa-in">${__h(AaIcon, {name: "target", size: 16})}Hacé clic sobre el estudio para marcar un hallazgo</span>`}</div><div class="are-adjust"><label>${__h(AaIcon, {name: "sun", size: 16})}Brillo<input type="range" min="50" max="160"${__attr("value", view.bright)}${__attr("disabled", kind !== 'img')}${__on("change", (e) => setView((v) => ({ ...v, bright: Number(e.target.value) })))}><span>${view.bright}%</span></label><label>${__h(AaIcon, {name: "contrast", size: 16})}Contraste<input type="range" min="50" max="200"${__attr("value", view.contrast)}${__attr("disabled", kind !== 'img')}${__on("change", (e) => setView((v) => ({ ...v, contrast: Number(e.target.value) })))}><span>${view.contrast}%</span></label><span class="are-grow"></span><span class="are-meta">${cf.nombre} · ${String(cf.ext).toUpperCase()} · ${fmtSize(cf.tamano)} · Subido el ${cf.subidoFecha}</span><button type="button" class="aa-linkbtn"${__on("click", () => download(cf))}>Descargar</button></div></section><aside class="are-panel"><div class="aa-card are-progress"><div class="are-row"><span>Estudios revisados</span><strong>${doneCount} de ${files.length}</strong></div><div role="progressbar" aria-label="Estudios revisados"${__attr("aria-valuemin", 0)}${__attr("aria-valuemax", files.length)}${__attr("aria-valuenow", doneCount)} class="are-bar"><div${__attr("style", { width: `${Math.round((doneCount / files.length) * 100)}%` })}></div></div></div><div class="aa-card are-status"><span class="are-kicker">Estudio actual</span><strong class="are-curname">${cf.nombre}</strong><div role="radiogroup" aria-label="Estado del estudio" class="are-okredo"><button type="button" role="radio"${__attr("aria-checked", cf.estado === 'ok')}${__attr("disabled", readOnly)}${__attr("class", `are-ok ${cf.estado === 'ok' ? 'is-on' : ''}`)}${__on("click", () => setStatus('ok'))}>${__h(AaIcon, {name: "check", size: 16, strokeWidth: 2.6})}Correcto</button><button type="button" role="radio"${__attr("aria-checked", cf.estado === 'repetir')}${__attr("disabled", readOnly)}${__attr("class", `are-redo ${cf.estado === 'repetir' ? 'is-on' : ''}`)}${__on("click", () => setStatus('repetir'))}>${__h(AaIcon, {name: "restart", size: 16})}Repetir estudio</button></div>${cf.estado === 'repetir' && (
                  __html`<div class="are-reasons aa-in"><span class="are-kicker">Motivo</span><div class="aa-actions">${REASONS.map((label) => {
                        const on = cf.motivoRepeticion === label;
                        return __html`<button${__attr("data-key", label)} type="button"${__attr("aria-pressed", on)}${__attr("disabled", readOnly)}${__attr("class", `are-reason ${on ? 'is-on' : ''}`)}${__on("click", () => setReason(label))}>${label}</button>`;
                      })}</div><span class="are-small">Al firmar el informe, se le pide al paciente que lo repita y lo vuelva a cargar.</span></div>`
                )}</div><div class="aa-card are-findings"><div class="are-row"><span class="are-kicker">Hallazgos</span><span class="are-small">${pins.length} en este estudio · ${allPins} en total</span></div>${pins.length === 0 && (
                  __html`<div class="are-nofind">${kind === 'img' ? 'Sin hallazgos en este estudio.' : 'Los hallazgos se marcan sobre imágenes JPG o PNG.'}${kind === 'img' && !readOnly && __html`<button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => setMode('mark'))}>${__h(AaIcon, {name: "target", size: 16})}Marcar un hallazgo</button>`}</div>`
                )}${pins.map((f, k) => (
                  __html`<div${__attr("data-key", f.id)}${__attr("class", `are-find ${selF === f.id ? 'is-sel' : ''} ${f.id === flashF ? 'aa-flash' : ''}`)}><button type="button" class="are-find__n"${__on("click", () => setSelF(f.id))}${__attr("aria-label", `Seleccionar hallazgo ${k + 1}`)}>${k + 1}</button><label${__attr("for", `are-f-${f.id}`)} class="aa-sr">Descripción del hallazgo ${k + 1}</label><textarea${__attr("id", `are-f-${f.id}`)}${__attr("rows", 2)}${__attr("value", f.texto)}${__attr("maxlength", 1000)}${__attr("readonly", readOnly)} placeholder="Describí el hallazgo…"${__on("focusin", () => setSelF(f.id))}${__on("change", (e) => editFinding(f, e.target.value))}${__on("focusout", () => !readOnly && saveFinding(f))}></textarea>${!readOnly && __html`<button type="button" class="are-find__x"${__attr("aria-label", `Eliminar hallazgo ${k + 1}`)} title="Eliminar"${__on("click", () => removeFinding(f))}>${__h(AaIcon, {name: "trash", size: 16})}</button>`}</div>`
                ))}</div><div class="aa-card are-ctx"><span class="are-kicker">Señales de la preevaluación</span>${!data.preevaluacion && __html`<span class="are-small">No hay preevaluación vinculada.</span>`}${data.preevaluacion && ctx.length === 0 && __html`<span class="are-small">Sin señales en las respuestas.</span>`}${ctx.map((r) => (
                  __html`<div${__attr("data-key", r.k)}${__attr("class", `are-ctx__row ${isFlagAnswer(r.respuesta) ? 'is-flag' : ''}`)}><span>${r.pregunta}</span><strong>${r.respuesta}</strong></div>`
                ))}${data.preevaluacion?.comentario && __html`<div class="are-ctx__row"><span>Comentario</span><strong>${data.preevaluacion.comentario}</strong></div>`}${__h(Link, {to: "/admin/recetas-pacientes", className: "are-ctx__link", children: __lazy(() => __html`Ver todas las respuestas →`)})}</div></aside></div>`
        )}${files.length > 0 && (
          __html`<section aria-labelledby="are-inf-t" class="aa-card are-report"><div class="are-report__head"><h2 id="are-inf-t">Informe y visita presencial</h2><span class="are-small">El paciente lo recibe en «Mis recetas» y por email.</span></div>${!sent ? (
              __html`<form${__on("submit", submit)} class="are-report__grid"><div class="are-report__col"><span id="are-dx" class="aa-label">Conclusión de la revisión</span><div role="radiogroup" aria-labelledby="are-dx" class="are-dx">${CONCLUSIONES.map((c) => (
                      __html`<button${__attr("data-key", c.value)} type="button" role="radio"${__attr("aria-checked", dx === c.value)}${__attr("class", `are-dx__opt ${dx === c.value ? 'is-on' : ''}`)}${__on("click", () => setDx(c.value))}><span class="are-dx__radio"><span></span></span><span class="are-dx__txt"><strong>${c.label}</strong><span>${c.sub}</span></span></button>`
                    ))}</div>${dx === 'apto_complementario' && (
                    __html`<div class="are-comps aa-in"><span class="aa-label">Interconsultas sugeridas</span><div class="aa-actions">${COMPS.map((label) => {
                          const on = comps.includes(label);
                          return (
                            __html`<button${__attr("data-key", label)} type="button"${__attr("aria-pressed", on)} class="aa-choice are-comp"${__on("click", () => setComps((c) => (on ? c.filter((x) => x !== label) : c.concat([label]))))}>${on && __h(AaIcon, {name: "check", size: 14, strokeWidth: 3})}${label}</button>`
                          );
                        })}</div></div>`
                  )}<label for="are-notes" class="aa-label">Mensaje para el paciente</label><textarea id="are-notes"${__attr("rows", 4)} class="aa-textarea"${__attr("value", notes)}${__attr("maxlength", 4000)}${__on("change", (e) => setNotes(e.target.value))} placeholder="Contale en palabras simples qué viste en sus estudios y cuáles son los próximos pasos."></textarea><label class="are-attach"><input type="checkbox"${__attr("checked", attach)}${__on("change", () => setAttach((v) => !v))}>Mostrarle las imágenes con los hallazgos marcados (${allPins})</label></div><div class="are-report__col"><span class="aa-label">Visita presencial ${needsVisit ? '' : '(opcional)'}</span><div class="are-center"><span class="are-center__ico">${__h(AaIcon, {name: "building", size: 22})}</span><span class="are-center__txt"><strong>Centro Always Aligners</strong><span>Primera visita · escaneo intraoral, fotos y registros</span>${data.informe?.visita && __html`<span>Ya reservada: ${shortDay(data.informe.visita.fecha)} · ${data.informe.visita.hora} h</span>`}</span></div><span id="are-slot" class="aa-label">${data.informe?.visita ? 'Cambiar horario (opcional)' : 'Horario propuesto'}</span><div role="radiogroup" aria-labelledby="are-slot" class="are-slots">${!slots && __html`<span class="are-small">Buscando horarios…</span>`}${slots && slots.length === 0 && __html`<span class="are-small">No hay horarios presenciales libres. Agregá una regla presencial en la agenda.</span>`}${slots?.map((s) => (
                      __html`<button${__attr("data-key", s.slotId)} type="button" role="radio"${__attr("aria-checked", slot?.slotId === s.slotId)} class="aa-choice are-slot"${__on("click", () => setSlot(slot?.slotId === s.slotId ? null : s))}><span>${shortDay(s.fecha)}</span><strong>${s.hora} h</strong></button>`
                    ))}</div><div class="arp-signbox"><span class="arp-signbox__ico">${__h(AaIcon, {name: "signature", size: 22})}</span><span class="arp-signbox__txt"><strong>Firma con PIN</strong><span>El informe queda registrado con fecha y hash de contenido.</span></span><label for="are-pin2" class="aa-sr">PIN de firma</label><input id="are-pin2" type="password" inputmode="numeric" autocomplete="off" class="aa-input arp-pin" placeholder="PIN"${__attr("value", pin)}${__on("change", (e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6)))}></div>${sending
                    ? __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Firmando y enviando…</div>`
                    : __html`<button type="submit"${__attr("disabled", cantSend)} class="aa-btn aa-btn--primary aa-btn--lg aa-btn--block">${sendLabel}</button>`}${redoNames.length > 0 && __html`<span class="are-small">También se le va a pedir repetir: ${redoNames.join(' y ')}.</span>`}${editingInforme && __html`<button type="button" class="aa-linkbtn"${__on("click", () => setEditingInforme(false))}>Cancelar edición</button>`}</div></form>`
            ) : (
              __html`<div class="are-sent aa-in" role="status"><div class="are-sent__head"><span class="are-sent__ok aa-pop">${__h(AaIcon, {name: "check", size: 28, strokeWidth: 2.6, pathClassName: "aa-check"})}</span><span><strong>Informe enviado a ${pac.nombre}</strong><span>${data.receta.estado === 'completada'
                        ? __html`La orden ${data.receta.codigo} pasó a <b>Completada</b>.`
                        : __html`Se le pidió repetir estudios: la orden vuelve a revisión cuando los cargue.`}</span></span></div><dl><dt>Conclusión</dt><dd>${data.informe.conclusionLabel}</dd>${data.informe.interconsultas.length > 0 && __html`<dt>Interconsultas</dt><dd>${data.informe.interconsultas.join(', ')}</dd>`}<dt>Visita</dt><dd>${data.informe.visita ? `${shortDay(data.informe.visita.fecha)} · ${data.informe.visita.hora} h · Centro Always Aligners` : 'Sin visita reservada'}</dd>${data.informe.mensaje && __html`<dt>Mensaje</dt><dd>${data.informe.mensaje}</dd>`}</dl><div class="aa-actions">${__h(Link, {to: "/admin/recetas-pacientes", className: "aa-btn aa-btn--primary", children: __lazy(() => __html`Volver a recetas pacientes`)})}${!readOnly && __html`<button type="button" class="aa-btn aa-btn--soft"${__on("click", () => setEditingInforme(true))}>Editar informe</button>`}</div></div>`
            )}</section>`
        )}</div></div>`
  );
};

const AdminRevisionEstudiosPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminRevisionEstudiosInner, {})}`)})
);

export default AdminRevisionEstudiosPage;
