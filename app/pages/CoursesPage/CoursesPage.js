import { html as __html, h as __h, lazyChildren as __lazy, attr as __attr, on as __on } from '../../lib/runtime.js';
import { useEffect, useMemo, useState, useCallback } from '../../lib/runtime.js';
import { Link, useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { useCart } from '../../context/CartContext.js';


import { log, logError } from '../../utils/logger.js';
import { formatARS } from '../../utils/currency.js';

const CoursesPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { notify } = useNotifications();
  const { addToCart } = useCart();
  const [courses, setCourses] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [acquiringCourseId, setAcquiringCourseId] = useState(null);
  const [filters, setFilters] = useState({
    gratis: false,
    nuevo: false,
    oferta: false,
    categoria: ''
  });

  useEffect(() => {
    fetchCourses();
    fetchBundles();
    fetchCategories();
  }, []);

  const fetchCourses = async () => {
    try {
      // Obtener productos públicos de cursos activos
      // Incluir token si el usuario está autenticado para verificar si tiene los cursos
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch(buildApiUrl('/api/products/public/courses'), {
        headers
      });
      if (!response.ok) throw new Error('Error al cargar cursos');
      const data = await response.json();
      setCourses(Array.isArray(data.products) ? data.products : []);
    } catch (error) {
      logError('[CoursesPage] Error fetching courses:', error);
    } finally {
      setLoading(false);
    }
  };

  // Función helper para obtener imagen según el tipo de producto
  const getProductImage = async (product) => {
    const referenceId = product.referenceId || product.reference_id;
    const productType = product.type;
    
    if (!referenceId || !productType) {
      return null;
    }

    try {
      if (productType === 'course') {
        const response = await fetch(buildApiUrl(`/api/courses/public/${referenceId}`));
        if (!response.ok) return null;
        const data = await response.json();
        return data.course?.imagen || null;
      } else if (productType === 'event') {
        const response = await fetch(buildApiUrl(`/api/events/public/${referenceId}`));
        if (!response.ok) return null;
        const data = await response.json();
        const eventData = data.event || {};
        return eventData.imagen || eventData.imagenevento || null;
      } else if (productType === 'item' || productType === 'items' || productType === 'physical') {
        const response = await fetch(buildApiUrl(`/api/products/public/item/${referenceId}`));
        if (!response.ok) return null;
        const data = await response.json();
        const itemData = data.product?.item || {};
        
        // Intentar obtener imagen de diferentes fuentes
        // 1. De images array (objetos con image_url)
        if (itemData.images && Array.isArray(itemData.images) && itemData.images.length > 0) {
          const firstImage = itemData.images[0];
          if (firstImage.image_url) {
            return firstImage.image_url;
          }
        }
        
        // 2. De imagenes array (strings)
        if (itemData.imagenes && Array.isArray(itemData.imagenes) && itemData.imagenes.length > 0) {
          return itemData.imagenes[0];
        }
        
        // 3. Si imagenes es un string, intentar parsearlo
        if (itemData.imagenes && typeof itemData.imagenes === 'string') {
          try {
            const parsed = JSON.parse(itemData.imagenes);
            if (Array.isArray(parsed) && parsed.length > 0) {
              return parsed[0];
            }
          } catch (e) {
            // Si no es JSON válido, usar el string directamente
            return itemData.imagenes;
          }
        }
        
        return null;
      }
      
      return null;
    } catch (err) {
      logError(`[CoursesPage] Error fetching image for ${productType} (referenceId: ${referenceId}):`, err);
      return null;
    }
  };

  const fetchBundles = async () => {
    try {
      const response = await fetch(buildApiUrl('/api/bundles/public'));
      if (!response.ok) throw new Error('Error al cargar bundles');
      const data = await response.json();
      
      // Filtrar bundles que incluyan al menos 1 producto (cualquier tipo)
      const validBundles = (data.bundles || []).filter(bundle => {
        const products = bundle.products || [];
        return products.length >= 1;
      });
      
      // Obtener información e imágenes para los primeros 2 productos de cada bundle
      const bundlesWithImages = await Promise.all(
        validBundles.map(async (bundle) => {
          const products = bundle.products || [];
          const productsToFetch = products.slice(0, 2);
          
          const productsWithImages = await Promise.all(
            productsToFetch.map(async (product) => {
              // Obtener imagen del producto
              let imageUrl = await getProductImage(product);
              
              // Si no se obtuvo imagen, intentar con campos alternativos del producto directamente
              if (!imageUrl) {
                imageUrl = product.image || product.imagen || product.imagenevento || null;
              }
              
              return {
                ...product,
                imageUrl: imageUrl,
                image: imageUrl || product.image,
                imagen: imageUrl || product.imagen,
                imagenevento: imageUrl || product.imagenevento,
                referenceId: product.referenceId || product.reference_id
              };
            })
          );
          
          // Si solo hay 1 producto, agregar un placeholder para el segundo
          if (productsWithImages.length === 1) {
            productsWithImages.push({
              id: `placeholder-${bundle.id}`,
              type: 'placeholder',
              imageUrl: null,
              isPlaceholder: true
            });
          }
          
          return {
            ...bundle,
            products: productsWithImages
          };
        })
      );
      
      setBundles(bundlesWithImages);
    } catch (error) {
      logError('[CoursesPage] Error fetching bundles:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      // Usar endpoint público o crear uno nuevo
      const response = await fetch(buildApiUrl('/api/courses/categories'));
      if (response.ok) {
        const data = await response.json();
        setCategories(Array.isArray(data.categories) ? data.categories : []);
      }
    } catch (error) {
      logError('[CoursesPage] Error fetching categories:', error);
    }
  };

  const filteredCourses = useMemo(() => {
    let filtered = courses;

    // Filtro de búsqueda
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter(course => {
        const name = (course.course?.nombre || course.name || '').toLowerCase();
        const desc = (course.course?.descripcionBreve || course.description || '').toLowerCase();
        return name.includes(term) || desc.includes(term);
      });
    }

    // Filtro Gratis
    if (filters.gratis) {
      filtered = filtered.filter(course => course.price === 0);
    }

    // Filtro Nuevo (creado hace menos de 1 mes)
    if (filters.nuevo) {
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      filtered = filtered.filter(course => {
        const createdDate = new Date(course.created_at || course.course?.created_at);
        return createdDate >= oneMonthAgo;
      });
    }

    // Filtro Oferta
    if (filters.oferta) {
      filtered = filtered.filter(course => {
        const discountPercent = parseFloat(course.discountPercent || course.course?.discountPercent || 0);
        return discountPercent > 0;
      });
    }

    // Filtro Categoría
    if (filters.categoria) {
      filtered = filtered.filter(course => {
        const courseCategoryId = course.course?.categoriaId || course.course?.categoria?.id;
        return courseCategoryId === parseInt(filters.categoria);
      });
    }

    return filtered;
  }, [courses, search, filters]);

  const calculateFinalPrice = (price, discountPercent) => {
    if (discountPercent > 0) {
      return price * (1 - discountPercent / 100);
    }
    return price;
  };

  const resolveImageUrl = (source) => {
    if (!source) return null;
    const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
    if (/^https?:\/\//i.test(sanitized)) return sanitized;
    const base = getApiBaseUrl();
    if (sanitized.startsWith('/')) return `${base}${sanitized}`;
    if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
    return `${base}/uploads/${sanitized}`;
  };

  const handleAcquireFreeCourse = useCallback(async (course) => {
    if (!user || !token) {
      navigate('/login', { state: { from: '/courses' } });
      return;
    }

    if (!course.id) {
      notify({
        message: 'No se pudo obtener la información del producto.',
        type: 'error',
      });
      return;
    }

    setAcquiringCourseId(course.id);
    try {
      const response = await fetch(buildApiUrl('/api/products/grant-access'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: course.id,
          productType: 'course',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al adquirir el curso (${response.status})`);
      }

      notify({
        message: '¡Curso adquirido! El curso gratuito se agregó a tu cuenta exitosamente.',
        type: 'success',
      });
    } catch (err) {
      logError('[CoursesPage] Error adquiriendo curso gratuito:', err);
      notify({
        message: err.message || 'No se pudo adquirir el curso. Por favor, intenta nuevamente.',
        type: 'error',
      });
    } finally {
      setAcquiringCourseId(null);
    }
  }, [user, token, navigate, notify]);

  return (
    __html`<div class="courses-page aa-page"><header class="aa-pagehead"><div class="aa-pagehead__inner"><nav class="aa-crumbs" aria-label="Ruta de navegación">${__h(Link, {to: "/", children: __lazy(() => __html`Inicio`)})} / <span>Cursos</span></nav><div class="aa-pagehead__row"><div class="courses-head-text"><h1>Cursos online de ortodoncia</h1><p>Formación 100% online con acceso de por vida, certificado incluido y soporte de especialistas.</p></div><div class="courses-head-pills"><span class="aa-pill aa-pill--blue"><i class="bi-infinity" aria-hidden="true"></i> Acceso de por vida</span><span class="aa-pill aa-pill--green"><i class="bi-patch-check" aria-hidden="true"></i> Certificado incluido</span><span class="aa-pill aa-pill--gray"><i class="bi-headset" aria-hidden="true"></i> Soporte experto</span></div></div></div></header><section class="courses-filters-section"><div class="courses-filters-container"><div class="courses-search"><i class="bi-search courses-search-icon"></i><input type="text" class="courses-search-input" placeholder="Buscar cursos..."${__attr("value", search)}${__on("change", (e) => setSearch(e.target.value))}></div><div class="courses-filters"><button${__attr("class", `courses-filter-btn ${filters.gratis ? 'active' : ''}`)}${__on("click", () => setFilters({ ...filters, gratis: !filters.gratis }))}><i class="bi-gift"></i>Gratis</button><button${__attr("class", `courses-filter-btn ${filters.nuevo ? 'active' : ''}`)}${__on("click", () => setFilters({ ...filters, nuevo: !filters.nuevo }))}><i class="bi-star"></i>Nuevo</button><button${__attr("class", `courses-filter-btn ${filters.oferta ? 'active' : ''}`)}${__on("click", () => setFilters({ ...filters, oferta: !filters.oferta }))}><i class="bi-tag"></i>Oferta</button><select class="courses-filter-select"${__attr("value", filters.categoria)}${__on("change", (e) => setFilters({ ...filters, categoria: e.target.value }))}><option value="">Todas las categorías</option>${categories.map((cat) => (
                __html`<option${__attr("data-key", cat.id)}${__attr("value", cat.id)}>${cat.nombre}</option>`
              ))}</select></div></div></section><section class="courses-grid-section"><div class="courses-grid-container"><h2 class="courses-section-title">Cursos Disponibles</h2>${loading ? (
            __html`<div class="courses-loading"><div class="courses-spinner"></div><p>Cargando cursos...</p></div>`
          ) : filteredCourses.length === 0 ? (
            __html`<div class="courses-empty"><i class="bi-inbox courses-empty-icon"></i><p>No se encontraron cursos</p></div>`
          ) : (
            __html`<div class="courses-grid">${filteredCourses.map((course) => {
                // Obtener descuento del curso o del producto
                const discountPercent = parseFloat(course.discountPercent || course.course?.discountPercent || 0);
                const finalPrice = calculateFinalPrice(course.price, discountPercent);
                const isFree = finalPrice === 0 || course.price === 0;
                const courseName = course.course?.nombre || course.course?.titulo || course.name || 'Curso sin nombre';
                const courseDesc = course.course?.descripcionBreve || course.description || '';
                // Intentar obtener imagen de múltiples fuentes
                const courseImage = resolveImageUrl(
                  course.image || 
                  course.imagen || 
                  course.course?.imagen || 
                  course.course?.image
                );
                
                return (
                  __html`<div${__attr("data-key", course.id)} class="course-card"><div class="course-card-image">${courseImage ? (
                        __html`<img${__attr("src", courseImage)}${__attr("alt", courseName)}>`
                      ) : (
                        __html`<div class="course-card-image-placeholder"><i class="bi-journal-text"></i></div>`
                      )}${discountPercent > 0 && (
                        __html`<div class="course-card-badge">-${discountPercent}% OFF</div>`
                      )}</div><div class="course-card-content"><h3 class="course-card-title">${courseName}</h3><p class="course-card-description">${courseDesc}</p><div class="course-card-price">${discountPercent > 0 ? (
                          __html`<span class="course-card-price-original">${formatARS(course.price)}</span><span class="course-card-price-final">${formatARS(finalPrice)}</span>`
                        ) : (
                          __html`<span class="course-card-price-final">${course.price === 0 ? 'Gratis' : formatARS(course.price)}</span>`
                        )}</div><div class="course-card-actions"><button class="course-card-btn course-card-btn-info"${__on("click", () => navigate(`/courses/${course.referenceId || course.id}`))}>Ver curso <span aria-hidden="true">→</span></button>${course.isAcquired ? (
                          __html`<button class="course-card-btn course-card-btn-acquired" disabled><i class="bi-check-circle-fill"></i>Ya adquirido</button>`
                        ) : isFree ? (
                          __html`<button class="course-card-btn course-card-btn-free"${__on("click", () => handleAcquireFreeCourse(course))}${__attr("disabled", acquiringCourseId === course.id || !user)}>${acquiringCourseId === course.id ? (
                              __html`<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Adquiriendo...`
                            ) : (
                              __html`<i class="bi-gift"></i>Adquirir gratis!`
                            )}</button>`
                        ) : (
                        __html`<button class="course-card-btn course-card-btn-cart"${__on("click", async () => {
                              const courseImage = course.image || course.imagen || course.course?.imagen || course.course?.image;
                              const imageUrl = courseImage ? resolveImageUrl(courseImage) : null;
                              
                              const success = await addToCart(
                                {
                                  id: course.referenceId || course.id,
                                  name: courseName,
                                  price: finalPrice,
                                  image: imageUrl || '',
                                  productType: 'course',
                                  quantity: 1,
                                },
                                token,
                                (errorMessage) => {
                                  notify({
                                    message: errorMessage,
                                    type: 'warning',
                                  });
                                }
                              );
                              
                              if (success) {
                                notify({
                                  message: 'El curso se agregó al carrito exitosamente.',
                                  type: 'success',
                                });
                              }
                            })}><i class="bi-cart-plus" aria-hidden="true"></i>Al carrito</button>`
                        )}</div></div></div>`
                );
              })}</div>`
          )}</div></section>${bundles.length > 0 && (
        __html`<section class="courses-bundles-section"><div class="courses-bundles-container"><h2 class="courses-section-title">Paquetes Especiales</h2><div class="courses-bundles-grid">${bundles.map((bundle) => {
                const displayProducts = bundle.products || [];
                // Calcular precio final con descuento
                const bundlePrice = parseFloat(bundle.price || 0);
                const discountPercent = parseFloat(bundle.discountPercent || 0);
                const finalPrice = calculateFinalPrice(bundlePrice, discountPercent);
                
                return (
                  __html`<div${__attr("data-key", bundle.id)} class="bundle-card"><div class="bundle-card-image">${displayProducts.slice(0, 2).map((product, index) => {
                        // Obtener la imagen del producto (ya procesada en fetchBundles)
                        let imageUrl = null;
                        if (product.imageUrl) {
                          imageUrl = resolveImageUrl(product.imageUrl);
                        } else if (product.image) {
                          imageUrl = resolveImageUrl(product.image);
                        } else if (product.imagen) {
                          imageUrl = resolveImageUrl(product.imagen);
                        } else if (product.imagenevento) {
                          imageUrl = resolveImageUrl(product.imagenevento);
                        }
                        
                        const isPlaceholder = product.isPlaceholder || !imageUrl;
                        
                        return (
                          __html`<div${__attr("data-key", product.id || `placeholder-${bundle.id}-${index}`)}${__attr("class", `bundle-card-image-part bundle-card-image-part-${index + 1}`)}${__attr("style", {
                              backgroundImage: imageUrl ? `url(${imageUrl})` : 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%)',
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#94a3b8',
                              fontSize: '2rem'
                            })}>${!imageUrl && __html`<i class="bi-journal-text"></i>`}</div>`
                        );
                      })}${discountPercent > 0 && (
                        __html`<div class="bundle-card-badge">-${discountPercent}% OFF</div>`
                      )}</div><div class="bundle-card-content"><h3 class="bundle-card-title">${bundle.nombre}</h3><p class="bundle-card-description">${bundle.descripcion || ''}</p><div class="bundle-card-price">${discountPercent > 0 ? (
                          __html`<span class="bundle-card-price-original">${formatARS(bundlePrice)}</span><span class="bundle-card-price-final">${formatARS(finalPrice)}</span>`
                        ) : (
                          __html`<span class="bundle-card-price-final">${formatARS(bundlePrice)}</span>`
                        )}</div><button class="bundle-card-btn"${__on("click", () => {
                          // TODO: Implementar agregar bundle al carrito
                          log('Agregar bundle al carrito:', bundle.id);
                        })}><i class="bi-cart-plus"></i>Agregar al carrito</button></div></div>`
                );
              })}</div></div></section>`
      )}</div>`
  );
};

export default CoursesPage;

