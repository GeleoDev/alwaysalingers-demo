import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import {
  Alert,
  Badge,
  Button,
  Card,
  Form,
  Modal,
  Nav,
  Spinner,
  Table,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import { buildApiUrl } from '../../config/apiConfig.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';

import { logError, warn } from '../../utils/logger.js';

const AdminUsuariosPageInner = () => {
  const { user, token } = useAdminGuard();
  const navigate = useNavigate();
  const { notify } = useAdminNotifications();

  const canViewUsers = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_USUARIOS), [user]);

  useEffect(() => {
    if (user && !canViewUsers) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para gestionar usuarios.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, canViewUsers, navigate, notify]);

  // Estados de usuarios
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [usersPerPage] = useState(10);
  const [selectedUsers, setSelectedUsers] = useState([]);

  // Estados de estadísticas
  const [stats, setStats] = useState({
    totalUsers: 0,
    adminUsers: 0,
    onlineUsers: 0,
  });

  // Estados de roles (solo para el select del modal)
  const [roles, setRoles] = useState([]);

  // Estados de modales
  const [showViewUserModal, setShowViewUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [viewModalTab, setViewModalTab] = useState('perfil');
  const [adminActivity, setAdminActivity] = useState(null);
  const [adminActivityLoading, setAdminActivityLoading] = useState(false);
  const [adminActivityError, setAdminActivityError] = useState(null);
  const [resendingOrderId, setResendingOrderId] = useState(null);

  // Estados de formularios
  const [userForm, setUserForm] = useState({
    nombre: '',
    apellido: '',
    email: '',
    role: '',
    status: 'active',
  });

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }),
    [token],
  );

  const loadUserAdminActivity = useCallback(
    async (userId) => {
      if (!token || !userId) return;
      setAdminActivityLoading(true);
      setAdminActivityError(null);
      try {
        const response = await fetch(buildApiUrl(`/api/admin/users/${userId}/activity`), {
          headers: authHeaders,
        });
        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.error || `Error ${response.status}`);
        }
        const data = await response.json();
        setAdminActivity(data);
      } catch (error) {
        logError('[AdminUsuarios] admin user activity:', error);
        setAdminActivityError(error.message || 'No se pudo cargar la actividad del usuario');
      } finally {
        setAdminActivityLoading(false);
      }
    },
    [token, authHeaders],
  );

  const closeViewUserModal = useCallback(() => {
    setShowViewUserModal(false);
    setAdminActivity(null);
    setAdminActivityError(null);
    setViewModalTab('perfil');
  }, []);

  // Cargar estadísticas de usuarios conectados
  const loadOnlineStats = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(buildApiUrl('/api/online/stats'), {
        headers: authHeaders,
      });
      if (!response.ok) {
        warn('[AdminUsuarios] Error obteniendo estadísticas online:', response.status);
        return;
      }
      const data = await response.json();
      setStats((prevStats) => ({
        ...prevStats,
        onlineUsers: data.totalOnline || 0,
      }));
    } catch (error) {
      logError('[AdminUsuarios] Error cargando estadísticas online:', error);
      // No mostrar notificación para evitar spam, solo loguear el error
    }
  }, [token, authHeaders]);

  // Cargar usuarios
  const loadUsers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl('/api/user'), {
        headers: authHeaders,
      });
      if (!response.ok) throw new Error(`Error ${response.status}`);
      const data = await response.json();
      const usersList = (data.users || []).map((u) => ({
        ...u,
        name: u.nombre || u.name || '',
        lastName: u.apellido || u.lastName || '',
        status: u.status || (u.activo ? 'active' : 'inactive'),
        role: u.role?.nombre || u.rol?.nombre || u.role || u.rol || '',
      }));
      setUsers(usersList);
      setStats((prevStats) => ({
        totalUsers: usersList.length,
        adminUsers: usersList.filter((u) => {
          const role = typeof u.role === 'object' ? u.role?.nombre : u.role || u.rol?.nombre || u.rol || '';
          const roleName = role.toString().toLowerCase();
          return roleName.includes('admin');
        }).length,
        onlineUsers: prevStats.onlineUsers, // Mantener el valor actual mientras se carga
      }));
      // Cargar estadísticas de usuarios conectados después de cargar usuarios
      await loadOnlineStats();
    } catch (error) {
      logError('[AdminUsuarios] Error loading users:', error);
      notify({
        title: 'Error al cargar usuarios',
        message: 'No se pudieron cargar los usuarios.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders, notify, loadOnlineStats]);

  // Cargar roles (solo para el select del modal)
  const loadRoles = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(buildApiUrl('/api/roles'), {
        headers: authHeaders,
      });
      if (!response.ok) throw new Error(`Error ${response.status}`);
      const data = await response.json();
      setRoles(data.roles || []);
    } catch (error) {
      logError('[AdminUsuarios] Error loading roles:', error);
    }
  }, [token, authHeaders]);

  useEffect(() => {
    loadUsers();
    loadRoles();
  }, [loadUsers, loadRoles]);

  // Actualizar estadísticas de usuarios conectados periódicamente (cada 10 segundos)
  useEffect(() => {
    if (!token) return;

    // Cargar inmediatamente
    loadOnlineStats();

    // Configurar intervalo para actualizar cada 10 segundos
    const intervalId = setInterval(() => {
      loadOnlineStats();
    }, 10000); // 10 segundos

    // Limpiar intervalo al desmontar
    return () => {
      clearInterval(intervalId);
    };
  }, [token, loadOnlineStats]);

  // Filtrar usuarios
  useEffect(() => {
    let filtered = [...users];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          (u.name || u.nombre || '').toLowerCase().includes(term) ||
          (u.email || '').toLowerCase().includes(term) ||
          String(u.id || '').includes(term),
      );
    }

    if (roleFilter) {
      filtered = filtered.filter((u) => {
        const userRole = typeof u.role === 'object' ? u.role?.nombre : u.role || u.rol?.nombre || u.rol || '';
        return userRole.toLowerCase() === roleFilter.toLowerCase();
      });
    }

    if (statusFilter) {
      filtered = filtered.filter((u) => {
        const status = (u.status || u.estado || 'active').toLowerCase();
        return status === statusFilter.toLowerCase();
      });
    }

    setFilteredUsers(filtered);
    setCurrentPage(1);
  }, [users, searchTerm, roleFilter, statusFilter]);

  // Paginación
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * usersPerPage;
    return filteredUsers.slice(start, start + usersPerPage);
  }, [filteredUsers, currentPage, usersPerPage]);

  // Handlers de usuarios
  const handleViewUser = (userRow) => {
    setSelectedUser(userRow);
    setViewModalTab('perfil');
    setAdminActivity(null);
    setAdminActivityError(null);
    setShowViewUserModal(true);
    loadUserAdminActivity(userRow.id);
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    const roleName = typeof user.role === 'object' ? user.role?.nombre : user.role || user.rol?.nombre || user.rol || '';
    setUserForm({
      nombre: user.name || user.nombre || '',
      apellido: user.lastName || user.apellido || '',
      email: user.email || '',
      role: roleName,
      status: user.status || (user.activo ? 'active' : 'inactive') || 'active',
    });
    setShowEditUserModal(true);
  };

  const handleSaveUser = async () => {
    if (!selectedUser) return;
    try {
      // Buscar el ID del rol si se proporcionó un nombre
      let roleId = null;
      if (userForm.role && userForm.role.trim() !== '') {
        const selectedRole = roles.find((r) => r.nombre === userForm.role);
        if (selectedRole) {
          roleId = Number(selectedRole.id);
        }
      }

      const payload = {
        nombre: userForm.nombre,
        apellido: userForm.apellido,
        email: userForm.email,
      };

      // Actualizar rol si se proporcionó
      if (roleId && !isNaN(roleId)) {
        const roleResponse = await fetch(buildApiUrl(`/api/user/${selectedUser.id}/role`), {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ rolId: roleId }), // Usar snake_case como espera el servidor
        });
        if (!roleResponse.ok) {
          const errorData = await roleResponse.json().catch(() => ({ error: 'Error desconocido' }));
          throw new Error(errorData.error || `Error al actualizar el rol (${roleResponse.status})`);
        }
      }

      // Actualizar estado si cambió
      const currentStatus = selectedUser.status || (selectedUser.activo ? 'active' : 'inactive');
      if (userForm.status !== currentStatus) {
        const statusValue = userForm.status === 'active';
        const statusResponse = await fetch(buildApiUrl(`/api/user/${selectedUser.id}/status`), {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ activo: statusValue }),
        });
        if (!statusResponse.ok) {
          throw new Error('Error al actualizar el estado');
        }
      }

      // Actualizar datos básicos
      const response = await fetch(buildApiUrl(`/api/user/${selectedUser.id}`), {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`Error ${response.status}`);
      notify({
        title: 'Usuario actualizado',
        message: 'El usuario se actualizó correctamente.',
        variant: 'success',
      });
      setShowEditUserModal(false);
      loadUsers();
    } catch (error) {
      logError('[AdminUsuarios] Error saving user:', error);
      notify({
        title: 'Error al guardar',
        message: error.message || 'No se pudo actualizar el usuario.',
        variant: 'error',
      });
    }
  };

  const getRoleDisplayName = (role) => {
    if (!role) return 'Sin rol';
    if (typeof role === 'object') {
      return role.nombre || 'Sin rol';
    }
    const roleName = role.toString();
    return roleName.charAt(0).toUpperCase() + roleName.slice(1).toLowerCase();
  };

  const getStatusBadge = (status) => {
    const statusValue = (status || 'active').toLowerCase();
    if (statusValue === 'active' || statusValue === 'activo') {
      return __h(Badge, {bg: "success", children: __lazy(() => __html`Activo`)});
    }
    if (statusValue === 'inactive' || statusValue === 'inactivo') {
      return __h(Badge, {bg: "secondary", children: __lazy(() => __html`Inactivo`)});
    }
    if (statusValue === 'pending' || statusValue === 'pendiente') {
      return __h(Badge, {bg: "warning", children: __lazy(() => __html`Pendiente`)});
    }
    return __h(Badge, {bg: "danger", children: __lazy(() => __html`Suspendido`)});
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Nunca';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Fecha inválida';
    }
  };

  const formatCurrency = (amount, currency = 'ARS') => {
    if (amount == null || amount === '') return '—';
    const n = Number(amount);
    if (Number.isNaN(n)) return String(amount);
    try {
      return new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: currency || 'ARS',
        maximumFractionDigits: 2,
      }).format(n);
    } catch {
      return `${currency} ${n}`;
    }
  };

  const orderStatusLabel = (status) => {
    const map = {
      pending: 'Pendiente',
      processing: 'En proceso',
      paid: 'Pagado',
      completed: 'Completado',
      canceled: 'Cancelado',
      refunded: 'Reembolsado',
      failed: 'Fallido',
    };
    return map[status] || status || '—';
  };

  const orderStatusVariant = (status) => {
    if (status === 'paid' || status === 'completed') return 'success';
    if (status === 'pending' || status === 'processing') return 'warning';
    if (status === 'canceled' || status === 'refunded' || status === 'failed') return 'secondary';
    return 'info';
  };

  const canResendPurchaseConfirmation = (order) =>
    order && (order.estado === 'paid' || order.estado === 'completed');

  const handleResendPurchaseConfirmation = async (orderId) => {
    if (!token || !selectedUser?.id || !orderId) return;
    setResendingOrderId(orderId);
    try {
      const response = await fetch(
        buildApiUrl(
          `/api/admin/users/${selectedUser.id}/orders/${orderId}/resend-purchase-confirmation`,
        ),
        { method: 'POST', headers: authHeaders },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || `Error ${response.status}`);
      }
      notify({
        title: 'Correo reenviado',
        message: body.message || 'Se envió la confirmación de compra al email del usuario.',
        variant: 'success',
      });
    } catch (error) {
      logError('[AdminUsuarios] reenvío confirmación compra:', error);
      notify({
        title: 'No se pudo reenviar',
        message: error.message || 'Error al enviar el correo.',
        variant: 'error',
      });
    } finally {
      setResendingOrderId(null);
    }
  };

  const ticketEstadoLabel = (estado) => {
    const map = {
      disponible: 'Disponible',
      vendido: 'Vendido',
      usado: 'Usado',
      cancelado: 'Cancelado',
    };
    return map[estado] || estado || '—';
  };

  /** Curso.estado en BD suele ser booleano */
  const formatCourseEstado = (v) => {
    if (v === true || v === 'true' || v === 1) return 'Activo';
    if (v === false || v === 'false' || v === 0) return 'Inactivo';
    if (v == null || v === '') return '—';
    return String(v);
  };

  if (!user) return null;

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "users", onNavigate: (item) => {
            if (item.path) {
              navigate(item.path);
              return;
            }
            notify({
              title: 'Sección en desarrollo',
              message: 'Estamos migrando esta sección al nuevo panel.',
              variant: 'info',
            });
          }})}<main class="admin-main"><div class="AUP-container"><div class="AUP-header"><div class="AUP-header-content"><h1 class="AUP-title"><i class="fas fa-users"></i>Gestión de Usuarios</h1><p class="AUP-subtitle">Administra usuarios y sus permisos del sistema</p></div></div><div class="AUP-search-section"><div class="AUP-search-container"><div class="AUP-search-input-group"><i class="fas fa-search AUP-search-icon"></i>${__h(Form.Control, {type: "text", placeholder: "Buscar por nombre, email o ID...", value: searchTerm, onChange: (e) => setSearchTerm(e.target.value), className: "AUP-search-input"})}${searchTerm && (
                    __html`<button type="button" class="AUP-search-clear"${__on("click", () => setSearchTerm(''))}><i class="fas fa-times"></i></button>`
                  )}</div><div class="AUP-search-filters">${__h(Form.Select, {value: roleFilter, onChange: (e) => setRoleFilter(e.target.value), className: "AUP-filter-select", children: __lazy(() => __html`<option value="">Todos los roles</option>${roles.map((role) => (
                      __html`<option${__attr("data-key", role.id)}${__attr("value", role.nombre)}>${role.nombre}</option>`
                    ))}`)})}${__h(Form.Select, {value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), className: "AUP-filter-select", children: __lazy(() => __html`<option value="">Todos los estados</option><option value="active">Activo</option><option value="inactive">Inactivo</option><option value="pending">Pendiente</option>`)})}</div></div></div><div class="AUP-stats-section"><div class="AUP-stats-grid">${__h(Card, {className: "AUP-stat-card", children: __lazy(() => __html`${__h(Card.Body, {children: __lazy(() => __html`<div class="AUP-stat-content"><div class="AUP-stat-icon AUP-stat-icon-primary"><i class="fas fa-users"></i></div><div class="AUP-stat-info"><div class="AUP-stat-value">${stats.totalUsers}</div><div class="AUP-stat-label">Total Usuarios</div></div></div>`)})}`)})}${__h(Card, {className: "AUP-stat-card", children: __lazy(() => __html`${__h(Card.Body, {children: __lazy(() => __html`<div class="AUP-stat-content"><div class="AUP-stat-icon AUP-stat-icon-success"><i class="fas fa-user-shield"></i></div><div class="AUP-stat-info"><div class="AUP-stat-value">${stats.adminUsers}</div><div class="AUP-stat-label">Administradores</div></div></div>`)})}`)})}${__h(Card, {className: "AUP-stat-card", children: __lazy(() => __html`${__h(Card.Body, {children: __lazy(() => __html`<div class="AUP-stat-content"><div class="AUP-stat-icon AUP-stat-icon-info"><i class="fas fa-wifi"></i></div><div class="AUP-stat-info"><div class="AUP-stat-value">${stats.onlineUsers}</div><div class="AUP-stat-label">Conectados Ahora</div><div class="AUP-online-status"><span class="AUP-status-dot"></span><span class="AUP-status-text">En tiempo real</span></div></div></div>`)})}`)})}</div></div><div class="AUP-table-section"><div class="AUP-table-header"><h2 class="AUP-table-title">Lista de Usuarios</h2><div class="AUP-table-actions">${__h(Button, {variant: "outline-secondary", size: "sm", onClick: loadUsers, disabled: loading, children: __lazy(() => __html`<i class="fas fa-sync-alt me-2"></i>Actualizar`)})}</div></div><div class="AUP-table-container">${loading ? (
                  __html`<div class="AUP-loading">${__h(Spinner, {animation: "border"})}<p>Cargando usuarios...</p></div>`
                ) : (
                  __h(Table, {responsive: true, className: "AUP-users-table", children: __lazy(() => __html`<thead><tr><th>${__h(Form.Check, {type: "checkbox", checked: selectedUsers.length === paginatedUsers.length &&
                              paginatedUsers.length > 0, onChange: (e) => {
                              if (e.target.checked) {
                                setSelectedUsers(paginatedUsers.map((u) => u.id));
                              } else {
                                setSelectedUsers([]);
                              }
                            }})}</th><th>Usuario</th><th>Email</th><th>Rol</th><th>Estado</th><th>Último Acceso</th><th>Acciones</th></tr></thead><tbody>${paginatedUsers.length === 0 ? (
                        __html`<tr><td${__attr("colspan", 7)} class="AUP-empty-table"><div class="AUP-empty-state"><i class="fas fa-users"></i><p>No se encontraron usuarios</p></div></td></tr>`
                      ) : (
                        paginatedUsers.map((userItem) => (
                          __html`<tr${__attr("data-key", userItem.id)}><td>${__h(Form.Check, {type: "checkbox", checked: selectedUsers.includes(userItem.id), onChange: (e) => {
                                  if (e.target.checked) {
                                    setSelectedUsers([...selectedUsers, userItem.id]);
                                  } else {
                                    setSelectedUsers(
                                      selectedUsers.filter((id) => id !== userItem.id),
                                    );
                                  }
                                }})}</td><td><div class="AUP-user-cell"><div class="AUP-user-avatar">${(userItem.name || userItem.nombre || 'U')
                                    .charAt(0)
                                    .toUpperCase()}</div><div><div class="AUP-user-name">${userItem.name || userItem.nombre || 'Sin nombre'}</div><div class="AUP-user-id">ID: ${userItem.id}</div></div></div></td><td>${userItem.email || '-'}</td><td>${__h(Badge, {bg: "primary", children: __lazy(() => __html`${getRoleDisplayName(userItem.role || userItem.rol)}`)})}</td><td>${getStatusBadge(userItem.status || userItem.estado)}</td><td>${formatDate(userItem.lastAccess || userItem.ultimoAcceso)}</td><td><div class="AUP-actions">${__h(Button, {variant: "outline-primary", size: "sm", onClick: () => handleViewUser(userItem), children: __lazy(() => __html`<i class="fas fa-eye"></i>`)})}${__h(Button, {variant: "outline-success", size: "sm", onClick: () => handleEditUser(userItem), children: __lazy(() => __html`<i class="fas fa-edit"></i>`)})}</div></td></tr>`
                        ))
                      )}</tbody>`)})
                )}</div>${totalPages > 1 && (
                __html`<div class="AUP-pagination"><div class="AUP-pagination-info">Mostrando ${paginatedUsers.length} de ${filteredUsers.length} usuarios</div><div class="AUP-pagination-controls">${__h(Button, {variant: "outline-secondary", size: "sm", disabled: currentPage === 1, onClick: () => setCurrentPage(currentPage - 1), children: __lazy(() => __html`<i class="fas fa-chevron-left me-1"></i>Anterior`)})}<div class="AUP-pagination-numbers">${Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(
                          (page) =>
                            page === 1 ||
                            page === totalPages ||
                            (page >= currentPage - 1 && page <= currentPage + 1),
                        )
                        .map((page, idx, arr) => (
                          __html`<span${__attr("data-key", page)}>${idx > 0 && arr[idx - 1] !== page - 1 && __html`<span>...</span>`}${__h(Button, {variant: currentPage === page ? 'primary' : 'outline-secondary', size: "sm", onClick: () => setCurrentPage(page), children: __lazy(() => __html`${page}`)})}</span>`
                        ))}</div>${__h(Button, {variant: "outline-secondary", size: "sm", disabled: currentPage === totalPages, onClick: () => setCurrentPage(currentPage + 1), children: __lazy(() => __html`Siguiente<i class="fas fa-chevron-right ms-1"></i>`)})}</div></div>`
              )}</div></div></main></div>${__h(Modal, {show: showViewUserModal, onHide: closeViewUserModal, size: "xl", scrollable: true, centered: true, dialogClassName: "AUP-user-modal-dialog", contentClassName: "AUP-user-modal-content", className: "AUP-view-user-modal", children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, className: "AUP-modal-view-header", children: __lazy(() => __html`${__h(Modal.Title, {className: "d-flex flex-column flex-md-row align-items-md-center gap-2 w-100 me-2", children: __lazy(() => __html`<span class="AUP-modal-title-row"><span class="AUP-modal-title-icon"><i class="fas fa-user-circle"></i></span><span>Detalles del usuario${selectedUser && (
                  __html`<span class="AUP-modal-title-meta d-block d-md-inline fw-normal text-muted fs-6 mt-1 mt-md-0 ms-md-2">#${selectedUser.id}<span class="mx-1">·</span>${selectedUser.email}</span>`
                )}</span></span>`)})}`)})}${__h(Modal.Body, {className: "AUP-modal-body-scroll", children: __lazy(() => __html`${selectedUser && (
            __html`${__h(Nav, {variant: "pills", className: "AUP-view-user-nav AUP-nav-segmented flex-wrap mb-4", activeKey: viewModalTab, onSelect: (k) => setViewModalTab(k || 'perfil'), children: __lazy(() => __html`${__h(Nav.Item, {children: __lazy(() => __html`${__h(Nav.Link, {eventKey: "perfil", children: __lazy(() => __html`<i class="fas fa-id-card me-1"></i>Perfil`)})}`)})}${__h(Nav.Item, {children: __lazy(() => __html`${__h(Nav.Link, {eventKey: "compras", children: __lazy(() => __html`<i class="fas fa-shopping-bag me-1"></i>Compras y pagos`)})}`)})}${__h(Nav.Item, {children: __lazy(() => __html`${__h(Nav.Link, {eventKey: "registros", children: __lazy(() => __html`<i class="fas fa-clipboard-list me-1"></i>Registros y actividad`)})}`)})}`)})}${adminActivityLoading && (
                __html`<div class="AUP-activity-loading text-center py-4">${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Cargando historial del usuario…</div>`
              )}${adminActivityError && (
                __h(Alert, {variant: "danger", className: "mb-3", children: __lazy(() => __html`${adminActivityError}`)})
              )}${adminActivity?.sectionErrors &&
                Object.keys(adminActivity.sectionErrors).length > 0 && (
                  __h(Alert, {variant: "warning", className: "mb-3 small py-2", children: __lazy(() => __html`Parte del historial no se pudo cargar (el resto sí):${' '}<strong>${Object.keys(adminActivity.sectionErrors).join(', ')}</strong>`)})
                )}${viewModalTab === 'perfil' && (
                __html`<div class="AUP-user-details"><div class="AUP-profile-hero"><div class="AUP-avatar-circle AUP-avatar-circle--lg">${(selectedUser.name || selectedUser.nombre || 'U')
                        .charAt(0)
                        .toUpperCase()}</div><div class="AUP-profile-hero-text"><h3 class="AUP-profile-headline">${selectedUser.name || selectedUser.nombre || 'Sin nombre'}${' '}${selectedUser.lastName || selectedUser.apellido || ''}</h3><p class="AUP-profile-email mb-2">${selectedUser.email || '—'}</p><div class="d-flex flex-wrap gap-2 align-items-center">${__h(Badge, {bg: "primary", className: "AUP-badge-soft", children: __lazy(() => __html`${getRoleDisplayName(selectedUser.role || selectedUser.rol)}`)})}${getStatusBadge(selectedUser.status || selectedUser.estado)}</div></div></div><div class="AUP-user-info-grid AUP-user-info-grid--cards"><div class="AUP-info-item AUP-info-card"><label>ID</label><span>${selectedUser.id}</span></div><div class="AUP-info-item AUP-info-card"><label>Nombre</label><span>${selectedUser.name || selectedUser.nombre || '—'}</span></div><div class="AUP-info-item AUP-info-card"><label>Apellido</label><span>${selectedUser.lastName || selectedUser.apellido || '—'}</span></div><div class="AUP-info-item AUP-info-card"><label>Email</label><span class="AUP-text-break">${selectedUser.email || '—'}</span></div><div class="AUP-info-item AUP-info-card"><label>Rol</label><div>${__h(Badge, {bg: "primary", className: "AUP-badge-soft", children: __lazy(() => __html`${getRoleDisplayName(selectedUser.role || selectedUser.rol)}`)})}</div></div><div class="AUP-info-item AUP-info-card"><label>Estado en plataforma</label><div>${getStatusBadge(selectedUser.status || selectedUser.estado)}</div></div><div class="AUP-info-item AUP-info-card"><label>Último acceso</label><span>${formatDate(selectedUser.lastAccess || selectedUser.ultimoAcceso)}</span></div><div class="AUP-info-item AUP-info-card"><label>Alta en sistema</label><span>${formatDate(selectedUser.createdAt || selectedUser.created_at)}</span></div>${adminActivity?.user && (
                      __html`<div class="AUP-info-item AUP-info-card"><label>Términos aceptados</label><span>${adminActivity.user.aceptoTerminos ? 'Sí' : 'No'}</span></div><div class="AUP-info-item AUP-info-card"><label>Suscrito a newsletter</label><span>${adminActivity.user.suscritoNewsletter ? 'Sí' : 'No'}</span></div>${adminActivity.user.fechaRegistro && (
                          __html`<div class="AUP-info-item AUP-info-card"><label>Registro (legacy)</label><span>${formatDate(adminActivity.user.fechaRegistro)}</span></div>`
                        )}`
                    )}</div>${adminActivity?.meta?.counts && (
                    __html`<div class="AUP-stat-tiles" aria-label="Resumen de actividad">${[
                        ['Órdenes', adminActivity.meta.counts.orders, 'fa-shopping-bag'],
                        ['Transacciones', adminActivity.meta.counts.transactions, 'fa-credit-card'],
                        ['Cursos', adminActivity.meta.counts.courses, 'fa-graduation-cap'],
                        ['Eventos', adminActivity.meta.counts.events, 'fa-calendar-check'],
                        ['Tickets', adminActivity.meta.counts.tickets, 'fa-ticket-alt'],
                        ['Asesorías', adminActivity.meta.counts.asesorias, 'fa-user-md'],
                      ].map(([label, value, icon]) => (
                        __html`<div${__attr("data-key", label)} class="AUP-stat-tile"><span class="AUP-stat-tile-icon" aria-hidden><i${__attr("class", `fas ${icon}`)}></i></span><span class="AUP-stat-tile-value">${value}</span><span class="AUP-stat-tile-label">${label}</span></div>`
                      ))}</div>`
                  )}</div>`
              )}${viewModalTab === 'compras' && adminActivity && (
                __html`<div class="AUP-activity-tab"><div class="AUP-section-head"><span class="AUP-section-head-icon"><i class="fas fa-receipt"></i></span><div><h6 class="AUP-section-title mb-0">Órdenes de compra</h6><p class="AUP-section-sub text-muted small mb-0">Historial de pedidos e ítems facturados</p></div></div>${!adminActivity.purchases?.length ? (
                    __html`<div class="AUP-empty-panel text-muted small">No hay órdenes registradas para este usuario.</div>`
                  ) : (
                    __html`<div class="AUP-purchase-list w-100">${adminActivity.purchases.map((order) => (
                        __h(Card, {className: "AUP-purchase-card AUP-purchase-card--enhanced border-0 w-100", children: __lazy(() => __html`${__h(Card.Header, {className: "AUP-purchase-head border-0", children: __lazy(() => __html`<div class="AUP-purchase-head-left"><div class="AUP-purchase-head-title-row"><span class="AUP-purchase-id">Orden #${order.id}</span>${order.items?.length > 0 && (
                                  __html`<span class="AUP-purchase-chip">${order.items.length}${' '}${order.items.length === 1 ? 'ítem' : 'ítems'}</span>`
                                )}</div><code class="AUP-order-number">${order.orderNumber}</code></div><div class="AUP-purchase-head-right">${__h(Badge, {bg: orderStatusVariant(order.estado), className: "AUP-badge-soft px-3 py-2", children: __lazy(() => __html`${orderStatusLabel(order.estado)}`)})}<span class="AUP-purchase-total">${formatCurrency(order.total, order.currency)}</span></div>`)})}${__h(Card.Body, {className: "AUP-purchase-body AUP-purchase-body--three pt-0", children: __lazy(() => __html`<div class="AUP-order-meta-col"><dl class="AUP-order-meta AUP-order-meta--horizontal"><div class="AUP-order-meta-row"><dt>Fecha</dt><dd><i class="far fa-calendar-alt me-1 text-muted"></i>${formatDate(order.fecha)}</dd></div>${order.completedAt && (
                                  __html`<div class="AUP-order-meta-row"><dt>Pago completado</dt><dd>${formatDate(order.completedAt)}</dd></div>`
                                )}${order.paymentMethod && (
                                  __html`<div class="AUP-order-meta-row"><dt>Método de pago</dt><dd>${order.paymentMethod}</dd></div>`
                                )}${order.paymentId && (
                                  __html`<div class="AUP-order-meta-row"><dt>ID pago (MP)</dt><dd><code class="AUP-code-tiny">${order.paymentId}</code></dd></div>`
                                )}${order.transaction && (
                                  __html`<div class="AUP-order-meta-row"><dt>ID transacción</dt><dd><code class="AUP-code-tiny text-break">${order.transaction.transaction_id}</code></dd></div><div class="AUP-order-meta-row"><dt>Estado en pasarela</dt><dd><span class="fw-semibold">${order.transaction.status}</span><span class="text-muted mx-1">·</span>${formatCurrency(
                                          order.transaction.amount,
                                          order.transaction.currency,
                                        )}</dd></div>`
                                )}${order.subtotal != null && Number(order.subtotal) > 0 && (
                                  __html`<div class="AUP-order-meta-row"><dt>Subtotal</dt><dd>${formatCurrency(order.subtotal, order.currency)}</dd></div>`
                                )}${order.discount != null && Number(order.discount) > 0 && (
                                  __html`<div class="AUP-order-meta-row"><dt>Descuento</dt><dd class="text-success">−${formatCurrency(order.discount, order.currency)}</dd></div>`
                                )}${order.tax != null && Number(order.tax) > 0 && (
                                  __html`<div class="AUP-order-meta-row"><dt>Impuestos</dt><dd>${formatCurrency(order.tax, order.currency)}</dd></div>`
                                )}</dl></div><div class="AUP-order-items-col"><div class="AUP-order-items-label">Productos</div>${order.items?.length > 0 ? (
                                __html`<div class="AUP-order-items-grid">${order.items.map((item) => (
                                    __html`<div${__attr("data-key", item.id)} class="AUP-order-line-card"><div class="AUP-order-line-main"><div class="AUP-order-line-title">${item.product?.name || item.bundle?.nombre || '—'}</div><div class="AUP-order-line-meta text-muted small">${item.bundle ? (
                                            __html`<span>Bundle</span>`
                                          ) : (
                                            __html`<span class="text-capitalize">${item.product?.type || item.itemType || '—'}</span>`
                                          )}${item.product?.sku && (
                                            __html`<span class="ms-2">· SKU ${item.product.sku}</span>`
                                          )}</div></div><div class="AUP-order-line-stats"><span class="AUP-order-line-stat"><em>Cant.</em>${item.quantity}</span><span class="AUP-order-line-stat"><em>P. unit.</em>${formatCurrency(item.unitPrice, order.currency)}</span><span class="AUP-order-line-stat AUP-order-line-stat--total"><em>Subtotal</em><strong>${formatCurrency(item.totalPrice, order.currency)}</strong></span></div>${(item.fulfillmentStatus || item.trackingNumber) && (
                                        __html`<div class="AUP-order-line-foot small text-secondary"><span class="fw-semibold text-uppercase small text-muted me-1">Envío:</span>${item.fulfillmentStatus || '—'}${item.trackingNumber && (
                                            __html`<span class="ms-2 text-dark">Tracking: ${item.trackingNumber}</span>`
                                          )}</div>`
                                      )}</div>`
                                  ))}</div>`
                              ) : (
                                __html`<p class="text-muted small mb-0">Sin líneas de detalle en esta orden.</p>`
                              )}</div><div class="AUP-purchase-actions-col"><div class="AUP-purchase-totals-strip">${order.subtotal != null && Number(order.subtotal) > 0 && (
                                  __html`<div class="AUP-purchase-totals-strip__row"><span>Subtotal</span><span>${formatCurrency(order.subtotal, order.currency)}</span></div>`
                                )}${order.discount != null && Number(order.discount) > 0 && (
                                  __html`<div class="AUP-purchase-totals-strip__row text-success"><span>Descuento</span><span>−${formatCurrency(order.discount, order.currency)}</span></div>`
                                )}${order.tax != null && Number(order.tax) > 0 && (
                                  __html`<div class="AUP-purchase-totals-strip__row"><span>Impuestos</span><span>${formatCurrency(order.tax, order.currency)}</span></div>`
                                )}<div class="AUP-purchase-totals-strip__row AUP-purchase-totals-strip__row--grand"><span>Total</span><span>${formatCurrency(order.total, order.currency)}</span></div></div>${canResendPurchaseConfirmation(order) ? (
                                __h(Button, {variant: "outline-primary", size: "sm", className: "AUP-btn-resend-mail w-100", disabled: resendingOrderId === order.id, onClick: () => handleResendPurchaseConfirmation(order.id), children: __lazy(() => __html`${resendingOrderId === order.id ? (
                                    __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Enviando…`
                                  ) : (
                                    __html`<i class="fas fa-envelope me-2"></i>Reenviar confirmación`
                                  )}`)})
                              ) : (
                                __html`<p class="AUP-purchase-mail-hint small text-muted mb-0">El reenvío del mail solo está disponible para órdenes pagadas o completadas.</p>`
                              )}${canResendPurchaseConfirmation(order) && (
                                __html`<p class="AUP-purchase-mail-hint small text-muted mb-0">Envía de nuevo el correo de confirmación al email del usuario (plantilla actual del sistema).</p>`
                              )}</div>`)})}`)}, order.id)
                      ))}</div>`
                  )}<div class="AUP-section-head mt-5"><span class="AUP-section-head-icon"><i class="fas fa-credit-card"></i></span><div><h6 class="AUP-section-title mb-0">Transacciones de pago</h6><p class="AUP-section-sub text-muted small mb-0">Movimientos registrados en la pasarela</p></div></div>${!adminActivity.transactions?.length ? (
                    __html`<div class="AUP-empty-panel text-muted small">No hay transacciones registradas.</div>`
                  ) : (
                    __html`<div class="AUP-transactions-panel"><div class="AUP-table-scroll">${__h(Table, {responsive: true, className: "mb-0 AUP-data-table AUP-nested-table", children: __lazy(() => __html`<thead><tr><th>Fecha</th><th>Orden</th><th>ID transacción</th><th>Estado</th><th>Método</th><th class="text-end">Importe</th></tr></thead><tbody>${adminActivity.transactions.map((tx) => (
                              __html`<tr${__attr("data-key", tx.id)}><td class="text-nowrap">${formatDate(tx.created_at)}</td><td><code class="AUP-code-inline">${tx.order_id}</code></td><td><code class="AUP-code-inline text-break">${tx.transaction_id}</code></td><td><span class="AUP-tx-status">${tx.status}</span></td><td>${tx.payment_method}</td><td class="text-end fw-medium text-nowrap">${formatCurrency(tx.amount, tx.currency)}</td></tr>`
                            ))}</tbody>`)})}</div></div>`
                  )}</div>`
              )}${viewModalTab === 'compras' && !adminActivity && !adminActivityLoading && !adminActivityError && (
                __html`<p class="text-muted small">Los datos de compras aparecerán al cargar el historial.</p>`
              )}${viewModalTab === 'registros' && adminActivity && (
                __html`<div class="AUP-activity-tab"><section class="AUP-reg-block"><div class="AUP-section-head"><span class="AUP-section-head-icon"><i class="fas fa-graduation-cap"></i></span><div><h6 class="AUP-section-title mb-0">Cursos asignados</h6><p class="AUP-section-sub text-muted small mb-0">Accesos otorgados en la plataforma</p></div></div>${!adminActivity.courses?.length ? (
                      __html`<div class="AUP-empty-panel text-muted small">Sin cursos vinculados.</div>`
                    ) : (
                      __html`<div class="AUP-table-scroll">${__h(Table, {className: "mb-0 AUP-data-table AUP-nested-table", children: __lazy(() => __html`<thead><tr><th>Curso</th><th>Estado curso</th><th>Asignado el</th></tr></thead><tbody>${adminActivity.courses.map((c) => (
                              __html`<tr${__attr("data-key", `${c.courseId}-${c.acquiredAt}`)}><td><div class="AUP-cell-title">${c.titulo || `ID ${c.courseId}`}</div>${c.descripcionBreve && (
                                    __html`<div class="text-muted small AUP-desc-clamp">${c.descripcionBreve}</div>`
                                  )}</td><td><span${__attr("class", `AUP-pill-status ${
                                      c.estadoCurso === true || c.estadoCurso === 1
                                        ? 'AUP-pill-status--ok'
                                        : 'AUP-pill-status--off'
                                    }`)}>${formatCourseEstado(c.estadoCurso)}</span></td><td class="text-nowrap text-secondary small">${formatDate(c.acquiredAt)}</td></tr>`
                            ))}</tbody>`)})}</div>`
                    )}</section><section class="AUP-reg-block"><div class="AUP-section-head"><span class="AUP-section-head-icon"><i class="fas fa-calendar-check"></i></span><div><h6 class="AUP-section-title mb-0">Inscripciones a eventos</h6><p class="AUP-section-sub text-muted small mb-0">Registros y códigos asignados</p></div></div>${!adminActivity.eventRegistrations?.length ? (
                      __html`<div class="AUP-empty-panel text-muted small">Sin inscripciones a eventos.</div>`
                    ) : (
                      __html`<div class="AUP-table-scroll">${__h(Table, {className: "mb-0 AUP-data-table AUP-nested-table", children: __lazy(() => __html`<thead><tr><th>Evento</th><th>Formato</th><th>Inscripción</th><th>Códigos</th></tr></thead><tbody>${adminActivity.eventRegistrations.map((ev) => (
                              __html`<tr${__attr("data-key", `${ev.eventId}-${ev.acquiredAt}`)}><td><div class="AUP-cell-title">${ev.titulo}</div>${ev.direccion && (
                                    __html`<div class="text-muted small">${ev.direccion}</div>`
                                  )}</td><td><span class="AUP-format-badge">${ev.formato || '—'}</span></td><td class="text-nowrap text-secondary small">${formatDate(ev.acquiredAt)}</td><td>${!ev.codigos?.length ? (
                                    '—'
                                  ) : (
                                    __html`<ul class="AUP-code-list mb-0">${ev.codigos.map((co) => (
                                        __html`<li${__attr("data-key", co.id)}><span class="AUP-code-pill">${co.code}</span><span class="text-muted small ms-1">(${co.status})</span></li>`
                                      ))}</ul>`
                                  )}</td></tr>`
                            ))}</tbody>`)})}</div>`
                    )}</section><section class="AUP-reg-block"><div class="AUP-section-head"><span class="AUP-section-head-icon"><i class="fas fa-ticket-alt"></i></span><div><h6 class="AUP-section-title mb-0">Tickets de evento</h6><p class="AUP-section-sub text-muted small mb-0">Entradas vinculadas al usuario</p></div></div>${!adminActivity.eventTickets?.length ? (
                      __html`<div class="AUP-empty-panel text-muted small">Sin tickets asociados.</div>`
                    ) : (
                      __html`<div class="AUP-table-scroll">${__h(Table, {className: "mb-0 AUP-data-table AUP-nested-table", children: __lazy(() => __html`<thead><tr><th>Código ticket</th><th>Evento</th><th>Estado</th><th>Compra</th><th>Uso</th></tr></thead><tbody>${adminActivity.eventTickets.map((tk) => (
                              __html`<tr${__attr("data-key", tk.id)}><td><span class="AUP-code-pill">${tk.codigo}</span></td><td><div class="AUP-cell-title">${tk.evento?.nombre || '—'}</div></td><td>${ticketEstadoLabel(tk.estado)}</td><td class="text-nowrap text-secondary small">${formatDate(tk.fechaCompra)}</td><td class="text-nowrap text-secondary small">${formatDate(tk.fechaUso)}</td></tr>`
                            ))}</tbody>`)})}</div>`
                    )}</section><section class="AUP-reg-block"><div class="AUP-section-head"><span class="AUP-section-head-icon"><i class="fas fa-user-md"></i></span><div><h6 class="AUP-section-title mb-0">Asesorías reservadas</h6><p class="AUP-section-sub text-muted small mb-0">Citas asignadas a este usuario</p></div></div>${!adminActivity.asesorias?.length ? (
                      __html`<div class="AUP-empty-panel text-muted small">Sin asesorías asignadas a este usuario.</div>`
                    ) : (
                      __html`<div class="AUP-table-scroll">${__h(Table, {className: "mb-0 AUP-data-table AUP-nested-table", children: __lazy(() => __html`<thead><tr><th>Fecha / hora</th><th>Profesional</th><th>Precio</th><th>Detalle</th><th>Videollamada</th></tr></thead><tbody>${adminActivity.asesorias.map((a) => (
                              __html`<tr${__attr("data-key", a.id)}><td class="text-nowrap small"><div>${formatDate(a.start_time)}</div>${a.end_time && (
                                    __html`<div class="text-muted">Fin: ${formatDate(a.end_time)}</div>`
                                  )}</td><td>${a.profesor
                                    ? `${a.profesor.nombre || ''} ${a.profesor.apellido || ''}`.trim()
                                    : '—'}</td><td class="fw-medium text-nowrap">${formatCurrency(a.Precio)}</td><td class="small text-secondary AUP-desc-clamp-wide">${a.text || '—'}</td><td>${a.tieneVideollamada ? 'Sí' : 'No'}</td></tr>`
                            ))}</tbody>`)})}</div>`
                    )}</section></div>`
              )}${viewModalTab === 'registros' && !adminActivity && !adminActivityLoading && !adminActivityError && (
                __html`<p class="text-muted small">Los registros aparecerán al cargar el historial.</p>`
              )}`
          )}`)})}${__h(Modal.Footer, {className: "AUP-modal-view-footer border-0 pt-0", children: __lazy(() => __html`${__h(Button, {variant: "outline-secondary", className: "AUP-btn-ghost", onClick: closeViewUserModal, children: __lazy(() => __html`Cerrar`)})}${__h(Button, {variant: "primary", className: "AUP-btn-primary-solid px-4", onClick: () => {
              closeViewUserModal();
              handleEditUser(selectedUser);
            }, children: __lazy(() => __html`<i class="fas fa-edit me-2"></i>Editar usuario`)})}`)})}`)})}${__h(Modal, {show: showEditUserModal, onHide: () => setShowEditUserModal(false), children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Editar Usuario`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Nombre *`)})}${__h(Form.Control, {type: "text", value: userForm.nombre, onChange: (e) => setUserForm({ ...userForm, nombre: e.target.value }), required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Apellido`)})}${__h(Form.Control, {type: "text", value: userForm.apellido, onChange: (e) => setUserForm({ ...userForm, apellido: e.target.value })})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Email *`)})}${__h(Form.Control, {type: "email", value: userForm.email, onChange: (e) => setUserForm({ ...userForm, email: e.target.value }), required: true})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Rol`)})}${__h(Form.Select, {value: userForm.role, onChange: (e) => setUserForm({ ...userForm, role: e.target.value }), children: __lazy(() => __html`<option value="">Seleccionar rol...</option>${roles.map((role) => (
                  __html`<option${__attr("data-key", role.id)}${__attr("value", role.nombre)}>${role.nombre}</option>`
                ))}`)})}`)})}${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Estado`)})}${__h(Form.Select, {value: userForm.status, onChange: (e) => setUserForm({ ...userForm, status: e.target.value }), children: __lazy(() => __html`<option value="active">Activo</option><option value="inactive">Inactivo</option><option value="pending">Pendiente</option><option value="suspended">Suspendido</option>`)})}`)})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "outline-secondary", onClick: () => setShowEditUserModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleSaveUser, children: __lazy(() => __html`<i class="fas fa-save me-2"></i>Guardar Cambios`)})}`)})}`)})}</div>`
  );
};

const AdminUsuariosPage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminUsuariosPageInner, {})}`)})
);

export default AdminUsuariosPage;
