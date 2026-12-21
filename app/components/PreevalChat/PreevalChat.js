import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on, ref as __ref } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import AaIcon from '../AaIcon/index.js';
const avatar = 'assets/rework/asistente-avatar.jpg';
import { buildApiUrl } from '../../config/apiConfig.js';
import { saludApi } from '../../services/saludApi.js';


const pad = (n) => String(n).padStart(2, '0');

/**
 * Chat flotante de preevaluación: cuestionario fijo y versionado que viene del
 * server (sin IA). Las respuestas se envían a la profesional con consentimiento
 * explícito y quedan en la cuenta del paciente.
 * Se controla desde afuera con `open` / `onOpenChange` para que la sección
 * de la landing pueda abrirlo.
 */
const PreevalChat = ({ open, onOpenChange }) => {
  const { isAuthenticated, user, setSession } = useAuth();
  const navigate = useNavigate();
  const [cuestionario, setCuestionario] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [consent, setConsent] = useState(false);
  const [sendError, setSendError] = useState('');
  const Q = useMemo(() => cuestionario?.preguntas || [], [cuestionario]);
  const TOTAL = Q.length + 1;

  useEffect(() => {
    let alive = true;
    saludApi.cuestionario()
      .then((data) => { if (alive) setCuestionario(data); })
      .catch(() => { if (alive) setLoadError('No pudimos cargar las preguntas. Probá de nuevo en un rato.'); });
    return () => { alive = false; };
  }, []);

  const [tipSeen, setTipSeen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [typing, setTyping] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [extra, setExtra] = useState('');
  const [finalDone, setFinalDone] = useState(false);
  const [picked, setPicked] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [sentAt, setSentAt] = useState('');

  const bodyRef = useRef(null);
  const timers = useRef([]);
  const answersRef = useRef([]);
  answersRef.current = answers;

  const later = useCallback((fn, ms) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return undefined;
    const t = setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }), 30);
    return () => clearTimeout(t);
  }, [msgs.length, typing, phase, open]);

  const push = useCallback((m) => setMsgs((list) => list.concat([m])), []);

  const botSay = useCallback((lines, done) => {
    const step = (i) => {
      if (i >= lines.length) { if (done) done(); return; }
      const line = typeof lines[i] === 'string' ? { text: lines[i] } : lines[i];
      setTyping(true);
      const wait = Math.min(1500, 520 + (line.text || '').length * 9);
      later(() => {
        setTyping(false);
        push({ from: 'bot', ...line });
        later(() => step(i + 1), 260);
      }, wait);
    };
    step(0);
  }, [later, push]);

  const askQuestion = useCallback((i) => {
    setPhase('wait');
    if (i < Q.length) {
      botSay([{ text: Q[i].q, strong: true }], () => { setQi(i); setPhase('q'); });
    } else {
      botSay(['Última pregunta, y es opcional.', { text: cuestionario?.preguntaFinal || '', strong: true }], () => setPhase('text'));
    }
  }, [botSay, Q, cuestionario]);

  const openChat = () => { if (!open) onOpenChange(true); };

  // La sección de la landing abre el chat cambiando `open` desde afuera.
  useEffect(() => {
    if (open && phase === 'idle' && (cuestionario || loadError)) {
      setTipSeen(true);
      setPhase('intro');
      later(() => botSay(cuestionario ? [
        '¡Hola! Soy la asistente virtual de Always Aligners.',
        `Te voy a hacer ${TOTAL} preguntas breves sobre respiración, habla, deglución y masticación. No hay respuestas correctas o incorrectas.`,
        'Te lleva unos 3 minutos. ¿Empezamos?',
      ] : [loadError], () => setPhase(cuestionario ? 'ready' : 'error')), 350);
    }
  }, [open, phase, later, botSay, cuestionario, loadError, TOTAL]);

  const closeChat = () => { setLoginOpen(false); onOpenChange(false); };

  const restart = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setMsgs([]); setTyping(false); setPhase('intro'); setQi(0); setAnswers([]); setExtra('');
    setFinalDone(false); setPicked(null); setLoginOpen(false); setSending(false); setSentAt('');
    setConsent(false); setSendError('');
    if (!cuestionario) { onOpenChange(false); setPhase('idle'); return; }
    later(() => botSay([`Empecemos de nuevo. Son ${TOTAL} preguntas breves. ¿Arrancamos?`], () => setPhase('ready')), 250);
  };

  const start = () => {
    setPhase('wait');
    push({ from: 'user', text: 'Comenzar' });
    later(() => askQuestion(0), 380);
  };

  const pick = (label) => {
    if (picked) return;
    setPicked(label);
    const idx = qi;
    later(() => {
      setAnswers((a) => { const copy = a.slice(); copy[idx] = label; return copy; });
      setPicked(null);
      setPhase('wait');
      push({ from: 'user', text: label });
      later(() => askQuestion(idx + 1), 380);
    }, 420);
  };

  const finishText = (txt) => {
    const t = (txt || '').trim();
    setPhase('wait'); setExtra(t); setFinalDone(true);
    push({ from: 'user', text: t || 'Nada más por ahora.' });
    later(() => botSay([
      '¡Gracias! Ya tengo todas tus respuestas.',
      { text: '', kind: 'summary' },
      isAuthenticated
        ? `${user?.name ? `${user.name.split(' ')[0]}, ya` : 'Ya'} estás dentro de tu cuenta: enviá tus respuestas a la doctora y quedan guardadas en tu perfil.`
        : 'Para enviarlas a la doctora necesito que ingreses a tu cuenta. Así quedan guardadas en tu perfil y podés coordinar tu consulta virtual.',
    ], () => setPhase('login')), 380);
  };

  const loginInline = async () => {
    const res = await fetch(buildApiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password: pass }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Email o contraseña incorrectos.');
    setSession({ user: data.user, csrfToken: data.csrfToken });
    window.dispatchEvent(new CustomEvent('userLoggedIn', { detail: data.user }));
  };

  const doSend = async () => {
    if (!consent) { setSendError('Para enviarlas, aceptá el uso de tus datos de salud.'); return; }
    if (!isAuthenticated && (!email.trim() || !pass)) { setSendError('Completá tu email y tu contraseña.'); return; }
    setSending(true); setSendError('');
    try {
      if (!isAuthenticated) await loginInline();
      await saludApi.enviarPreevaluacion({
        version: cuestionario.version,
        respuestas: answersRef.current,
        comentario: extra,
        consentimiento: true,
      });
      const d = new Date();
      setPass(''); setLoginOpen(false); setPhase('sent-wait');
      setSentAt(`hoy ${pad(d.getHours())}:${pad(d.getMinutes())}`);
      push({ from: 'bot', kind: 'sent', text: '' });
      later(() => botSay([
        '¡Listo! La doctora va a revisar tus respuestas antes de tu consulta.',
        'El próximo paso es elegir un horario disponible para tu consulta virtual.',
      ], () => setPhase('sent')), 500);
    } catch (err) {
      setSendError(err.message || 'No pudimos enviar tus respuestas. Probá de nuevo.');
    } finally {
      setSending(false);
    }
  };

  const consentBox = cuestionario && (
    __html`<label class="aa-chat-consent"><input type="checkbox"${__attr("checked", consent)}${__on("change", (e) => { setConsent(e.target.checked); setSendError(''); })}><span>${cuestionario.consentimiento.texto}</span></label>`
  );
  const errorBox = sendError && __html`<p role="alert" class="aa-chat-error">${sendError}</p>`;

  const answeredCount = answers.filter((a) => a != null).length + (finalDone ? 1 : 0);
  const pct = Math.round((answeredCount / TOTAL) * 100);
  const status = typing
    ? 'Escribiendo…'
    : (phase === 'q' || phase === 'text'
      ? `Pregunta ${Math.min((phase === 'text' ? Q.length : qi) + 1, TOTAL)} de ${TOTAL}`
      : 'En línea · responde al instante');

  const curOpts = phase === 'q' && Q[qi] ? Q[qi].o : [];
  const compact = curOpts.length <= 3 && curOpts.every((l) => l.length <= 10);
  const summary = Q.map((q, i) => ({ k: q.label, v: answers[i] || '—' })).concat([{ k: 'Comentario', v: extra ? 'Sí' : 'Sin comentarios' }]);

  return (
    __html`${!open && (
        __html`<div class="aa-chat-launcher">${!tipSeen && (
            __html`<button type="button" class="aa-chat-tip"${__on("click", openChat)}>¿Querés saber si los alineadores son para vos?</button>`
          )}<button type="button" class="aa-chat-fab aa-pulse"${__on("click", openChat)} aria-label="Abrir chat de preevaluación"><img${__attr("src", avatar)} alt=""><span class="aa-chat-fab__badge">1</span></button></div>`
      )}${open && (
        __html`<div role="dialog" aria-label="Chat de preevaluación" class="aa-chat-win"><div class="aa-chat-head"><span class="aa-chat-head__av"><img${__attr("src", avatar)} alt=""><span class="aa-chat-head__online"></span></span><span class="aa-chat-head__txt"><span class="aa-chat-head__name">Asistente Always</span><span class="aa-chat-head__status">${status}</span></span><button type="button" class="aa-chat-head__btn"${__on("click", restart)} aria-label="Reiniciar conversación">${__h(AaIcon, {name: "restart", size: 17})}</button><button type="button" class="aa-chat-head__btn"${__on("click", closeChat)} aria-label="Minimizar chat">${__h(AaIcon, {name: "close", size: 18, strokeWidth: 2.2})}</button></div><div class="aa-chat-progress"><div${__attr("style", { width: `${pct}%` })}></div></div><div class="aa-chat-body"${__ref(bodyRef)}><p class="aa-chat-note">Preevaluación funcional · Tus datos se tratan de forma confidencial</p>${msgs.map((m, i) => {
              const bot = m.from === 'bot' && !m.kind;
              const next = msgs[i + 1];
              const lastOfRun = !next || next.from !== 'bot' || !!next.kind;
              if (bot) {
                return (
                  __html`<div${__attr("data-key", i)} class="aa-msg-bot">${lastOfRun ? __html`<img${__attr("src", avatar)} alt="" class="aa-msg-av">` : __html`<span class="aa-msg-av aa-msg-av--empty"></span>`}<div class="aa-bubble-bot"${__attr("style", { fontWeight: m.strong ? 600 : 400 })}>${m.text}</div></div>`
                );
              }
              if (m.from === 'user') return __html`<div${__attr("data-key", i)} class="aa-msg-user">${m.text}</div>`;
              if (m.kind === 'summary') {
                return (
                  __html`<div${__attr("data-key", i)} class="aa-msg-card aa-msg-bot-anim"><span class="aa-msg-card__title">Resumen de tu preevaluación</span>${summary.map((sm) => (
                      __html`<span${__attr("data-key", sm.k)} class="aa-msg-card__row"><span>${sm.k}</span><strong>${sm.v}</strong></span>`
                    ))}</div>`
                );
              }
              if (m.kind === 'sent') {
                return (
                  __html`<div${__attr("data-key", i)} class="aa-msg-sent aa-msg-bot-anim"><span class="aa-msg-sent__ok aa-pop">${__h(AaIcon, {name: "check", size: 20, strokeWidth: 2.6, pathClassName: "aa-check"})}</span><span><span class="aa-msg-sent__t">Respuestas enviadas</span><span class="aa-msg-sent__s">Guardadas en tu cuenta · ${sentAt}</span></span></div>`
                );
              }
              return null;
            })}${typing && (
              __html`<div class="aa-msg-bot"><img${__attr("src", avatar)} alt="" class="aa-msg-av"><div class="aa-bubble-bot aa-typing" aria-label="La asistente está escribiendo"><span class="aa-dot"></span><span class="aa-dot"${__attr("style", { animationDelay: '.15s' })}></span><span class="aa-dot"${__attr("style", { animationDelay: '.3s' })}></span></div></div>`
            )}</div><div class="aa-chat-foot">${phase === 'ready' && !typing && (
              __html`<button type="button" class="aa-chip-in aa-btn aa-btn--primary aa-btn--block"${__on("click", start)}>Comenzar preevaluación</button>`
            )}${phase === 'q' && !typing && (
              __html`<p class="aa-chip-in aa-chat-hint">${__h(AaIcon, {name: "check", size: 14, strokeWidth: 2.2})}Elegí una opción</p><div role="radiogroup"${__attr("aria-label", Q[qi].q)} class="aa-opts"${__attr("style", { gridTemplateColumns: `repeat(${compact ? curOpts.length : 1}, minmax(0, 1fr))` })}>${curOpts.map((label, idx) => {
                    const on = picked === label;
                    return (
                      __html`<button${__attr("data-key", label)} type="button" role="radio"${__attr("aria-checked", on)}${__on("click", () => pick(label))}${__attr("class", `aa-chip-in aa-opt ${compact ? 'aa-opt--compact' : ''} ${on ? 'is-picked' : ''} ${picked && !on ? 'is-locked' : ''}`)}${__attr("style", { animationDelay: `${idx * 70}ms` })}><span class="aa-opt__key">${'ABCD'.charAt(idx)}</span><span class="aa-opt__label">${label}</span>${!compact && (
                          __html`<span class="aa-opt__radio" aria-hidden="true">${on && __h(AaIcon, {name: "check", size: 12, strokeWidth: 3.4, className: "aa-pop", pathClassName: "aa-check"})}</span>`
                        )}</button>`
                    );
                  })}</div>`
            )}${phase === 'text' && !typing && (
              __html`<div class="aa-chip-in aa-chat-input"><label for="aa-extra" class="aa-sr">Tu respuesta (opcional)</label><textarea id="aa-extra"${__attr("rows", 2)}${__attr("value", extra)}${__on("change", (e) => setExtra(e.target.value))} placeholder="Escribí tu respuesta (opcional)…"></textarea><button type="button" class="aa-chat-send"${__on("click", () => finishText(extra))} aria-label="Enviar respuesta">${__h(AaIcon, {name: "arrowRight", size: 20, strokeWidth: 2.2})}</button></div><button type="button" class="aa-linkbtn aa-chat-skip"${__on("click", () => finishText(''))}>No tengo nada más para agregar</button>`
            )}${phase === 'login' && !loginOpen && (
              isAuthenticated ? (
                sending ? (
                  __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Enviando respuestas…</div>`
                ) : (
                  __html`${consentBox}${errorBox}<button type="button" class="aa-chip-in aa-btn aa-btn--primary aa-btn--block"${__attr("disabled", !consent)}${__on("click", doSend)}>${__h(AaIcon, {name: "arrowRight", size: 18})}Enviar mis respuestas a la doctora</button>`
                )
              ) : (
                __html`<button type="button" class="aa-chip-in aa-btn aa-btn--primary aa-btn--block"${__on("click", () => { setSendError(''); setLoginOpen(true); })}>${__h(AaIcon, {name: "login", size: 18})}Ingresar a mi cuenta y enviar</button>`
              )
            )}${phase === 'sent' && !typing && (
              __html`<div class="aa-chip-in aa-chat-next"><button type="button" class="aa-btn aa-btn--primary"${__on("click", () => { closeChat(); navigate('/turnos'); })}>Coordinar consulta virtual</button><button type="button" class="aa-btn aa-btn--soft"${__on("click", closeChat)}>Cerrar</button></div>`
            )}<p class="aa-chat-disclaimer">No reemplaza la consulta profesional</p></div>${loginOpen && (
            __html`<div class="aa-chat-scrim"><div class="aa-chat-sheet"><div class="aa-modal__head"><span class="aa-modal__title"${__attr("style", { fontSize: 18 })}>Ingresá a tu cuenta</span><button type="button" class="aa-iconbtn"${__on("click", () => { if (!sending) setLoginOpen(false); })} aria-label="Cerrar">${__h(AaIcon, {name: "close", size: 16, strokeWidth: 2.2})}</button></div><p class="aa-chat-sheet__p">Al ingresar, enviamos tus ${TOTAL} respuestas a la doctora y quedan guardadas en tu perfil.</p><label for="aa-mail" class="aa-label">Email</label><input id="aa-mail" type="email" class="aa-input"${__attr("value", email)}${__on("change", (e) => setEmail(e.target.value))} placeholder="tu@email.com" autocomplete="email"><label for="aa-pass" class="aa-label">Contraseña</label><input id="aa-pass" type="password" class="aa-input"${__attr("value", pass)}${__on("change", (e) => setPass(e.target.value))} placeholder="••••••••" autocomplete="current-password">${consentBox}${errorBox}${sending ? (
                  __html`<div role="status" class="aa-status-busy"><span class="aa-spinner"></span>Enviando respuestas…</div>`
                ) : (
                  __html`<button type="button" class="aa-btn aa-btn--primary aa-btn--block"${__attr("disabled", !consent)}${__on("click", doSend)}>Ingresar y enviar respuestas</button>`
                )}<div class="aa-chat-sheet__links">${__h(Link, {to: "/forgot-password", children: __lazy(() => __html`¿Olvidaste tu contraseña?`)})}${__h(Link, {to: "/register", state: { from: '/', openPreeval: true }, style: { fontWeight: 700 }, children: __lazy(() => __html`Crear cuenta`)})}</div></div></div>`
          )}</div>`
      )}`
  );
};

export default PreevalChat;
