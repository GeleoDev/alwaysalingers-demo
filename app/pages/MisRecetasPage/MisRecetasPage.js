import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on, ref as __ref } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import AaIcon from '../../components/AaIcon/index.js';
const logoImg = 'assets/rework/logo.png';
import { saludApi } from '../../services/saludApi.js';



const ST = {
  pendiente: { label: 'Estudios pendientes de carga', cls: 'aa-pill--amber' },
  cargada: { label: 'Estudios cargados · en revisión', cls: 'aa-pill--blue' },
  completada: { label: 'Completada', cls: 'aa-pill--green' },
  sinCarga: { label: 'Receta emitida', cls: 'aa-pill--green' },
};
const statusOf = (r) => (!r.requiereCarga ? 'sinCarga' : r.estado);
const isPending = (r) => statusOf(r) === 'pendiente';

const ACCEPT = '.jpg,.jpeg,.png,.pdf,.dcm,.zip';
const MAX_MB = 200;
const MAX_FILES = 10;
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const extOf = (name) => (name.split('.').pop() || '').toUpperCase();

/* QR decorativo (no escaneable) generado a partir del código. La validez real se consulta en /verificar. */
const buildQr = (seed) => {
  const cells = [];
  for (let y = 0; y < 15; y += 1) {
    for (let x = 0; x < 15; x += 1) {
      const finder = (x < 4 && y < 4) || (x > 10 && y < 4) || (x < 4 && y > 10);
      let on;
      if (finder) {
        const fx = x > 10 ? x - 11 : x;
        const fy = y > 10 ? y - 11 : y;
        on = fx === 0 || fx === 3 || fy === 0 || fy === 3 || (fx > 0 && fx < 3 && fy > 0 && fy < 3);
      } else {
        on = ((x * 31 + y * 17 + seed + x * y) % 5) < 2;
      }
      cells.push(on);
    }
  }
  return cells;
};
const seedOf = (code) => [...code].reduce((a, c) => a + c.charCodeAt(0), 0);

/** Mis recetas del paciente: recetas reales y carga cifrada de estudios. */
const MisRecetasPage = () => {
  const { user } = useAuth();
  const patientName = [user?.name, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Paciente';
  const [recetas, setRecetas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [selCode, setSelCode] = useState(null);
  const [files, setFiles] = useState([]);
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const { recetas: rows } = await saludApi.misRecetas();
      setRecetas(rows || []);
      setSelCode((c) => c || rows?.[0]?.codigo || null);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const replace = (r) => setRecetas((rows) => rows.map((x) => (x.codigo === r.codigo ? r : x)));

  const cur = recetas.find((r) => r.codigo === selCode) || null;
  const curStatus = cur ? statusOf(cur) : null;
  const qr = useMemo(() => buildQr(cur ? seedOf(cur.codigo) : 0), [cur]);

  // Al abrir una receta nueva, el server la marca como vista.
  useEffect(() => {
    if (!cur?.nueva) return;
    saludApi.miReceta(cur.codigo).then(({ receta }) => replace({ ...receta, nueva: false })).catch(() => {});
  }, [cur?.codigo, cur?.nueva]); // eslint-disable-line react-hooks/exhaustive-deps

  const inFilter = (r) => filter === 'all' || (filter === 'pending' ? isPending(r) : !isPending(r));
  const count = (f) => recetas.filter((r) => f === 'all' || (f === 'pending' ? isPending(r) : !isPending(r))).length;
  const list = recetas.filter(inFilter);

  const pick = (codigo) => {
    if (progress !== null) return;
    setSelCode(codigo); setFiles([]); setUploadError(''); setConsent(false);
  };

  const addFiles = (incoming) => {
    setUploadError('');
    const ok = [];
    Array.from(incoming || []).forEach((f) => {
      if (!ACCEPT.split(',').includes(`.${extOf(f.name).toLowerCase()}`)) setUploadError(`"${f.name}" no es un formato aceptado.`);
      else if (f.size > MAX_MB * 1048576) setUploadError(`"${f.name}" supera los ${MAX_MB} MB.`);
      else ok.push(f);
    });
    setFiles((prev) => {
      const merged = prev.concat(ok.filter((f) => !prev.some((p) => p.name === f.name && p.size === f.size)));
      if (merged.length > MAX_FILES) setUploadError(`Podés subir hasta ${MAX_FILES} archivos por vez.`);
      return merged.slice(0, MAX_FILES);
    });
  };

  const doUpload = async () => {
    if (!files.length || !consent || !cur) return;
    setProgress(0); setUploadError('');
    try {
      const { receta } = await saludApi.subirEstudios(cur.codigo, files, setProgress);
      replace(receta);
      setFiles([]); setConsent(false);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setProgress(null);
    }
  };

  const canUpload = cur?.requiereCarga && cur.estado === 'pendiente';
  const doc = cur?.profesional || {};

  return (
    __html`<div class="aa-page rx-page"><section class="aa-pagehead"><div class="aa-pagehead__inner"><nav aria-label="Ruta" class="aa-crumbs">${__h(Link, {to: "/", children: __lazy(() => __html`Inicio`)})} <span aria-hidden="true">/</span> Mi cuenta <span aria-hidden="true">/</span> Mis recetas</nav><h1>Mis recetas</h1><p>Recetas y órdenes de estudio emitidas por tu profesional de Always Aligners.</p><div role="tablist" aria-label="Filtrar recetas" class="aa-tabs">${[['all', 'Todas'], ['pending', 'Pendientes'], ['done', 'Completadas']].map(([k, label]) => (
              __html`<button${__attr("data-key", k)} type="button" role="tab"${__attr("aria-selected", filter === k)} class="aa-tab"${__on("click", () => setFilter(k))}>${label}<span class="aa-tab__count">${count(k)}</span></button>`
            ))}</div></div></section><main class="aa-main">${error && __html`<p role="alert" class="aa-mockbar rx-error">${__h(AaIcon, {name: "alert", size: 16})}${error}</p>`}${loading && __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Cargando tus recetas…</div>`}${!loading && !error && recetas.length === 0 && (
          __html`<div class="rx-empty aa-in"><span class="rx-drop__ico">${__h(AaIcon, {name: "doc", size: 26})}</span><strong>Todavía no tenés recetas</strong><span>Cuando la doctora emita una receta u orden de estudios después de tu consulta, la vas a ver acá.</span>${__h(Link, {to: "/mis-turnos", className: "aa-btn aa-btn--primary", children: __lazy(() => __html`Ver mis turnos`)})}</div>`
        )}${!loading && cur && (
          __html`<div class="rx-layout"><div class="rx-list">${list.map((r, k) => {
                const st = ST[statusOf(r)];
                return (
                  __html`<button${__attr("data-key", r.codigo)} type="button"${__attr("class", `rx-item aa-in ${selCode === r.codigo ? 'is-sel' : ''}`)}${__attr("style", { animationDelay: `${k * 60}ms` })}${__attr("aria-pressed", selCode === r.codigo)}${__on("click", () => pick(r.codigo))}><span class="rx-item__top"><span class="rx-item__ico">${__h(AaIcon, {name: "doc", size: 20})}</span><span class="rx-item__ttl"><strong>${r.tipoLabel}</strong><span>${r.fecha} · N.º ${r.codigo}</span></span>${r.nueva && __html`<span class="aa-pill aa-pill--red">Nueva</span>`}</span><span class="rx-item__sum">${r.items.join(' · ')}</span><span${__attr("class", `aa-pill ${st.cls} rx-item__st`)}>${r.repetir.length && r.estado === 'pendiente' ? 'Hay estudios para repetir' : st.label}</span></button>`
                );
              })}${list.length === 0 && __html`<p class="rx-muted">No hay recetas en este filtro.</p>`}</div><div class="rx-docwrap"><div class="rx-toolbar"><span class="rx-verified">${__h(AaIcon, {name: "shield", size: 18})}Firmada con PIN por la profesional</span><span class="aa-actions"><button type="button" class="aa-btn aa-btn--soft aa-btn--sm"${__on("click", () => window.print())}>${__h(AaIcon, {name: "print", size: 16})}Imprimir</button><button type="button" class="aa-btn aa-btn--primary aa-btn--sm"${__on("click", () => window.print())} title="Elegí «Guardar como PDF» en el diálogo de impresión">${__h(AaIcon, {name: "download", size: 16})}Descargar PDF</button></span></div><article${__attr("data-key", cur.codigo)} class="rx-doc aa-in" aria-label="Vista previa del documento"><span aria-hidden="true" class="rx-doc__band"></span><header class="rx-doc__head"><img${__attr("src", logoImg)} alt="Always Aligners"><div><strong>${doc.nombre}</strong>${doc.especialidad}<br>${doc.matricula || 'Matrícula a confirmar'}</div></header><div class="rx-doc__title"><h2>${cur.tipoLabel}</h2><span>N.º ${cur.codigo} · ${cur.fecha}</span></div><dl class="rx-doc__patient"><div><dt>Paciente</dt><dd>${patientName}</dd></div><div><dt>Email</dt><dd>${user?.email || '—'}</dd></div></dl><div class="rx-doc__rp"><span aria-hidden="true">Rp/</span><ol>${cur.items.map((it) => __html`<li${__attr("data-key", it)}>${it}</li>`)}</ol></div><div class="rx-doc__notes">${cur.diagnostico && __html`<p><strong>Diagnóstico presuntivo:</strong> ${cur.diagnostico}</p>`}${cur.indicaciones && __html`<p><strong>Indicaciones:</strong> ${cur.indicaciones}</p>`}</div><footer class="rx-doc__foot"><div class="rx-doc__qrbox"><div class="rx-qr" role="img" aria-label="Código de verificación">${qr.map((on, i) => __html`<span${__attr("data-key", i)}${__attr("style", { background: on ? '#0A2A66' : '#FFFFFF' })}></span>`)}</div><span>Código de verificación<br><strong>${cur.codigo}</strong><br>Validá en alwaysaligners.com/verificar</span></div><div class="rx-sign"><span class="rx-sign__line"></span><strong>${doc.nombre}</strong><span>Firmada · ${cur.fecha}</span></div></footer></article>${cur.informe && (
                __html`<div class="rx-informe aa-in"><div class="rx-upload__head"><h3>Informe de la doctora</h3><span class="aa-pill aa-pill--green">${cur.informe.conclusion}</span></div>${cur.informe.mensaje && __html`<p>${cur.informe.mensaje}</p>`}${cur.informe.interconsultas.length > 0 && __html`<p><strong>Interconsultas:</strong> ${cur.informe.interconsultas.join(', ')}</p>`}${__h(Link, {to: "/mis-turnos", className: "aa-btn aa-btn--soft aa-btn--sm", children: __lazy(() => __html`Ver mis turnos`)})}</div>`
              )}${cur.requiereCarga && (
                __html`<div class="rx-upload"><div class="rx-upload__head"><h3>${cur.repetir.length ? 'Volvé a subir estos estudios' : 'Subí tus estudios'}</h3><span>Se guardan cifrados y solo los ve tu profesional</span></div>${cur.repetir.length > 0 && cur.estado === 'pendiente' && (
                    __html`<ul class="rx-repeat">${cur.repetir.map((f) => __html`<li${__attr("data-key", f.id)}>${__h(AaIcon, {name: "alert", size: 16})}<span><strong>${f.nombre}</strong>${f.motivo ? ` · ${f.motivo}` : ''}</span></li>`)}</ul>`
                  )}${canUpload && progress === null && (
                    __html`<div${__attr("class", `rx-drop ${drag ? 'is-drag' : ''}`)}${__on("dragover", (e) => { e.preventDefault(); setDrag(true); })}${__on("dragleave", () => setDrag(false))}${__on("drop", (e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); })}><span class="rx-drop__ico">${__h(AaIcon, {name: "upload", size: 26})}</span><strong>Arrastrá tus archivos acá</strong><span>DICOM, JPG, PNG, PDF o ZIP · hasta ${MAX_MB} MB por archivo</span><input${__ref(inputRef)} type="file" multiple${__attr("accept", ACCEPT)} hidden${__on("change", (e) => { addFiles(e.target.files); e.target.value = ''; })}><button type="button" class="aa-btn aa-btn--primary"${__on("click", () => inputRef.current?.click())}>Seleccionar archivos</button></div>${files.length > 0 && (
                        __html`<div class="rx-files aa-in">${files.map((f) => (
                            __html`<div${__attr("data-key", `${f.name}-${f.size}`)} class="rx-file"><span class="rx-file__ext">${extOf(f.name)}</span><span class="rx-file__body"><span class="rx-file__row"><span>${f.name}</span><span>${fmtSize(f.size)}</span></span></span><button type="button" class="aa-iconbtn"${__attr("aria-label", `Quitar ${f.name}`)}${__on("click", () => setFiles((p) => p.filter((x) => x !== f)))}>${__h(AaIcon, {name: "close", size: 14})}</button></div>`
                          ))}<label class="rx-consent"><input type="checkbox"${__attr("checked", consent)}${__on("change", (e) => setConsent(e.target.checked))}><span>Autorizo a Always Aligners a guardar estos estudios médicos de forma privada y cifrada, para que mi profesional los revise.</span></label><button type="button" class="aa-btn aa-btn--primary"${__attr("disabled", !consent)}${__on("click", doUpload)}>Subir ${files.length === 1 ? 'archivo' : `${files.length} archivos`}</button></div>`
                      )}`
                  )}${progress !== null && (
                    __html`<div class="rx-files aa-in" role="status"><div class="rx-file"><span class="rx-file__ext">${__h(AaIcon, {name: "upload", size: 16})}</span><span class="rx-file__body"><span class="rx-file__row"><span>Subiendo ${files.length} ${files.length === 1 ? 'archivo' : 'archivos'}…</span><span>${Math.round(progress * 100)}%</span></span><span class="rx-file__bar"><span${__attr("style", { width: `${progress * 100}%`, background: progress >= 1 ? '#1E9E63' : '#1A5FC4' })}></span></span></span></div></div>`
                  )}${uploadError && __html`<p role="alert" class="rx-upload__error">${uploadError}</p>`}${!canUpload && cur.archivos.length > 0 && (
                    __html`<div class="rx-uploaded aa-in"><span class="rx-uploaded__ok aa-pop">${__h(AaIcon, {name: "check", size: 20, strokeWidth: 2.6, pathClassName: "aa-check"})}</span><span><strong>${cur.archivos.length === 1 ? 'Estudio cargado' : `${cur.archivos.length} estudios cargados`}</strong><span>${curStatus === 'completada' ? 'La doctora ya los revisó.' : 'La doctora ya puede revisarlos. Te avisamos por email.'}</span></span></div>`
                  )}</div>`
              )}</div></div>`
        )}</main></div>`
  );
};

export default MisRecetasPage;
