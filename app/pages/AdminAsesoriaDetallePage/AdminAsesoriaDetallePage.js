import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Spinner,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';


import { logError } from '../../utils/logger.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const AdminAsesoriaDetalleInner = () => {
  const { asesoriaId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();

  // Verificar permisos
  const hasViewAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_ASESORIAS), [user]);
  const hasEditAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_ASESORIAS), [user]);
  const hasDeleteAsesorias = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_ASESORIAS), [user]);

  useEffect(() => {
    if (user && !hasViewAsesorias) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para ver esta asesoría.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewAsesorias, navigate, notify]);

  const [asesoria, setAsesoria] = useState(null);
  const [profesores, setProfesores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  // Estados de edición
  const [editState, setEditState] = useState({
    profesor_id: { value: null, editing: false },
    usuario_id: { value: null, editing: false },
    Zoom: { value: '', editing: false },
    disponible: { value: true, editing: false },
    text: { value: '', editing: false },
    start_time: { value: '', editing: false },
    end_time: { value: '', editing: false },
    Precio: { value: 0, editing: false },
  });

  const fetchAsesoria = useCallback(async () => {
    if (!token || !asesoriaId) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/asesorias/${asesoriaId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`No se pudo cargar la asesoría (${response.status})`);
      }

      const data = await response.json();
      const asesoriaData = data.asesoria || data;
      setAsesoria(asesoriaData);

      // Convertir fechas para datetime-local
      const formatDateTimeLocal = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}`;
      };

      setEditState({
        profesor_id: { value: asesoriaData.profesor_id || null, editing: false },
        Zoom: { value: asesoriaData.Zoom || '', editing: false },
        disponible: { value: asesoriaData.disponible ?? true, editing: false },
        text: { value: asesoriaData.text || '', editing: false },
        start_time: { value: formatDateTimeLocal(asesoriaData.start_time), editing: false },
        end_time: { value: formatDateTimeLocal(asesoriaData.end_time), editing: false },
        Precio: { value: asesoriaData.Precio || 0, editing: false },
      });
    } catch (error) {
      logError('[AdminAsesoriaDetallePage] Error fetching asesoria:', error);
      notify({
        title: 'Error al cargar la asesoría',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [asesoriaId, notify, token]);

  const fetchProfesores = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(buildApiUrl('/api/profesores'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar los profesores');
      }

      const data = await response.json();
      setProfesores(data.profesores || []);
    } catch (error) {
      logError('Error cargando profesores:', error);
    }
  }, [token]);

  useEffect(() => {
    fetchAsesoria();
    fetchProfesores();
  }, [fetchAsesoria, fetchProfesores]);

  const updateAsesoria = useCallback(async (updates) => {
    if (!token || !asesoriaId) return;
    setPending(true);
    try {
      // Convertir datetime-local a ISO string
      const convertToISO = (dateTimeLocal) => {
        if (!dateTimeLocal) return null;
        return new Date(dateTimeLocal).toISOString();
      };

      const updateData = { ...updates };
      if (updates.start_time !== undefined) {
        updateData.start_time = convertToISO(updates.start_time);
      }
      if (updates.end_time !== undefined) {
        updateData.end_time = convertToISO(updates.end_time);
      }

      const response = await fetch(buildApiUrl(`/api/asesorias/${asesoriaId}`), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar la asesoría');
      }

      await fetchAsesoria();
      return true;
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
      throw error;
    } finally {
      setPending(false);
    }
  }, [asesoriaId, token, notify, fetchAsesoria]);

  const handleSaveField = useCallback(async (field, value) => {
    const updateData = {};
    
    switch (field) {
      case 'profesor_id':
        updateData.profesor_id = value ? parseInt(value) : null;
        break;
      case 'Zoom':
        updateData.Zoom = value;
        break;
      case 'disponible':
        updateData.disponible = value;
        break;
      case 'text':
        updateData.text = value;
        break;
      case 'start_time':
        updateData.start_time = value ? new Date(value).toISOString() : null;
        break;
      case 'end_time':
        updateData.end_time = value ? new Date(value).toISOString() : null;
        break;
      case 'Precio':
        updateData.Precio = parseFloat(value) || 0;
        break;
      default:
        return;
    }

    try {
      await updateAsesoria(updateData);
      setEditState(prev => ({
        ...prev,
        [field]: { ...prev[field], editing: false },
      }));
      notify({
        title: 'Éxito',
        message: 'Campo actualizado correctamente',
        variant: 'success',
      });
    } catch (error) {
      // Error ya manejado en updateAsesoria
    }
  }, [updateAsesoria, notify]);

  const handleDeleteAsesoria = useCallback(async () => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar esta asesoría?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/asesorias/${asesoriaId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar la asesoría');
      }

      notify({
        title: 'Éxito',
        message: 'Asesoría eliminada correctamente',
        variant: 'success',
      });
      navigate('/admin/asesorias');
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [asesoriaId, token, notify, navigate]);

  const formatDate = (dateString) => {
    if (!dateString) return 'No definida';
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
    }).format(price || 0);
  };

  if (loading) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "asesorias"})}<main class="admin-main"><div class="AADP-container"><div class="AADP-loading">${__h(Spinner, {animation: "border"})}<p>Cargando asesoría...</p></div></div></main></div></div>`
    );
  }

  if (!asesoria) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "asesorias"})}<main class="admin-main"><div class="AADP-container"><div class="AADP-error"><h2>Asesoría no encontrada</h2><p>La asesoría que buscas no existe o fue eliminada.</p>${__h(Button, {variant: "primary", onClick: () => navigate('/admin/asesorias'), children: __lazy(() => __html`Volver a Asesorías`)})}</div></div></main></div></div>`
    );
  }

  const profesorName = asesoria.profesor
    ? `${asesoria.profesor.Nombre} ${asesoria.profesor.apellido}`
    : 'Profesor no asignado';
  const usuarioName = asesoria.usuario
    ? `${asesoria.usuario.nombre} ${asesoria.usuario.apellido}`
    : 'Usuario no asignado';

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "asesorias", onNavigate: (item) => navigate(item.path)})}<main class="admin-main"><div class="AADP-container"><div class="AADP-header"><div class="AADP-header-content"><button type="button" class="AADP-back-button"${__on("click", () => navigate('/admin/asesorias'))}><i class="bi-arrow-left-circle"></i>Volver</button><h1 class="AADP-title"><i class="bi-chat-dots"></i>Detalle de Asesoría</h1><p class="AADP-subtitle">ID: ${asesoria.id} • ${profesorName}</p></div><div class="AADP-actions"><span${__attr("class", `AADP-badge AADP-badge-${asesoria.disponible ? 'success' : 'secondary'}`)}>${asesoria.disponible ? 'Disponible' : 'No Disponible'}</span>${hasDeleteAsesorias && (
                  __html`<button type="button" class="AADP-action-btn AADP-action-btn-danger"${__on("click", handleDeleteAsesoria)}${__attr("disabled", pending)}><i class="bi-trash"></i>Eliminar</button>`
                )}</div></div><div class="AADP-asesoria-card">${asesoria.profesor && (
                __html`<div class="AADP-profesor-section">${asesoria.profesor.Foto && (
                    __html`<img${__attr("src", resolveImageUrl(asesoria.profesor.Foto))}${__attr("alt", profesorName)} class="AADP-profesor-image">`
                  )}<div class="AADP-profesor-info"><h2 class="AADP-profesor-name">${profesorName}</h2>${asesoria.profesor.Especialidad && (
                      __html`<p class="AADP-profesor-specialty">${asesoria.profesor.Especialidad}</p>`
                    )}${asesoria.profesor.Descripcion && (
                      __html`<p class="AADP-profesor-description">${asesoria.profesor.Descripcion}</p>`
                    )}</div></div>`
              )}<div class="AADP-asesoria-content"><div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Profesor *</label>${hasEditAsesorias && !editState.profesor_id.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, profesor_id: { ...prev.profesor_id, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.profesor_id.editing ? (
                    __html`<div class="AADP-field-edit"><select class="AADP-field-select"${__attr("value", editState.profesor_id.value || '')}${__on("change", (e) => {
                          const newValue = e.target.value ? parseInt(e.target.value) : null;
                          setEditState(prev => ({
                            ...prev,
                            profesor_id: { ...prev.profesor_id, value: newValue },
                          }));
                          handleSaveField('profesor_id', newValue);
                        })}${__on("focusout", () => setEditState(prev => ({ ...prev, profesor_id: { ...prev.profesor_id, editing: false } })))} autofocus><option value="">Selecciona un profesor</option>${profesores.map((prof) => (
                          __html`<option${__attr("data-key", prof.id)}${__attr("value", prof.id)}>${prof.Nombre} ${prof.apellido} ${prof.Especialidad ? `- ${prof.Especialidad}` : ''}</option>`
                        ))}</select></div>`
                  ) : (
                    __html`<div class="AADP-field-value">${profesorName}</div>`
                  )}</div>${asesoria.usuario && (
                  __html`<div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Usuario Asignado</label></div><div class="AADP-field-value">${usuarioName} (${asesoria.usuario.email})<span class="AADP-field-note">Asignado al comprar la asesoría</span></div></div>`
                )}<div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Precio (€) *</label>${hasEditAsesorias && !editState.Precio.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, Precio: { ...prev.Precio, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.Precio.editing ? (
                    __html`<div class="AADP-field-edit"><input type="number" step="0.01" min="0" class="AADP-field-input"${__attr("value", editState.Precio.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          Precio: { ...prev.Precio, value: parseFloat(e.target.value) || 0 },
                        })))}${__on("focusout", () => handleSaveField('Precio', editState.Precio.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('Precio', editState.Precio.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, Precio: { ...prev.Precio, editing: false } }));
                          }
                        })} autofocus></div>`
                  ) : (
                    __html`<div class="AADP-field-value AADP-field-value-price">${formatPrice(asesoria.Precio)}</div>`
                  )}</div><div class="AADP-field-item AADP-field-full-width"><div class="AADP-field-header"><label class="AADP-field-label">Link de Zoom</label>${hasEditAsesorias && !editState.Zoom.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, Zoom: { ...prev.Zoom, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.Zoom.editing ? (
                    __html`<div class="AADP-field-edit"><input type="url" class="AADP-field-input"${__attr("value", editState.Zoom.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          Zoom: { ...prev.Zoom, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('Zoom', editState.Zoom.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('Zoom', editState.Zoom.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, Zoom: { ...prev.Zoom, editing: false } }));
                          }
                        })} placeholder="https://zoom.us/j/..." autofocus></div>`
                  ) : (
                    __html`<div class="AADP-field-value">${asesoria.Zoom ? (
                        __html`<a${__attr("href", asesoria.Zoom)} target="_blank" rel="noopener noreferrer" class="AADP-link">${asesoria.Zoom}<i class="bi-box-arrow-up-right ms-2"></i></a>`
                      ) : (
                        'No definido'
                      )}</div>`
                  )}</div><div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Fecha y Hora de Inicio</label>${hasEditAsesorias && !editState.start_time.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, start_time: { ...prev.start_time, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.start_time.editing ? (
                    __html`<div class="AADP-field-edit"><input type="datetime-local" class="AADP-field-input"${__attr("value", editState.start_time.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          start_time: { ...prev.start_time, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('start_time', editState.start_time.value))} autofocus></div>`
                  ) : (
                    __html`<div class="AADP-field-value">${formatDate(asesoria.start_time)}</div>`
                  )}</div><div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Fecha y Hora de Fin</label>${hasEditAsesorias && !editState.end_time.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, end_time: { ...prev.end_time, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.end_time.editing ? (
                    __html`<div class="AADP-field-edit"><input type="datetime-local" class="AADP-field-input"${__attr("value", editState.end_time.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          end_time: { ...prev.end_time, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('end_time', editState.end_time.value))} autofocus></div>`
                  ) : (
                    __html`<div class="AADP-field-value">${formatDate(asesoria.end_time)}</div>`
                  )}</div><div class="AADP-field-item AADP-field-full-width"><div class="AADP-field-header"><label class="AADP-field-label">Texto de Referencia</label>${hasEditAsesorias && !editState.text.editing && (
                      __html`<button type="button" class="AADP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, text: { ...prev.text, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.text.editing ? (
                    __html`<div class="AADP-field-edit"><textarea class="AADP-field-textarea"${__attr("rows", 4)}${__attr("value", editState.text.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          text: { ...prev.text, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('text', editState.text.value))} autofocus></textarea></div>`
                  ) : (
                    __html`<div class="AADP-field-value">${asesoria.text || 'Sin texto de referencia'}</div>`
                  )}</div><div class="AADP-field-item"><div class="AADP-field-header"><label class="AADP-field-label">Disponible</label>${hasEditAsesorias && (
                      __h(Form.Check, {type: "switch", id: "disponible-switch", checked: editState.disponible.value, onChange: (e) => {
                          const newValue = e.target.checked;
                          setEditState(prev => ({
                            ...prev,
                            disponible: { ...prev.disponible, value: newValue },
                          }));
                          handleSaveField('disponible', newValue);
                        }})
                    )}</div>${!hasEditAsesorias && (
                    __html`<div class="AADP-field-value">${asesoria.disponible ? 'Sí' : 'No'}</div>`
                  )}</div></div></div></div></main></div></div>`
  );
};

const AdminAsesoriaDetallePage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminAsesoriaDetalleInner, {})}`)})
);

export default AdminAsesoriaDetallePage;

