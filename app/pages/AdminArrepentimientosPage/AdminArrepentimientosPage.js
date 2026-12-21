import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { Badge, Button, Spinner, Table } from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import { AdminNotificationsProvider } from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';
import { legalApi } from '../../services/legalApi.js';


const ACCESO = [PERMISSION_IDS.VER_PEDIDOS];
const fecha = (v) => new Date(v).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });

const Contenido = () => {
  const { user } = useAdminGuard({ anyOf: ACCESO });
  const navigate = useNavigate();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const puedeResolver = hasPermission(user, PERMISSION_IDS.GESTIONAR_PEDIDOS);

  const cargar = useCallback(() => legalApi.arrepentimientos()
    .then((r) => { setLista(r.solicitudes); setError(''); })
    .catch((err) => { setLista((l) => l || []); setError(err.message); }), []);
  useEffect(() => { cargar(); }, [cargar]);

  const resolver = async (s) => {
    if (!window.confirm(`¿Marcar ${s.codigo} como resuelta? El reembolso se hace aparte, desde Mercado Pago.`)) return;
    try {
      await legalApi.resolver(s.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    __html`<div class="admin-page">${__h(AdminSidebar, {activeKey: "arrepentimientos", onNavigate: (item) => navigate(item.path)})}<div class="admin-content p-4"><h1 class="h3 mb-1">Arrepentimientos</h1><p class="text-muted">Pedidos enviados desde el botón de arrepentimiento. Marcalos como resueltos cuando hayas respondido y, si corresponde, devuelto el dinero en Mercado Pago.</p>${error && __html`<div class="alert alert-danger" role="alert">${error}</div>`}<div class="bg-white border rounded-3 p-3">${!lista && __h(Spinner, {animation: "border", role: "status", children: __lazy(() => __html`<span class="visually-hidden">Cargando</span>`)})}${lista?.length === 0 && !error && __html`<p class="mb-0">Todavía no hay solicitudes.</p>`}${lista?.length > 0 && (
            __h(Table, {responsive: true, hover: true, className: "align-middle mb-0", children: __lazy(() => __html`<thead><tr><th>Código</th><th>Fecha</th><th>Cliente</th><th>Compra</th><th>Estado</th><th><span class="visually-hidden">Acciones</span></th></tr></thead><tbody>${lista.map((s) => (
                  __html`<tr${__attr("data-key", s.id)}><td class="text-nowrap">${s.codigo}</td><td class="text-nowrap">${fecha(s.created_at)}</td><td>${s.nombre}<br><a${__attr("href", `mailto:${s.email}`)}>${s.email}</a>${s.telefono && __html`<br>${s.telefono}`}</td><td>${s.compra}${s.detalle && __html`<small class="d-block text-muted">${s.detalle}</small>`}</td><td>${__h(Badge, {bg: s.estado === 'resuelta' ? 'success' : 'warning', text: s.estado === 'resuelta' ? undefined : 'dark', children: __lazy(() => __html`${s.estado === 'resuelta' ? 'Resuelta' : 'Pendiente'}`)})}</td><td>${s.estado === 'pendiente' && puedeResolver && __h(Button, {size: "sm", variant: "outline-primary", onClick: () => resolver(s), children: __lazy(() => __html`Marcar resuelta`)})}</td></tr>`
                ))}</tbody>`)})
          )}</div></div></div>`
  );
};

const AdminArrepentimientosPage = () => __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(Contenido, {})}`)});

export default AdminArrepentimientosPage;
