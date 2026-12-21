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

const AdminProfesorDetalleInner = () => {
  const { profesorId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();

  // Verificar permisos
  const hasViewProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.VER_PROFESORES), [user]);
  const hasEditProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_PROFESORES), [user]);
  const hasDeleteProfesores = useMemo(() => hasPermission(user, PERMISSION_IDS.ELIMINAR_PROFESORES), [user]);

  useEffect(() => {
    if (user && !hasViewProfesores) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para ver este profesor.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, hasViewProfesores, navigate, notify]);

  const [profesor, setProfesor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageLoading, setImageLoading] = useState(false);

  // Estados de edición
  const [editState, setEditState] = useState({
    Nombre: { value: '', editing: false },
    apellido: { value: '', editing: false },
    Especialidad: { value: '', editing: false },
    Descripcion: { value: '', editing: false },
    Foto: { value: '', editing: false },
  });

  const fetchProfesor = useCallback(async () => {
    if (!token || !profesorId) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/profesores/${profesorId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`No se pudo cargar el profesor (${response.status})`);
      }

      const data = await response.json();
      const profesorData = data.profesor || data;
      setProfesor(profesorData);

      setEditState({
        Nombre: { value: profesorData.Nombre || '', editing: false },
        apellido: { value: profesorData.apellido || '', editing: false },
        Especialidad: { value: profesorData.Especialidad || '', editing: false },
        Descripcion: { value: profesorData.Descripcion || '', editing: false },
        Foto: { value: profesorData.Foto || '', editing: false },
      });
    } catch (error) {
      logError('[AdminProfesorDetallePage] Error fetching profesor:', error);
      notify({
        title: 'Error al cargar el profesor',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [profesorId, notify, token]);

  useEffect(() => {
    fetchProfesor();
  }, [fetchProfesor]);

  const updateProfesor = useCallback(async (updates) => {
    if (!token || !profesorId) return;
    setPending(true);
    try {
      const response = await fetch(buildApiUrl(`/api/profesores/${profesorId}`), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el profesor');
      }

      await fetchProfesor();
      return true;
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
      throw error;
    } finally {
      setPending(false);
    }
  }, [profesorId, token, notify, fetchProfesor]);

  const handleSaveField = useCallback(async (field, value) => {
    const updateData = {};
    
    switch (field) {
      case 'Nombre':
        updateData.Nombre = value;
        break;
      case 'apellido':
        updateData.apellido = value;
        break;
      case 'Especialidad':
        updateData.Especialidad = value;
        break;
      case 'Descripcion':
        updateData.Descripcion = value;
        break;
      case 'Foto':
        updateData.Foto = value;
        break;
      default:
        return;
    }

    try {
      await updateProfesor(updateData);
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
      // Error ya manejado en updateProfesor
    }
  }, [updateProfesor, notify]);

  const handleDeleteProfesor = useCallback(async () => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar este profesor?')) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/profesores/${profesorId}`), {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al eliminar el profesor');
      }

      notify({
        title: 'Éxito',
        message: 'Profesor eliminado correctamente',
        variant: 'success',
      });
      navigate('/admin/profesores');
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [profesorId, token, notify, navigate]);

  if (loading) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "profesores"})}<main class="admin-main"><div class="APDP-container"><div class="APDP-loading">${__h(Spinner, {animation: "border"})}<p>Cargando profesor...</p></div></div></main></div></div>`
    );
  }

  if (!profesor) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "profesores"})}<main class="admin-main"><div class="APDP-container"><div class="APDP-error"><h2>Profesor no encontrado</h2><p>El profesor que buscas no existe o fue eliminado.</p>${__h(Button, {variant: "primary", onClick: () => navigate('/admin/profesores'), children: __lazy(() => __html`Volver a Profesores`)})}</div></div></main></div></div>`
    );
  }

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "profesores", onNavigate: (item) => navigate(item.path)})}<main class="admin-main"><div class="APDP-container"><div class="APDP-header"><div class="APDP-header-content"><button type="button" class="APDP-back-button"${__on("click", () => navigate('/admin/profesores'))}><i class="bi-arrow-left-circle"></i>Volver</button><h1 class="APDP-title"><i class="bi-person-badge"></i>${profesor.Nombre} ${profesor.apellido}</h1><p class="APDP-subtitle">ID: ${profesor.id} ${profesor.Especialidad && `• ${profesor.Especialidad}`}</p></div><div class="APDP-actions">${hasDeleteProfesores && (
                  __html`<button type="button" class="APDP-action-btn APDP-action-btn-danger"${__on("click", handleDeleteProfesor)}${__attr("disabled", pending)}><i class="bi-trash"></i>Eliminar</button>`
                )}</div></div><div class="APDP-profesor-card"><div class="APDP-profesor-image-section">${profesor.Foto ? (
                  __html`<img${__attr("src", resolveImageUrl(profesor.Foto))}${__attr("alt", `${profesor.Nombre} ${profesor.apellido}`)} class="APDP-profesor-image">`
                ) : (
                  __html`<div class="APDP-profesor-image-placeholder"><i class="bi-person-badge"></i><p>Sin foto</p></div>`
                )}${hasEditProfesores && (
                  __html`<div class="APDP-profesor-image-overlay"><button type="button" class="APDP-profesor-image-button"${__on("click", () => {
                        setImageUrl(profesor.Foto || '');
                        setShowImageModal(true);
                      })}><i class="bi-camera-video"></i>${profesor.Foto ? 'Cambiar foto' : 'Agregar foto'}</button></div>`
                )}</div><div class="APDP-profesor-content"><div class="APDP-field-item"><div class="APDP-field-header"><label class="APDP-field-label">Nombre *</label>${hasEditProfesores && !editState.Nombre.editing && (
                      __html`<button type="button" class="APDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, Nombre: { ...prev.Nombre, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.Nombre.editing ? (
                    __html`<div class="APDP-field-edit"><input type="text" class="APDP-field-input"${__attr("value", editState.Nombre.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          Nombre: { ...prev.Nombre, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('Nombre', editState.Nombre.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('Nombre', editState.Nombre.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, Nombre: { ...prev.Nombre, editing: false } }));
                          }
                        })} autofocus></div>`
                  ) : (
                    __html`<div class="APDP-field-value">${profesor.Nombre || 'Sin nombre'}</div>`
                  )}</div><div class="APDP-field-item"><div class="APDP-field-header"><label class="APDP-field-label">Apellido *</label>${hasEditProfesores && !editState.apellido.editing && (
                      __html`<button type="button" class="APDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, apellido: { ...prev.apellido, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.apellido.editing ? (
                    __html`<div class="APDP-field-edit"><input type="text" class="APDP-field-input"${__attr("value", editState.apellido.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          apellido: { ...prev.apellido, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('apellido', editState.apellido.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('apellido', editState.apellido.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, apellido: { ...prev.apellido, editing: false } }));
                          }
                        })} autofocus></div>`
                  ) : (
                    __html`<div class="APDP-field-value">${profesor.apellido || 'Sin apellido'}</div>`
                  )}</div><div class="APDP-field-item"><div class="APDP-field-header"><label class="APDP-field-label">Especialidad</label>${hasEditProfesores && !editState.Especialidad.editing && (
                      __html`<button type="button" class="APDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, Especialidad: { ...prev.Especialidad, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.Especialidad.editing ? (
                    __html`<div class="APDP-field-edit"><input type="text" class="APDP-field-input"${__attr("value", editState.Especialidad.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          Especialidad: { ...prev.Especialidad, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('Especialidad', editState.Especialidad.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('Especialidad', editState.Especialidad.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, Especialidad: { ...prev.Especialidad, editing: false } }));
                          }
                        })} placeholder="Ej: Odontología, Ortodoncia, etc." autofocus></div>`
                  ) : (
                    __html`<div class="APDP-field-value">${profesor.Especialidad || 'Sin especialidad'}</div>`
                  )}</div><div class="APDP-field-item APDP-field-full-width"><div class="APDP-field-header"><label class="APDP-field-label">Descripción</label>${hasEditProfesores && !editState.Descripcion.editing && (
                      __html`<button type="button" class="APDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, Descripcion: { ...prev.Descripcion, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.Descripcion.editing ? (
                    __html`<div class="APDP-field-edit"><textarea class="APDP-field-textarea"${__attr("rows", 5)}${__attr("value", editState.Descripcion.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          Descripcion: { ...prev.Descripcion, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('Descripcion', editState.Descripcion.value))} placeholder="Descripción del profesor..." autofocus></textarea></div>`
                  ) : (
                    __html`<div class="APDP-field-value">${profesor.Descripcion || 'Sin descripción'}</div>`
                  )}</div></div></div></div></main></div>${__h(Modal, {show: showImageModal, onHide: () => setShowImageModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Cambiar Foto del Profesor`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`URL de la Foto`)})}${__h(Form.Control, {type: "url", value: imageUrl, onChange: (e) => setImageUrl(e.target.value), placeholder: "https://ejemplo.com/foto.jpg", disabled: imageLoading})}${imageUrl && (
              __html`<div class="text-center mt-3"><img${__attr("src", resolveImageUrl(imageUrl))} alt="Preview"${__attr("style", { maxHeight: '200px', maxWidth: '100%', objectFit: 'contain', borderRadius: '0.5rem' })}${__on("error", (e) => {
                    e.target.style.display = 'none';
                  })}></div>`
            )}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowImageModal(false), disabled: imageLoading, children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: async () => {
              setImageLoading(true);
              try {
                await handleSaveField('Foto', imageUrl);
                setShowImageModal(false);
                setImageUrl('');
              } catch (error) {
                // Error ya manejado
              } finally {
                setImageLoading(false);
              }
            }, disabled: imageLoading, children: __lazy(() => __html`${imageLoading ? (
              __html`${__h(Spinner, {animation: "border", size: "sm", className: "me-2"})}Guardando...`
            ) : (
              __html`<i class="bi-check-circle me-2"></i>Guardar Foto`
            )}`)})}`)})}`)})}</div>`
  );
};

const AdminProfesorDetallePage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminProfesorDetalleInner, {})}`)})
);

export default AdminProfesorDetallePage;

