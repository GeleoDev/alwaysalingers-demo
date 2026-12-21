import { html as __html, h as __h, lazyChildren as __lazy, ref as __ref, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useRef, useState } from '../../lib/runtime.js';
import { PropTypes as PropTypes } from '../../lib/vendor.js';
import { Nav } from '../../lib/rb.js';
import { classNames as classNames } from '../../lib/vendor.js';
import { useAuth } from '../../context/AuthContext.js';
import { hasAnyPermission, hasClinicalPermission, hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';


const navItems = [
  { 
    eventKey: 'dashboard', 
    label: 'Dashboard', 
    icon: 'bi-speedometer2', 
    path: '/admin',
    permissionId: PERMISSION_IDS.PANEL_ADMIN,
  },
  { 
    eventKey: 'users', 
    label: 'Usuarios', 
    icon: 'bi-people', 
    path: '/admin/users',
    permissionId: PERMISSION_IDS.VER_USUARIOS,
  },
  { 
    eventKey: 'roles', 
    label: 'Roles', 
    icon: 'bi-shield-check', 
    path: '/admin/roles',
    permissionIds: [
      PERMISSION_IDS.VER_ROLES,
      PERMISSION_IDS.CREAR_ROLES,
      PERMISSION_IDS.EDITAR_ROLES,
      PERMISSION_IDS.ELIMINAR_ROLES,
    ],
  },
  { 
    eventKey: 'courses', 
    label: 'Cursos', 
    icon: 'bi-mortarboard', 
    path: '/admin/courses',
    permissionId: PERMISSION_IDS.VER_PANEL_CURSOS,
  },
  { 
    eventKey: 'events', 
    label: 'Eventos', 
    icon: 'bi-calendar3', 
    path: '/admin/events',
    permissionId: PERMISSION_IDS.PANEL_EVENTOS,
  },
  { 
    eventKey: 'items', 
    label: 'Items', 
    icon: 'bi-box-seam', 
    path: '/admin/items',
    permissionId: PERMISSION_IDS.PANEL_ITEMS,
  },
  { 
    eventKey: 'asesorias', 
    label: 'Asesorías', 
    icon: 'bi-chat-dots', 
    path: '/admin/asesorias',
    permissionId: PERMISSION_IDS.PANEL_ASESORIAS,
  },
  { 
    eventKey: 'profesores', 
    label: 'Profesores', 
    icon: 'bi-person-badge', 
    path: '/admin/profesores',
    permissionId: PERMISSION_IDS.VER_PROFESORES,
  },
  { 
    eventKey: 'newsletters', 
    label: 'Newsletters', 
    icon: 'bi-envelope-paper', 
    path: '/admin/newsletters',
    permissionId: PERMISSION_IDS.PANEL_NEWSLETTER,
  },
  { 
    eventKey: 'pruebas', 
    label: 'Pruebas', 
    icon: 'bi-flask', 
    path: '/admin/pruebas',
    permissionId: PERMISSION_IDS.TESTER,
  },
  { 
    eventKey: 'mailing', 
    label: 'Mailing', 
    icon: 'bi-envelope-at', 
    path: '/admin/mailing',
    permissionId: PERMISSION_IDS.PANEL_MAILING,
  },
  { 
    eventKey: 'products', 
    label: 'Productos', 
    icon: 'bi-cart', 
    path: '/admin/products',
    permissionId: PERMISSION_IDS.PANEL_PRODUCTOS,
  },
  { 
    eventKey: 'orders', 
    label: 'Pedidos', 
    icon: 'bi-bag-check', 
    path: '/admin/orders',
    permissionId: PERMISSION_IDS.VER_PEDIDOS,
  },
  { 
    eventKey: 'arrepentimientos', 
    label: 'Arrepentimientos', 
    icon: 'bi-arrow-counterclockwise', 
    path: '/admin/arrepentimientos',
    permissionId: PERMISSION_IDS.VER_PEDIDOS,
  },
  { 
    eventKey: 'reports', 
    label: 'Reportes', 
    icon: 'bi-bar-chart', 
    path: '/admin/reports',
    permissionIds: [
      PERMISSION_IDS.PANEL_REPORTES,
      PERMISSION_IDS.VER_REPORTES,
      PERMISSION_IDS.PANEL_ADMIN,
    ],
  },
  /* Módulo de salud: solo con el permiso clínico asignado (Admin no lo hereda). */
  {
    eventKey: 'recetas-pacientes',
    label: 'Pacientes y turnos',
    icon: 'bi-file-earmark-medical',
    path: '/admin/recetas-pacientes',
    clinicalPermissionId: PERMISSION_IDS.PANEL_SALUD,
    group: 'Pacientes',
  },
];

const AdminSidebar = ({ activeKey = 'dashboard', onNavigate }) => {
  const { user } = useAuth();
  // En pantallas chicas el menú se abre con un botón; en escritorio está siempre visible.
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Filtrar items según permisos; sin ID válido no se muestra (evita exponer secciones por error)
  const visibleItems = navItems.filter((item) => {
    if (item.clinicalPermissionId) return hasClinicalPermission(user, item.clinicalPermissionId);
    if (Array.isArray(item.permissionIds) && item.permissionIds.length > 0) {
      const valid = item.permissionIds.every((id) => typeof id === 'number' && !Number.isNaN(id));
      if (!valid) return false;
      return hasAnyPermission(user, item.permissionIds);
    }
    const id = item.permissionId;
    if (typeof id !== 'number' || Number.isNaN(id)) return false;
    return hasPermission(user, id);
  });

  const activeItem = visibleItems.find((item) => item.eventKey === activeKey);

  const handleSelect = (item) => {
    setIsOpen(false);
    onNavigate?.(item);
  };

  return (
    __html`<div class="admin-mobilebar"><button type="button"${__ref(toggleRef)} class="admin-mobilebar__btn"${__attr("aria-expanded", isOpen)} aria-controls="admin-sidebar"${__on("click", () => setIsOpen((open) => !open))}><i${__attr("class", `bi ${isOpen ? 'bi-x-lg' : 'bi-layout-sidebar'}`)} aria-hidden="true"></i><span>Menú del panel</span></button>${activeItem ? __html`<span class="admin-mobilebar__current">${activeItem.label}</span>` : null}</div><div${__attr("class", classNames('admin-sidebar-backdrop', { 'is-open': isOpen }))}${__on("click", () => setIsOpen(false))} aria-hidden="true"></div><aside id="admin-sidebar"${__attr("class", classNames('admin-sidebar d-flex flex-column', { 'is-open': isOpen }))}><div class="sidebar-header px-4 py-4"><h2 class="sidebar-title mb-0 text-white">Panel Admin</h2><p class="sidebar-subtitle text-white-50 mb-0">Gestión integral</p></div><div class="sidebar-nav-container">${__h(Nav, {className: "flex-column px-2 py-3 gap-1", variant: "pills", activeKey: activeKey, children: __lazy(() => __html`${visibleItems.map((item, idx) => (
            __h(Nav.Item, {children: __lazy(() => __html`${item.group && item.group !== visibleItems[idx - 1]?.group ? (
                __html`<p class="sidebar-group-label">${item.group}</p>`
              ) : null}${__h(Nav.Link, {eventKey: item.eventKey, onClick: () => handleSelect(item), className: classNames('d-flex align-items-center gap-2 sidebar-link', {
                  active: activeKey === item.eventKey,
                }), children: __lazy(() => __html`<i${__attr("class", `bi ${item.icon} fs-5`)}></i><span class="fw-semibold">${item.label}</span>${item.badge ? __html`<span class="sidebar-badge">${item.badge}</span>` : null}`)})}`)}, item.eventKey)
          ))}`)})}</div></aside>`
  );
};

AdminSidebar.propTypes = {
  activeKey: PropTypes.string,
  onNavigate: PropTypes.func,
};

export default AdminSidebar;

