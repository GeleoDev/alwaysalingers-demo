import { html as __html, h as __h, lazyChildren as __lazy, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useCallback, useEffect, useMemo, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import {
  Badge,
  Button,
  Form,
  Modal,
  Spinner,
  Table,
} from '../../lib/rb.js';
import AdminSidebar from '../../components/AdminSidebar/index.js';
import {
  AdminNotificationsProvider,
  useAdminNotifications,
} from '../../components/AdminNotifications/index.js';
import useAdminGuard from '../../hooks/useAdminGuard.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { hasAnyPermission, hasPermission, PERMISSION_IDS } from '../../utils/permissions.js';


import { logError } from '../../utils/logger.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  if (sanitized.startsWith('items/images/')) return `${base}/uploads/${sanitized}`;
  return `${base}/uploads/items/images/${sanitized}`;
};

const AdminItemDetalleInner = () => {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAdminGuard();
  const { notify } = useAdminNotifications();

  // Verificar permisos
  const hasEditItems = useMemo(() => hasPermission(user, PERMISSION_IDS.EDITAR_ITEMS), [user]);
  const hasActivateItems = useMemo(() => hasPermission(user, PERMISSION_IDS.ACTIVAR_ITEMS), [user]);
  const hasArchiveItems = useMemo(() => hasPermission(user, PERMISSION_IDS.ARCHIVAR_ITEMS), [user]);
  const canViewItemDetail = useMemo(
    () =>
      hasAnyPermission(user, [
        PERMISSION_IDS.VER_ITEMS,
        PERMISSION_IDS.VER_TODOS_ITEMS,
        PERMISSION_IDS.PANEL_ITEMS,
        PERMISSION_IDS.EDITAR_ITEMS,
      ]),
    [user],
  );

  useEffect(() => {
    if (user && !canViewItemDetail) {
      notify({
        title: 'Acceso denegado',
        message: 'No tienes permisos para ver este item.',
        variant: 'error',
      });
      navigate('/403', { replace: true });
    }
  }, [user, canViewItemDetail, navigate, notify]);

  const [item, setItem] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [pending, setPending] = useState(false);

  // Estados de edición
  const [editState, setEditState] = useState({
    name: { value: '', editing: false },
    shortDescription: { value: '', editing: false },
    fullDescription: { value: '', editing: false },
    sku: { value: '', editing: false },
    stock: { value: 0, editing: false },
    offer: { value: null, editing: false },
    category: { value: null, editing: false },
  });

  // Estados de imágenes
  const [images, setImages] = useState([]);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [expandedImages, setExpandedImages] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Estados de atributos
  const [attributes, setAttributes] = useState([]);
  const [showAttributeModal, setShowAttributeModal] = useState(false);
  const [attributeDraft, setAttributeDraft] = useState({ id: null, key: '', value: '' });
  const [attributeLoading, setAttributeLoading] = useState(false);
  const [expandedAttributes, setExpandedAttributes] = useState(true);
  const [variantes, setVariantes] = useState([]);
  const [variantLoading, setVariantLoading] = useState(false);
  const [variantImageUploadIndex, setVariantImageUploadIndex] = useState(null);
  const [expandedVariantes, setExpandedVariantes] = useState(true);

  const fetchItem = useCallback(async () => {
    if (!token || !itemId) return;
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/items/${itemId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`No se pudo cargar el item (${response.status})`);
      }

      const data = await response.json();
      const itemData = data.item || data;
      setItem(itemData);
      
      // Normalizar imágenes
      const normalizedImages = (itemData.images || []).map(img => ({
        id: img.id,
        image_url: img.image_url,
        position: img.position || 0,
        alt_text: img.alt_text || '',
      })).sort((a, b) => a.position - b.position);
      setImages(normalizedImages);
      setCurrentImageIndex(0);
      
      // Normalizar atributos
      const normalizedAttributes = (itemData.attributes || []).map(attr => ({
        id: attr.id,
        attribute_key: attr.attribute_key || attr.key || '',
        attribute_value: attr.attribute_value || attr.value || '',
      }));
      setAttributes(normalizedAttributes);

      setVariantes(
        (itemData.variantes || []).map((v) => ({
          id: v.id,
          nombre_variante: v.nombre_variante || '',
          precio_variante:
            v.precio_variante != null && v.precio_variante !== ''
              ? Number(v.precio_variante)
              : 0,
          imagen_variante: v.imagen_variante || '',
          stock_variante: Number.isFinite(Number(v.stock_variante))
            ? Math.max(0, parseInt(String(v.stock_variante), 10) || 0)
            : 0,
          oferta_variante:
            v.oferta_variante != null && v.oferta_variante !== ''
              ? Number(v.oferta_variante ?? v.OfertaDeVariable)
              : Number(v.OfertaDeVariable) || 0,
        })),
      );
      
      setEditState({
        name: { value: itemData.NombreItem || '', editing: false },
        shortDescription: { value: itemData.descripcionbreveitem || '', editing: false },
        fullDescription: { value: itemData.descripcioncompletaitem || '', editing: false },
        sku: { value: itemData.sku || '', editing: false },
        stock: { value: itemData.stockdisponible || 0, editing: false },
        offer: { value: itemData.Oferta || null, editing: false },
        category: { value: itemData.IDCategoria || null, editing: false },
      });
    } catch (error) {
      notify({
        title: 'Error al cargar el item',
        message: error.message,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [itemId, notify, token]);

  const fetchCategories = useCallback(async () => {
    if (!token) return;
    setLoadingCategories(true);
    try {
      const response = await fetch(buildApiUrl('/api/categorias'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar las categorías');
      }

      const data = await response.json();
      setCategories(Array.isArray(data.categorias) ? data.categorias : []);
    } catch (error) {
      logError('Error cargando categorías:', error);
    } finally {
      setLoadingCategories(false);
    }
  }, [token]);

  useEffect(() => {
    fetchItem();
    fetchCategories();
  }, [fetchItem, fetchCategories]);

  const updateItem = useCallback(async (updates) => {
    if (!token || !itemId) return;
    setPending(true);
    try {
      const response = await fetch(buildApiUrl(`/api/items/${itemId}`), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el item');
      }

      const data = await response.json();
      await fetchItem();
      return data;
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
      throw error;
    } finally {
      setPending(false);
    }
  }, [itemId, token, notify, fetchItem]);

  const uploadItemImageFile = useCallback(
    async (file) => {
      if (!file) {
        throw new Error('Seleccioná una imagen');
      }
      const formData = new FormData();
      formData.append('itemImage', file);

      const uploadResponse = await fetch(buildApiUrl('/api/items/upload-image'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json().catch(() => ({ error: 'Error al subir la imagen' }));
        throw new Error(errorData.error || `Error al subir la imagen (${uploadResponse.status})`);
      }

      const uploadData = await uploadResponse.json();
      const imagePath = uploadData.url || uploadData.file?.publicUrl;
      if (!imagePath) {
        throw new Error('No se recibió la ruta de la imagen');
      }
      return imagePath;
    },
    [token],
  );

  const handleVariantImageUpload = useCallback(
    async (index, file) => {
      if (!file) return;
      setVariantImageUploadIndex(index);
      try {
        const imagePath = await uploadItemImageFile(file);
        setVariantes((prev) =>
          prev.map((r, i) => (i === index ? { ...r, imagen_variante: imagePath } : r)),
        );
        notify({
          title: 'Imagen subida',
          message: 'La imagen quedó asignada a la variante. Recordá guardar variantes.',
          variant: 'success',
        });
      } catch (error) {
        notify({ title: 'Error', message: error.message, variant: 'error' });
      } finally {
        setVariantImageUploadIndex(null);
      }
    },
    [uploadItemImageFile, notify],
  );

  const handleClearVariantImage = useCallback((index) => {
    setVariantes((prev) =>
      prev.map((r, i) => (i === index ? { ...r, imagen_variante: '' } : r)),
    );
  }, []);

  const handleSaveField = useCallback(async (field, value) => {
    const updateData = {};
    
    switch (field) {
      case 'name':
        updateData.NombreItem = value;
        break;
      case 'shortDescription':
        updateData.descripcionbreveitem = value;
        break;
      case 'fullDescription':
        updateData.descripcioncompletaitem = value;
        break;
      case 'sku':
        updateData.sku = value;
        break;
      case 'stock':
        updateData.stockdisponible = parseInt(value) || 0;
        break;
      case 'offer':
        updateData.Oferta = value ? parseFloat(value) : null;
        break;
      case 'category':
        updateData.IDCategoria = parseInt(value);
        break;
      default:
        return;
    }

    try {
      await updateItem(updateData);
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
      // Error ya manejado en updateItem
    }
  }, [updateItem, notify]);

  const handleToggleActive = useCallback(async () => {
    if (!window.confirm(`¿Estás seguro de que quieres ${item.is_active ? 'desactivar' : 'activar'} este item?`)) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/items/${itemId}/activate`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: !item.is_active }),
      });

      if (!response.ok) {
        throw new Error('Error al cambiar el estado del item');
      }

      const data = await response.json();
      setItem((prev) => ({ ...prev, is_active: data.result?.is_active ?? !prev.is_active }));
      notify({
        title: 'Éxito',
        message: `Item ${data.result?.is_active ? 'activado' : 'desactivado'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [item?.is_active, itemId, token, notify]);

  const handleToggleArchive = useCallback(async () => {
    if (!window.confirm(`¿Estás seguro de que quieres ${item.archivado ? 'desarchivar' : 'archivar'} este item?`)) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl(`/api/items/${itemId}/archive`), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al cambiar el estado de archivo');
      }

      const data = await response.json();
      setItem((prev) => ({ ...prev, archivado: data.result?.archivado ?? !prev.archivado }));
      notify({
        title: 'Éxito',
        message: `Item ${data.result?.archivado ? 'archivado' : 'desarchivado'} correctamente`,
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [item?.archivado, itemId, token, notify]);

  const handleUploadImage = useCallback(async () => {
    if (!imageFile) {
      notify({ title: 'Error', message: 'Selecciona una imagen', variant: 'error' });
      return;
    }

    setImageLoading(true);
    try {
      const imageUrl = await uploadItemImageFile(imageFile);

      // Agregar la nueva imagen a la lista
      const newImages = [...images, {
        id: null,
        image_url: imageUrl,
        position: images.length,
        alt_text: '',
      }];

      await updateItem({ images: newImages.map((img, idx) => ({
        image_url: img.image_url,
        position: idx,
        alt_text: img.alt_text,
      })) });

      // Mover el carrusel a la última imagen agregada
      if (newImages.length > 2) {
        setCurrentImageIndex(Math.floor((newImages.length - 1) / 2) * 2);
      }

      setShowImageModal(false);
      setImageFile(null);
      notify({
        title: 'Éxito',
        message: 'Imagen subida correctamente',
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setImageLoading(false);
    }
  }, [imageFile, images, notify, updateItem, uploadItemImageFile]);

  const handleDeleteImage = useCallback(async (imageId, position) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar esta imagen?')) {
      return;
    }

    try {
      const newImages = images.filter(img => img.id !== imageId);
      await updateItem({ images: newImages.map((img, idx) => ({
        image_url: img.image_url,
        position: idx,
        alt_text: img.alt_text,
      })) });
      
      // Ajustar el índice del carrusel si es necesario
      if (currentImageIndex >= newImages.length - 1 && newImages.length > 0) {
        setCurrentImageIndex(Math.max(0, Math.ceil(newImages.length / 2) - 1) * 2);
      }
      
      notify({
        title: 'Éxito',
        message: 'Imagen eliminada correctamente',
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    }
  }, [images, updateItem, notify, currentImageIndex]);

  const handleSaveAttributes = useCallback(async () => {
    setAttributeLoading(true);
    try {
      // Filter out attributes with empty key or value before sending
      const validAttributes = attributes.filter(attr => attr.attribute_key?.trim() && attr.attribute_value?.trim());
      await updateItem({ attributes: validAttributes });
      setShowAttributeModal(false);
      notify({
        title: 'Éxito',
        message: 'Atributos guardados correctamente',
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setAttributeLoading(false);
    }
  }, [attributes, updateItem, notify]);

  const handleAddAttribute = useCallback(() => {
    if (!attributeDraft.key.trim() || !attributeDraft.value.trim()) {
      notify({ title: 'Error', message: 'La clave y el valor son requeridos', variant: 'error' });
      return;
    }

    const newAttribute = {
      id: null,
      attribute_key: attributeDraft.key.trim(),
      attribute_value: attributeDraft.value.trim(),
    };

    setAttributes(prev => [...prev, newAttribute]);
    setAttributeDraft({ id: null, key: '', value: '' });
    setShowAttributeModal(false);
  }, [attributeDraft, notify]);

  const handleEditAttribute = useCallback((index) => {
    const attr = attributes[index];
    setAttributeDraft({ id: attr.id, key: attr.attribute_key, value: attr.attribute_value });
    setShowAttributeModal(true);
  }, [attributes]);

  const handleUpdateAttribute = useCallback(() => {
    if (!attributeDraft.key.trim() || !attributeDraft.value.trim()) {
      notify({ title: 'Error', message: 'La clave y el valor son requeridos', variant: 'error' });
      return;
    }

    setAttributes(prev => prev.map((attr, idx) => {
      if (attr.id === attributeDraft.id || (!attr.id && idx === attributes.findIndex(a => !a.id))) {
        return {
          ...attr,
          attribute_key: attributeDraft.key.trim(),
          attribute_value: attributeDraft.value.trim(),
        };
      }
      return attr;
    }));

    setAttributeDraft({ id: null, key: '', value: '' });
    setShowAttributeModal(false);
  }, [attributeDraft, attributes, notify]);

  const handleDeleteAttribute = useCallback((index) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar este atributo?')) {
      return;
    }

    setAttributes(prev => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleSaveVariantes = useCallback(async () => {
    setVariantLoading(true);
    try {
      const payload = variantes
        .filter((row) => row.nombre_variante?.trim())
        .map((row) => {
          const rawOferta = parseFloat(row.oferta_variante);
          const ofertaVar = Number.isNaN(rawOferta)
            ? 0
            : Math.min(100, Math.max(0, rawOferta));
          return {
            nombre_variante: row.nombre_variante.trim(),
            precio_variante: Number(row.precio_variante) || 0,
            imagen_variante: row.imagen_variante?.trim() || null,
            stock_variante: Math.max(0, parseInt(String(row.stock_variante), 10) || 0),
            OfertaDeVariable: ofertaVar,
          };
        });
      await updateItem({ variantes: payload });
      notify({
        title: 'Éxito',
        message: 'Variantes guardadas correctamente',
        variant: 'success',
      });
    } catch (error) {
      notify({ title: 'Error', message: error.message, variant: 'error' });
    } finally {
      setVariantLoading(false);
    }
  }, [variantes, updateItem, notify]);

  const handleAddVariantRow = useCallback(() => {
    setVariantes((prev) => [
      ...prev,
      {
        id: null,
        nombre_variante: '',
        precio_variante: 0,
        imagen_variante: '',
        stock_variante: 0,
        oferta_variante: 0,
      },
    ]);
  }, []);

  const handleRemoveVariantRow = useCallback((index) => {
    setVariantes((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  if (loading) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "items"})}<main class="admin-main"><div class="AIDP-container"><div class="AIDP-loading">${__h(Spinner, {animation: "border"})}<p>Cargando item...</p></div></div></main></div></div>`
    );
  }

  if (!item) {
    return (
      __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "items"})}<main class="admin-main"><div class="AIDP-container"><div class="AIDP-error"><h2>Item no encontrado</h2><p>El item que buscas no existe o fue eliminado.</p>${__h(Button, {variant: "primary", onClick: () => navigate('/admin/items'), children: __lazy(() => __html`Volver a Items`)})}</div></div></main></div></div>`
    );
  }

  const categoryName = categories.find(c => c.id === item.IDCategoria)?.NombreCategoria || 'Sin categoría';
  const mainImage = images.length > 0 ? images[0] : null;

  return (
    __html`<div class="admin-dashboard"><div class="admin-layout">${__h(AdminSidebar, {activeKey: "items", onNavigate: (item) => navigate(item.path)})}<main class="admin-main"><div class="AIDP-container"><div class="AIDP-header"><div class="AIDP-header-content"><button type="button" class="AIDP-back-button"${__on("click", () => navigate('/admin/items'))}><i class="bi-arrow-left-circle"></i>Volver</button><h1 class="AIDP-title"><i class="bi-box-seam-fill"></i>${item.NombreItem || 'Item sin nombre'}</h1><p class="AIDP-subtitle">SKU: ${item.sku || 'N/A'} • Categoría: ${categoryName}</p></div><div class="AIDP-actions"><span${__attr("class", `AIDP-badge AIDP-badge-${item.is_active ? 'success' : 'secondary'}`)}>${item.is_active ? 'Activo' : 'Inactivo'}</span>${item.archivado && __html`<span class="AIDP-badge AIDP-badge-dark">Archivado</span>`}${hasActivateItems && (
                  __html`<button type="button"${__attr("class", `AIDP-action-btn AIDP-action-btn-${item.is_active ? 'warning' : 'success'}`)}${__on("click", handleToggleActive)}${__attr("disabled", pending)}><i${__attr("class", `bi-toggle-${item.is_active ? 'on' : 'off'}`)}></i>${item.is_active ? 'Desactivar' : 'Activar'}</button>`
                )}${hasArchiveItems && (
                  __html`<button type="button"${__attr("class", `AIDP-action-btn AIDP-action-btn-outline`)}${__on("click", handleToggleArchive)}${__attr("disabled", pending)}><i${__attr("class", `bi-archive${item.archivado ? '-fill' : ''}`)}></i>${item.archivado ? 'Desarchivar' : 'Archivar'}</button>`
                )}</div></div><div class="AIDP-item-card"><div class="AIDP-item-image-wrapper">${mainImage ? (
                  __html`<img${__attr("src", resolveImageUrl(mainImage.image_url))}${__attr("alt", item.NombreItem)} class="AIDP-item-image">`
                ) : (
                  __html`<div class="AIDP-image-placeholder"><i class="bi-box-seam"></i><p>Sin imagen</p></div>`
                )}${hasEditItems && (
                  __html`<div class="AIDP-image-overlay"><button type="button" class="AIDP-image-button"${__on("click", () => setShowImageModal(true))}><i class="bi-camera-video"></i>${images.length > 0 ? 'Cambiar imagen' : 'Agregar imagen'}</button></div>`
                )}</div><div class="AIDP-item-content"><div class="AIDP-field-item"><div class="AIDP-field-header"><label class="AIDP-field-label">Nombre del Item</label>${hasEditItems && !editState.name.editing && (
                      __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, name: { ...prev.name, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.name.editing ? (
                    __html`<div class="AIDP-field-edit"><input type="text" class="AIDP-field-input"${__attr("value", editState.name.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          name: { ...prev.name, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('name', editState.name.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('name', editState.name.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, name: { ...prev.name, editing: false } }));
                          }
                        })} autofocus></div>`
                  ) : (
                    __html`<div class="AIDP-field-value">${item.NombreItem || 'Sin nombre'}</div>`
                  )}</div><div class="AIDP-field-item"><div class="AIDP-field-header"><label class="AIDP-field-label">SKU</label>${hasEditItems && !editState.sku.editing && (
                      __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, sku: { ...prev.sku, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.sku.editing ? (
                    __html`<div class="AIDP-field-edit"><input type="text" class="AIDP-field-input AIDP-field-input-mono"${__attr("value", editState.sku.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          sku: { ...prev.sku, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('sku', editState.sku.value))}${__on("keydown", (e) => {
                          if (e.key === 'Enter') {
                            handleSaveField('sku', editState.sku.value);
                          } else if (e.key === 'Escape') {
                            setEditState(prev => ({ ...prev, sku: { ...prev.sku, editing: false } }));
                          }
                        })} autofocus></div>`
                  ) : (
                    __html`<div class="AIDP-field-value AIDP-field-value-mono">${item.sku || 'N/A'}</div>`
                  )}</div><div class="AIDP-field-item AIDP-field-full-width"><div class="AIDP-field-header"><label class="AIDP-field-label">Descripción Breve</label>${hasEditItems && !editState.shortDescription.editing && (
                      __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, shortDescription: { ...prev.shortDescription, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.shortDescription.editing ? (
                    __html`<div class="AIDP-field-edit"><textarea class="AIDP-field-textarea"${__attr("rows", 3)}${__attr("value", editState.shortDescription.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          shortDescription: { ...prev.shortDescription, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('shortDescription', editState.shortDescription.value))} autofocus></textarea></div>`
                  ) : (
                    __html`<div class="AIDP-field-value">${item.descripcionbreveitem || 'Sin descripción breve'}</div>`
                  )}</div><div class="AIDP-field-item AIDP-field-full-width"><div class="AIDP-field-header"><label class="AIDP-field-label">Descripción Completa</label>${hasEditItems && !editState.fullDescription.editing && (
                      __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, fullDescription: { ...prev.fullDescription, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.fullDescription.editing ? (
                    __html`<div class="AIDP-field-edit"><textarea class="AIDP-field-textarea"${__attr("rows", 5)}${__attr("value", editState.fullDescription.value)}${__on("change", (e) => setEditState(prev => ({
                          ...prev,
                          fullDescription: { ...prev.fullDescription, value: e.target.value },
                        })))}${__on("focusout", () => handleSaveField('fullDescription', editState.fullDescription.value))} autofocus></textarea></div>`
                  ) : (
                    __html`<div class="AIDP-field-value">${item.descripcioncompletaitem || 'Sin descripción completa'}</div>`
                  )}</div><div class="AIDP-field-row"><div class="AIDP-field-item"><div class="AIDP-field-header"><label class="AIDP-field-label">Stock Disponible</label>${hasEditItems && !editState.stock.editing && (
                        __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, stock: { ...prev.stock, editing: true } })))}><i class="bi-pencil"></i></button>`
                      )}</div>${editState.stock.editing ? (
                      __html`<div class="AIDP-field-edit"><input type="number" min="0" class="AIDP-field-input"${__attr("value", editState.stock.value)}${__on("change", (e) => setEditState(prev => ({
                            ...prev,
                            stock: { ...prev.stock, value: parseInt(e.target.value) || 0 },
                          })))}${__on("focusout", () => handleSaveField('stock', editState.stock.value))}${__on("keydown", (e) => {
                            if (e.key === 'Enter') {
                              handleSaveField('stock', editState.stock.value);
                            } else if (e.key === 'Escape') {
                              setEditState(prev => ({ ...prev, stock: { ...prev.stock, editing: false } }));
                            }
                          })} autofocus></div>`
                    ) : (
                      __html`<div class="AIDP-field-value">${item.stockdisponible ?? 0}</div>`
                    )}</div><div class="AIDP-field-item"><div class="AIDP-field-header"><label class="AIDP-field-label">Oferta (%)</label>${hasEditItems && !editState.offer.editing && (
                        __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, offer: { ...prev.offer, editing: true } })))}><i class="bi-pencil"></i></button>`
                      )}</div>${editState.offer.editing ? (
                      __html`<div class="AIDP-field-edit"><input type="number" min="0" max="100" step="0.01" class="AIDP-field-input"${__attr("value", editState.offer.value || '')}${__on("change", (e) => setEditState(prev => ({
                            ...prev,
                            offer: { ...prev.offer, value: e.target.value ? parseFloat(e.target.value) : null },
                          })))}${__on("focusout", () => handleSaveField('offer', editState.offer.value))}${__on("keydown", (e) => {
                            if (e.key === 'Enter') {
                              handleSaveField('offer', editState.offer.value);
                            } else if (e.key === 'Escape') {
                              setEditState(prev => ({ ...prev, offer: { ...prev.offer, editing: false } }));
                            }
                          })} autofocus></div>`
                    ) : (
                      __html`<div class="AIDP-field-value">${item.Oferta ? `${item.Oferta}%` : 'Sin oferta'}</div>`
                    )}</div></div><div class="AIDP-field-item"><div class="AIDP-field-header"><label class="AIDP-field-label">Categoría</label>${hasEditItems && !editState.category.editing && (
                      __html`<button type="button" class="AIDP-field-edit-btn"${__on("click", () => setEditState(prev => ({ ...prev, category: { ...prev.category, editing: true } })))}><i class="bi-pencil"></i></button>`
                    )}</div>${editState.category.editing ? (
                    __html`<div class="AIDP-field-edit"><select class="AIDP-field-select"${__attr("value", editState.category.value || '')}${__on("change", (e) => {
                          const newValue = e.target.value ? parseInt(e.target.value) : null;
                          setEditState(prev => ({
                            ...prev,
                            category: { ...prev.category, value: newValue },
                          }));
                          handleSaveField('category', newValue);
                        })}${__on("focusout", () => setEditState(prev => ({ ...prev, category: { ...prev.category, editing: false } })))} autofocus><option value="">Selecciona una categoría</option>${categories.map((cat) => (
                          __html`<option${__attr("data-key", cat.id)}${__attr("value", cat.id)}>${cat.NombreCategoria}</option>`
                        ))}</select></div>`
                  ) : (
                    __html`<div class="AIDP-field-value">${categoryName}</div>`
                  )}</div></div></div><section class="AIDP-images-section"><div class="AIDP-section-header"${__on("click", () => setExpandedImages(!expandedImages))}><h2 class="AIDP-section-title"><i${__attr("class", `bi-chevron-${expandedImages ? 'down' : 'right'} AIDP-section-chevron`)}></i>Imágenes del Item${images.length > 0 && (
                    __html`<span class="AIDP-section-count">(${images.length})</span>`
                  )}</h2>${expandedImages && hasEditItems && (
                  __html`<button type="button" class="AIDP-section-btn"${__on("click", (e) => {
                      e.stopPropagation();
                      setShowImageModal(true);
                    })}><i class="bi-plus-circle"></i>Agregar Imagen</button>`
                )}</div>${expandedImages && (
                __html`<div class="AIDP-images-carousel-wrapper">${images.length === 0 ? (
                    __html`<p class="AIDP-empty-text">No hay imágenes agregadas.</p>`
                  ) : (
                    __html`${images.length > 2 && (
                        __html`<button type="button" class="AIDP-carousel-btn AIDP-carousel-btn-prev"${__on("click", () => {
                            const maxIndex = images.length % 2 === 0 ? images.length - 2 : images.length - 1;
                            setCurrentImageIndex((prev) => (prev === 0 ? maxIndex : Math.max(0, prev - 2)));
                          })} aria-label="Imagen anterior"><i class="bi-chevron-left"></i></button>`
                      )}<div class="AIDP-images-carousel"><div class="AIDP-images-carousel-track"${__attr("style", {
                            transform: `translateX(-${currentImageIndex * 50}%)`,
                          })}>${images.map((img, index) => (
                            __html`<div${__attr("data-key", img.id || index)} class="AIDP-image-card"><img${__attr("src", resolveImageUrl(img.image_url))}${__attr("alt", img.alt_text || `Imagen ${index + 1}`)} class="AIDP-image-thumb"><div class="AIDP-image-actions"><span class="AIDP-badge AIDP-badge-secondary">Posición ${img.position + 1}</span>${hasEditItems && (
                                  __html`<button type="button" class="AIDP-image-delete-btn"${__on("click", () => handleDeleteImage(img.id, img.position))}><i class="bi-trash"></i></button>`
                                )}</div></div>`
                          ))}</div></div>${images.length > 2 && (
                        __html`<button type="button" class="AIDP-carousel-btn AIDP-carousel-btn-next"${__on("click", () => {
                            const maxIndex = images.length % 2 === 0 ? images.length - 2 : images.length - 1;
                            setCurrentImageIndex((prev) => (prev >= maxIndex ? 0 : prev + 2));
                          })} aria-label="Imagen siguiente"><i class="bi-chevron-right"></i></button>`
                      )}${images.length > 2 && (
                        __html`<div class="AIDP-carousel-indicators">${Array.from({ length: Math.ceil(images.length / 2) }).map((_, idx) => {
                            const slideIndex = idx * 2;
                            const maxIndex = images.length % 2 === 0 ? images.length - 2 : images.length - 1;
                            const isActive = currentImageIndex === slideIndex || 
                              (currentImageIndex > slideIndex && currentImageIndex <= Math.min(slideIndex + 1, maxIndex));
                            return (
                              __html`<button${__attr("data-key", idx)} type="button"${__attr("class", `AIDP-carousel-indicator ${isActive ? 'active' : ''}`)}${__on("click", () => setCurrentImageIndex(Math.min(slideIndex, maxIndex)))}${__attr("aria-label", `Ir a página ${idx + 1}`)}></button>`
                            );
                          })}</div>`
                      )}`
                  )}</div>`
              )}</section><section class="AIDP-attributes-section"><div class="AIDP-section-header"${__on("click", () => setExpandedVariantes(!expandedVariantes))}><h2 class="AIDP-section-title"><i${__attr("class", `bi-chevron-${expandedVariantes ? 'down' : 'right'} AIDP-section-chevron`)}></i>Variantes del producto</h2>${expandedVariantes && hasEditItems && (
                  __html`<div class="AIDP-section-actions"><button type="button" class="AIDP-section-btn AIDP-section-btn-outline"${__on("click", (e) => {
                        e.stopPropagation();
                        handleAddVariantRow();
                      })}><i class="bi-plus-circle"></i>Agregar variante</button><button type="button" class="AIDP-section-btn"${__on("click", (e) => {
                        e.stopPropagation();
                        handleSaveVariantes();
                      })}${__attr("disabled", variantLoading)}>${variantLoading ? (
                        __html`${__h(Spinner, {size: "sm", className: "AIDP-spinner"})}Guardando...`
                      ) : (
                        __html`<i class="bi-save"></i>Guardar variantes`
                      )}</button></div>`
                )}</div>${expandedVariantes && (
                __html`<div class="AIDP-attributes-content"><p class="AIDP-empty-text"${__attr("style", { marginBottom: '1rem' })}>Cada variante tiene precio, stock, oferta (%) e imagen propia. Subí el archivo y guardá variantes.</p>${variantes.length === 0 ? (
                    __html`<p class="AIDP-empty-text">No hay variantes. Agregá filas para color, talla, etc.</p>`
                  ) : (
                    __h(Table, {bordered: true, size: "sm", className: "AIDP-attributes-table", children: __lazy(() => __html`<thead><tr><th>Nombre</th><th>Precio (ARS)</th><th>OfertaDeVariable (%)</th><th>Imagen</th><th>Stock</th><th></th></tr></thead><tbody>${variantes.map((row, index) => (
                          __html`<tr${__attr("data-key", row.id || `new-${index}`)}><td>${__h(Form.Control, {type: "text", value: row.nombre_variante, onChange: (e) => {
                                  const val = e.target.value;
                                  setVariantes((prev) =>
                                    prev.map((r, i) => (i === index ? { ...r, nombre_variante: val } : r)),
                                  );
                                }, placeholder: "Ej: Azul"})}</td><td${__attr("style", { maxWidth: '120px' })}>${__h(Form.Control, {type: "number", min: "0", step: "0.01", value: row.precio_variante, onChange: (e) => {
                                  const val = e.target.value;
                                  setVariantes((prev) =>
                                    prev.map((r, i) =>
                                      i === index ? { ...r, precio_variante: val === '' ? '' : Number(val) } : r,
                                    ),
                                  );
                                }})}</td><td${__attr("style", { maxWidth: '110px' })}>${__h(Form.Control, {type: "number", min: "0", max: "100", step: "0.01", value: row.oferta_variante ?? '', onChange: (e) => {
                                  const val = e.target.value;
                                  setVariantes((prev) =>
                                    prev.map((r, i) =>
                                      i === index
                                        ? {
                                            ...r,
                                            oferta_variante: val === '' ? '' : Number(val),
                                          }
                                        : r,
                                    ),
                                  );
                                }, placeholder: "0"})}</td><td class="AIDP-variant-image-cell"><div class="AIDP-variant-image-box">${row.imagen_variante ? (
                                  __html`<img${__attr("src", resolveImageUrl(row.imagen_variante))}${__attr("alt", row.nombre_variante || 'Variante')} class="AIDP-variant-image-preview">`
                                ) : (
                                  __html`<div class="AIDP-variant-image-placeholder"><i class="bi-image"></i></div>`
                                )}<div class="AIDP-variant-image-actions"><label${__attr("class", `AIDP-variant-image-upload-btn ${
                                      variantImageUploadIndex === index ? 'is-loading' : ''
                                    }`)}><input type="file" accept="image/*" hidden${__attr("disabled", variantImageUploadIndex != null)}${__on("change", (e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleVariantImageUpload(index, file);
                                        e.target.value = '';
                                      })}>${variantImageUploadIndex === index ? (
                                      __html`${__h(Spinner, {animation: "border", size: "sm"})}<span>Subiendo…</span>`
                                    ) : (
                                      __html`<i class="bi-upload"></i><span>${row.imagen_variante ? 'Cambiar' : 'Subir'}</span>`
                                    )}</label>${row.imagen_variante ? (
                                    __html`<button type="button" class="AIDP-variant-image-clear-btn" title="Quitar imagen"${__attr("disabled", variantImageUploadIndex != null)}${__on("click", () => handleClearVariantImage(index))}><i class="bi-x-lg"></i></button>`
                                  ) : null}</div></div></td><td${__attr("style", { maxWidth: '100px' })}>${__h(Form.Control, {type: "number", min: "0", value: row.stock_variante, onChange: (e) => {
                                  const val = e.target.value;
                                  setVariantes((prev) =>
                                    prev.map((r, i) =>
                                      i === index
                                        ? { ...r, stock_variante: val === '' ? '' : parseInt(val, 10) || 0 }
                                        : r,
                                    ),
                                  );
                                }})}</td><td><button type="button" class="AIDP-table-btn AIDP-table-btn-delete"${__on("click", () => handleRemoveVariantRow(index))}><i class="bi-trash"></i></button></td></tr>`
                        ))}</tbody>`)})
                  )}</div>`
              )}</section><section class="AIDP-attributes-section"><div class="AIDP-section-header"${__on("click", () => setExpandedAttributes(!expandedAttributes))}><h2 class="AIDP-section-title"><i${__attr("class", `bi-chevron-${expandedAttributes ? 'down' : 'right'} AIDP-section-chevron`)}></i>Atributos del Item</h2>${expandedAttributes && hasEditItems && (
                  __html`<div class="AIDP-section-actions"><button type="button" class="AIDP-section-btn AIDP-section-btn-outline"${__on("click", (e) => {
                        e.stopPropagation();
                        setAttributeDraft({ id: null, key: '', value: '' });
                        setShowAttributeModal(true);
                      })}><i class="bi-plus-circle"></i>Agregar Atributo</button><button type="button" class="AIDP-section-btn"${__on("click", (e) => {
                        e.stopPropagation();
                        handleSaveAttributes();
                      })}${__attr("disabled", attributeLoading)}>${attributeLoading ? (
                        __html`${__h(Spinner, {size: "sm", className: "AIDP-spinner"})}Guardando...`
                      ) : (
                        __html`<i class="bi-save"></i>Guardar Cambios`
                      )}</button></div>`
                )}</div>${expandedAttributes && (
                __html`<div class="AIDP-attributes-content">${attributes.length === 0 ? (
                    __html`<p class="AIDP-empty-text">No hay atributos agregados.</p>`
                  ) : (
                    __html`<table class="AIDP-attributes-table"><thead><tr><th>Clave</th><th>Valor</th>${hasEditItems && __html`<th>Acciones</th>`}</tr></thead><tbody>${attributes.map((attr, index) => (
                          __html`<tr${__attr("data-key", attr.id || index)}><td>${attr.attribute_key}</td><td>${attr.attribute_value}</td>${hasEditItems && (
                              __html`<td><button type="button" class="AIDP-table-btn AIDP-table-btn-edit"${__on("click", () => handleEditAttribute(index))}><i class="bi-pencil"></i></button><button type="button" class="AIDP-table-btn AIDP-table-btn-delete"${__on("click", () => handleDeleteAttribute(index))}><i class="bi-trash"></i></button></td>`
                            )}</tr>`
                        ))}</tbody></table>`
                  )}</div>`
              )}</section></div></main></div>${__h(Modal, {show: showImageModal, onHide: () => setShowImageModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`Subir Imagen`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Seleccionar Imagen`)})}${__h(Form.Control, {type: "file", accept: "image/*", onChange: (e) => setImageFile(e.target.files[0])})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowImageModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: handleUploadImage, disabled: !imageFile || imageLoading, children: __lazy(() => __html`${imageLoading ? (
              __html`${__h(Spinner, {size: "sm", className: "me-2"})}Subiendo...`
            ) : (
              __html`<i class="bi-upload me-2"></i>Subir Imagen`
            )}`)})}`)})}`)})}${__h(Modal, {show: showAttributeModal, onHide: () => setShowAttributeModal(false), centered: true, children: __lazy(() => __html`${__h(Modal.Header, {closeButton: true, children: __lazy(() => __html`${__h(Modal.Title, {children: __lazy(() => __html`${attributeDraft.id ? 'Editar Atributo' : 'Agregar Atributo'}`)})}`)})}${__h(Modal.Body, {children: __lazy(() => __html`${__h(Form.Group, {className: "mb-3", children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Clave *`)})}${__h(Form.Control, {type: "text", value: attributeDraft.key, onChange: (e) => setAttributeDraft(prev => ({ ...prev, key: e.target.value })), placeholder: "Ej: Color, Talla, Material"})}`)})}${__h(Form.Group, {children: __lazy(() => __html`${__h(Form.Label, {children: __lazy(() => __html`Valor *`)})}${__h(Form.Control, {type: "text", value: attributeDraft.value, onChange: (e) => setAttributeDraft(prev => ({ ...prev, value: e.target.value })), placeholder: "Ej: Rojo, M, Algodón"})}`)})}`)})}${__h(Modal.Footer, {children: __lazy(() => __html`${__h(Button, {variant: "secondary", onClick: () => setShowAttributeModal(false), children: __lazy(() => __html`Cancelar`)})}${__h(Button, {variant: "primary", onClick: attributeDraft.id ? handleUpdateAttribute : handleAddAttribute, disabled: !attributeDraft.key.trim() || !attributeDraft.value.trim(), children: __lazy(() => __html`${attributeDraft.id ? 'Actualizar' : 'Agregar'}`)})}`)})}`)})}</div>`
  );
};

const AdminItemDetallePage = () => (
  __h(AdminNotificationsProvider, {children: __lazy(() => __html`${__h(AdminItemDetalleInner, {})}`)})
);

export default AdminItemDetallePage;
