/*
 * Botón flotante "DEMO": cambiar de cuenta, ver los correos simulados y reiniciar los datos.
 * Es lo único que no existe en el sitio original.
 */
import { html, on, useState, useEffect } from '../lib/runtime.js';
import { DEMO_ACCOUNTS, demoLogin, demoLogout, resetDemoData, getSessionUserId, table, save, findById } from '../mock/db.js';
import { sessionPayload } from '../mock/handlers/util.js';

const hora = (s) => {
  const d = new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z'));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export default function DemoBar() {
  const [open, setOpen] = useState(false);
  const [vista, setVista] = useState('cuentas');
  const [, setTick] = useState(0);
  const current = getSessionUserId();
  const correos = table('demo_mailbox').slice().reverse();
  const sinLeer = correos.filter((c) => !c.leido).length;

  useEffect(() => {
    const onMail = () => setTick((t) => t + 1);
    window.addEventListener('aa-demo-mail', onMail);
    return () => window.removeEventListener('aa-demo-mail', onMail);
  }, []);

  // Igual que un inicio de sesión real: cookie de sesión (simulada) + datos del usuario en sessionStorage.
  const entrar = (id) => {
    demoLogin(id);
    const u = findById('users', id);
    if (u) {
      window.sessionStorage.setItem('aa_has_session', '1');
      window.sessionStorage.setItem('user', JSON.stringify(sessionPayload(u)));
    }
    window.location.hash = id === 8 || id === 5 ? '#/admin' : '#/my-courses';
    window.location.reload();
  };
  const salir = () => { demoLogout(); window.location.hash = '#/'; window.location.reload(); };
  const reiniciar = () => {
    if (window.confirm('¿Reiniciar la demo? Se borran los cambios hechos en este navegador.')) resetDemoData();
  };
  const abrirCorreos = () => {
    setVista('correos');
    correos.forEach((c) => { c.leido = 1; });
    save();
  };

  const panelCuentas = html`<p class="aa-demo__label">Entrar como</p>
${DEMO_ACCOUNTS.map((a) => html`<button type="button" class="aa-demo__btn${current === a.id ? ' is-current' : ''}"${on('click', () => entrar(a.id))}><strong>${a.rol}</strong><span>${a.email} · contraseña: ${a.password}</span></button>`)}
${current ? html`<button type="button" class="aa-demo__link"${on('click', salir)}>Cerrar sesión</button>` : ''}
<button type="button" class="aa-demo__link"${on('click', abrirCorreos)}>Correos simulados${sinLeer ? html` <span class="aa-demo__count">${sinLeer}</span>` : ''}</button>
<button type="button" class="aa-demo__link aa-demo__link--danger"${on('click', reiniciar)}>Reiniciar datos de la demo</button>`;

  const panelCorreos = html`<button type="button" class="aa-demo__link aa-demo__back"${on('click', () => setVista('cuentas'))}>← Volver</button>
<p class="aa-demo__label">Correos simulados</p>
${correos.length === 0 ? html`<p class="aa-demo__text">Todavía no hay correos. Acá aparecen los que el sitio real mandaría (recuperar contraseña, compras, turnos).</p>` : html`<div class="aa-demo__mails">${correos.map((c) => html`<div class="aa-demo__mail">
<div class="aa-demo__mail-head"><strong>${c.subject}</strong><span>${hora(c.created_at)}</span></div>
<div class="aa-demo__mail-to">Para: ${c.to}</div>
<p>${c.text}</p>
${c.link ? html`<a class="aa-demo__mail-link" href="${c.link}"${on('click', () => setOpen(false))}>${c.linkLabel || 'Abrir enlace'}</a>` : ''}
</div>`)}</div>`}`;

  return html`<div class="aa-demo${open ? ' is-open' : ''}">
<button type="button" class="aa-demo__toggle"${on('click', () => setOpen(!open))} aria-expanded="${open}">DEMO${sinLeer ? html`<span class="aa-demo__dot" aria-label="${sinLeer} correos sin leer"></span>` : ''}</button>
${open ? html`<div class="aa-demo__panel" role="dialog" aria-label="Opciones de la demo">
<p class="aa-demo__title">Versión de demostración</p>
<p class="aa-demo__text">Los datos son de ejemplo y se guardan solo en este navegador. Los pagos y correos son simulados.</p>
${vista === 'correos' ? panelCorreos : panelCuentas}
</div>` : ''}
</div>`;
}
