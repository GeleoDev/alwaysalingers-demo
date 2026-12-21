import { html as __html, h as __h, attr as __attr, on as __on } from '../../lib/runtime.js';
import { ENV } from '../../lib/env.js';
import { useEffect, useState, useMemo } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useCart } from '../../context/CartContext.js';
import { useNotifications } from '../../context/NotificationContext.js';

import { log, logError } from '../../utils/logger.js';
import { formatARS } from '../../utils/currency.js';
import { computeItemUnitPrice } from '../../utils/itemPricing.js';
import { useStoreSettings } from '../../hooks/useStoreSettings.js';
import ShippingNotice from '../../components/ShippingNotice/ShippingNotice.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/${sanitized}`;
};

const ShopPage = () => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { notify } = useNotifications();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [addingToCart, setAddingToCart] = useState(null);
  const { settings } = useStoreSettings();

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl('/api/products/public/items'));
      if (!response.ok) throw new Error('Error al cargar productos');
      const data = await response.json();
      setProducts(data.products || []);
      
      // Extraer categorías únicas
      const uniqueCategories = [...new Set(
        (data.products || [])
          .map(p => p.item?.categoria)
          .filter(Boolean)
      )];
      setCategories(uniqueCategories);
    } catch (err) {
      logError('[ShopPage] Error fetching products:', err);
      notify({ message: 'Error al cargar productos', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = !search || 
        product.name?.toLowerCase().includes(search.toLowerCase()) ||
        product.description?.toLowerCase().includes(search.toLowerCase()) ||
        product.item?.nombre?.toLowerCase().includes(search.toLowerCase());
      
      const matchesCategory = !selectedCategory || product.item?.categoria === selectedCategory;
      
      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  const handleAddToCart = async (product) => {
    const vars = product.item?.variantes || [];
    const hasVariants = Array.isArray(vars) && vars.length > 0;
    const stockMadre = product.item?.stockMadre ?? product.item?.stock ?? 0;
    const stockVariantes =
      product.item?.stockVariantes ??
      vars.reduce((s, v) => s + (v.stock_variante ?? 0), 0);

    if (hasVariants && stockMadre <= 0) {
      if (stockVariantes > 0) {
        navigate(`/shop/${product.referenceId}`);
        return;
      }
      notify({ message: 'Este producto no tiene stock disponible', type: 'warning' });
      return;
    }

    if (!hasVariants && stockMadre <= 0) {
      notify({ message: 'Este producto no tiene stock disponible', type: 'warning' });
      return;
    }

    const priced = computeItemUnitPrice({
      listPrice: product.price,
      itemOferta: product.item?.oferta,
      productDiscountPercent: product.discountPercent,
    });

    setAddingToCart(product.productId);
    try {
      const cartItem = {
        id: product.productId,
        productId: product.productId,
        name: product.name || product.item?.nombre,
        price: priced.finalPrice,
        image: product.item?.imagenes?.[0] || null,
        productType: 'item',
        type: 'item',
        referenceId: product.referenceId,
        quantity: 1,
      };

      const success = await addToCart(cartItem);
      if (success) {
        notify({ message: 'Producto agregado al carrito', type: 'success' });
      }
    } catch (err) {
      logError('[ShopPage] Error adding to cart:', err);
      notify({ message: 'Error al agregar al carrito', type: 'error' });
    } finally {
      setAddingToCart(null);
    }
  };

  if (loading) {
    return (
      __html`<div class="shop-page"><div class="loading-container"><i class="fas fa-spinner fa-spin"></i><p>Cargando productos...</p></div></div>`
    );
  }

  return (
    __html`<div class="shop-page"><div class="shop-hero"><div class="shop-hero-content"><div class="shop-hero-text"><span class="shop-hero-badge"><i class="fas fa-shopping-bag"></i>Tienda Odontológica</span><h1 class="shop-hero-title">Equipamiento y Materiales <span class="shop-hero-title-accent">Profesionales</span></h1><p class="shop-hero-description">Todo lo que necesitás para tu consultorio dental. <strong>Instrumental de precisión</strong>, materiales de última generación y equipamiento profesional para brindar la mejor atención a tus pacientes.</p><div class="shop-hero-features"><div class="shop-hero-feature"><i class="fas fa-check-circle"></i><span>Calidad Certificada</span></div><div class="shop-hero-feature"><i class="fas fa-check-circle"></i><span>Coordinación por WhatsApp</span></div><div class="shop-hero-feature"><i class="fas fa-check-circle"></i><span>Garantía Oficial</span></div></div></div></div></div><div class="shop-filters-section"><div class="shop-filters-container">${__h(ShippingNotice, {variant: "shop", freeShippingThreshold: settings.freeShippingThreshold})}<div class="shop-search-box"><i class="fas fa-search"></i><input type="text" placeholder="Buscar productos..."${__attr("value", search)}${__on("change", (e) => setSearch(e.target.value))} class="shop-search-input"></div>${categories.length > 0 && (
            __html`<div class="shop-category-filter"><select${__attr("value", selectedCategory)}${__on("change", (e) => setSelectedCategory(e.target.value))} class="shop-category-select"><option value="">Todas las categorías</option>${categories.map(cat => (
                  __html`<option${__attr("data-key", cat)}${__attr("value", cat)}>${cat}</option>`
                ))}</select></div>`
          )}</div></div><div class="shop-products-section"><div class="shop-products-container">${filteredProducts.length > 0 && (
            __html`<div class="shop-products-header"><h2 class="shop-products-title"><i class="fas fa-box"></i>Productos Disponibles</h2><p class="shop-products-count">${filteredProducts.length} ${filteredProducts.length === 1 ? 'producto encontrado' : 'productos encontrados'}</p></div>`
          )}${filteredProducts.length === 0 ? (
            __html`<div class="shop-empty-state"><i class="fas fa-box-open"></i><h2>No se encontraron productos</h2><p>Intenta ajustar tus filtros de búsqueda</p></div>`
          ) : (
            __html`<div class="shop-products-grid">${filteredProducts.map((product) => {
                // Obtener la primera imagen disponible
                let imageUrl = null;
                if (product.item?.imagenes && Array.isArray(product.item.imagenes) && product.item.imagenes.length > 0) {
                  const firstImage = product.item.imagenes[0];
                  // Si es un string, usarlo directamente; si es un objeto, usar image_url
                  if (typeof firstImage === 'string') {
                    imageUrl = resolveImageUrl(firstImage);
                  } else if (firstImage && typeof firstImage === 'object') {
                    imageUrl = resolveImageUrl(firstImage.image_url || firstImage.url || firstImage);
                  }
                }
                
                // Debug: Log para ver qué imágenes tenemos
                if ('production' === 'development' && product.item?.imagenes) {
                  log(`[ShopPage] Product ${product.productId} - Imágenes:`, product.item.imagenes, 'URL resuelta:', imageUrl);
                }
                
                const hasVariants = Array.isArray(product.item?.variantes) && product.item.variantes.length > 0;
                const stockMadre = product.item?.stockMadre ?? product.item?.stock ?? 0;
                const stockVariantes =
                  product.item?.stockVariantes ??
                  (hasVariants
                    ? product.item.variantes.reduce((s, v) => s + (v.stock_variante ?? 0), 0)
                    : 0);
                const hasStock = stockMadre > 0 || stockVariantes > 0;
                const canAddMother = stockMadre > 0;
                const isAdding = addingToCart === product.productId;

                const priced = computeItemUnitPrice({
                  listPrice: product.price,
                  itemOferta: product.item?.oferta,
                  productDiscountPercent: product.discountPercent,
                });
                const displayListPrice = priced.listPrice;
                const finalPrice = priced.finalPrice;
                const displayOfferPct = priced.offerPercent;
                const showOffer = priced.hasOffer;
                const displayStock = stockMadre > 0 ? stockMadre : stockVariantes;

                return (
                  __html`<div${__attr("data-key", product.productId)} class="shop-product-card"${__on("click", () => navigate(`/shop/${product.referenceId}`))}><div class="shop-product-image"><div class="shop-product-image-frame">${imageUrl ? (
                          __html`<img${__attr("src", imageUrl)}${__attr("alt", product.name || product.item?.nombre)}>`
                        ) : (
                          __html`<div class="shop-product-placeholder"><i class="fas fa-box"></i></div>`
                        )}</div>${!hasStock && (
                        __html`<div class="shop-product-out-of-stock"><span>Sin Stock</span></div>`
                      )}${showOffer && (
                        __html`<div class="shop-product-offer-badge"><span>${displayOfferPct}% OFF</span></div>`
                      )}</div><div class="shop-product-content"><h3 class="shop-product-title">${product.name || product.item?.nombre}</h3><p class="shop-product-description">${product.description || product.item?.descripcionBreve || 'Sin descripción'}</p><div class="shop-product-content-actions"><div class="shop-product-footer"><div class="shop-product-price">${showOffer ? (
                              __html`<span class="shop-product-price-old">${formatARS(displayListPrice)}</span><span class="shop-product-price-new">${formatARS(finalPrice)}</span>`
                            ) : (
                              __html`<span class="shop-product-price-current">${formatARS(finalPrice)}</span>`
                            )}</div><div class="shop-product-stock"><i class="fas fa-warehouse"></i><span>${displayStock} disponibles</span></div></div><button type="button"${__attr("class", `shop-product-add-btn ${!hasStock ? 'disabled' : ''}`)}${__on("click", (e) => {
                            e.stopPropagation();
                            if (hasStock) handleAddToCart(product);
                          })}${__attr("disabled", !hasStock || isAdding)}>${isAdding ? (
                            __html`<i class="fas fa-spinner fa-spin"></i>${hasVariants && !canAddMother ? 'Abriendo…' : 'Agregando...'}`
                          ) : (
                            __html`<i${__attr("class", `fas ${
                                  hasVariants && !canAddMother ? 'fa-sliders-h' : 'fa-cart-plus'
                                }`)}></i>${hasVariants && !canAddMother && hasStock
                                ? 'Ver opciones'
                                : 'Agregar al Carrito'}`
                          )}</button></div></div></div>`
                );
              })}</div>`
          )}</div></div></div>`
  );
};

export default ShopPage;

