import { html as __html, h as __h, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState, useCallback } from '../../lib/runtime.js';
import { useParams, useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';
import { useCart } from '../../context/CartContext.js';
import { useNotifications } from '../../context/NotificationContext.js';

import { logError } from '../../utils/logger.js';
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

const ItemsDetallePage = () => {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { notify } = useNotifications();
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const { settings } = useStoreSettings();

  useEffect(() => {
    if (itemId) {
      fetchProduct();
      fetchRelatedProducts();
    }
  }, [itemId]);

  useEffect(() => {
    if (!product?.item) return;
    const v = product.item.variantes || [];
    if (!Array.isArray(v) || v.length === 0) {
      setSelectedVariantId(null);
      return;
    }
    setSelectedVariantId((prev) => {
      if (prev != null && v.some((x) => x.id === prev)) return prev;
      return null;
    });
  }, [product?.id]);

  const fetchProduct = async () => {
    setLoading(true);
    try {
      const response = await fetch(buildApiUrl(`/api/products/public/item/${itemId}`));
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Producto no encontrado');
        }
        throw new Error('Error al cargar producto');
      }
      const data = await response.json();
      setProduct(data.product);
    } catch (error) {
      logError('[ItemsDetallePage] Error fetching product:', error);
      notify({ message: error.message || 'Error al cargar producto', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchRelatedProducts = async () => {
    try {
      const response = await fetch(buildApiUrl('/api/products/public/items'));
      if (!response.ok) throw new Error('Error al cargar productos relacionados');
      const data = await response.json();
      const filtered = (data.products || [])
        .filter(p => p.referenceId !== parseInt(itemId))
        .slice(0, 8);
      setRelatedProducts(filtered);
    } catch (error) {
      logError('[ItemsDetallePage] Error fetching related products:', error);
    }
  };

  const handleAddToCart = useCallback(async () => {
    if (!product) return;

    const it = product.item || {};
    const vars = Array.isArray(it.variantes) ? it.variantes : [];
    const sel = vars.find((v) => v.id === selectedVariantId) || null;
    const hasVariants = vars.length > 0;

    const stk = sel
      ? (sel.stock_variante ?? 0)
      : (it.stockMadre ?? it.stockdisponible ?? it.stock ?? 0);
    if (stk <= 0) {
      notify({ message: 'Este producto no tiene stock disponible', type: 'warning' });
      return;
    }

    if (quantity > stk) {
      notify({ message: `Solo hay ${stk} unidades disponibles`, type: 'warning' });
      return;
    }

    const listBase = sel
      ? parseFloat(sel.precio_variante) || 0
      : parseFloat(product.price) || 0;
    const priced = computeItemUnitPrice({
      listPrice: listBase,
      itemOferta: it.oferta,
      variantOferta: sel?.oferta_variante ?? sel?.OfertaDeVariable,
      productDiscountPercent: product.discountPercent,
    });
    const linePrice = priced.finalPrice;

    const imgs = it.images || it.imagenes || [];
    const fallbackImg =
      imgs[0]?.image_url || imgs[0] || null;
    const imgForCart = sel?.imagen_variante || fallbackImg;

    setAddingToCart(true);
    try {
      const cartItem = {
        id: product.id,
        productId: product.id,
        name: product.name || it.nombre,
        price: linePrice,
        image: imgForCart,
        productType: 'item',
        type: 'item',
        referenceId: product.referenceId,
        quantity,
        itemVariantId: sel?.id,
        variantName: sel?.nombre_variante || '',
      };

      const success = await addToCart(cartItem);
      if (success) {
        notify({ message: `${quantity} producto(s) agregado(s) al carrito`, type: 'success' });
      }
    } catch (error) {
      logError('[ItemsDetallePage] Error adding to cart:', error);
      notify({ message: 'Error al agregar al carrito', type: 'error' });
    } finally {
      setAddingToCart(false);
    }
  }, [product, selectedVariantId, quantity, addToCart, notify]);

  const handleQuantityChange = useCallback(
    (delta) => {
      if (!product) return;
      const it = product.item || {};
      const vars = Array.isArray(it.variantes) ? it.variantes : [];
      const sel = vars.find((v) => v.id === selectedVariantId) || null;
      const stk = sel
        ? (sel.stock_variante ?? 0)
        : (it.stockMadre ?? it.stockdisponible ?? it.stock ?? 0);
      const newQuantity = Math.max(1, Math.min(stk, quantity + delta));
      setQuantity(newQuantity);
    },
    [product, selectedVariantId, quantity],
  );

  if (loading) {
    return (
      __html`<div class="product-detail-page"><div class="product-loading"><i class="fas fa-spinner fa-spin"></i><p>Cargando producto...</p></div></div>`
    );
  }

  if (!product) {
    return (
      __html`<div class="product-detail-page"><div class="product-error"><i class="fas fa-exclamation-triangle"></i><h2>Producto no encontrado</h2><p>El producto que buscas no existe o no está disponible.</p><button${__on("click", () => navigate('/shop'))} class="btn-back">Volver a la Tienda</button></div></div>`
    );
  }

  const item = product.item || {};
  const variantes = Array.isArray(item.variantes) ? item.variantes : [];
  const selectedVariant = variantes.find((v) => v.id === selectedVariantId) || null;
  const images = item.images || item.imagenes || [];
  const attributes = item.attributes || [];
  const stock = selectedVariant
    ? (selectedVariant.stock_variante ?? 0)
    : (item.stockMadre ?? item.stockdisponible ?? item.stock ?? 0);
  const hasStock = stock > 0;
  const listPrice = selectedVariant
    ? parseFloat(selectedVariant.precio_variante) || 0
    : parseFloat(product.price) || 0;
  const priced = computeItemUnitPrice({
    listPrice,
    itemOferta: item.oferta,
    variantOferta: selectedVariant?.oferta_variante ?? selectedVariant?.OfertaDeVariable,
    productDiscountPercent: product.discountPercent,
  });
  const finalPrice = priced.finalPrice;
  const discountPercent = priced.offerPercent;
  const hasOffer = priced.hasOffer;

  const mainImageSrc = selectedVariant?.imagen_variante
    ? resolveImageUrl(selectedVariant.imagen_variante)
    : images.length > 0
      ? resolveImageUrl(images[selectedImageIndex]?.image_url || images[selectedImageIndex])
      : null;

  return (
    __html`<div class="product-detail-page"><div class="product-detail-container"><nav class="product-breadcrumb"><button${__on("click", () => navigate('/shop'))} class="breadcrumb-link">Tienda</button><span class="breadcrumb-separator">/</span><span class="breadcrumb-current">${product.name || item.nombre}</span></nav><div class="product-main-section"><div class="product-images-section">${images.length > 1 && !selectedVariant?.imagen_variante && (
              __html`<div class="product-thumbnails">${images.map((img, index) => (
                  __html`<div${__attr("data-key", index)}${__attr("class", `product-thumbnail ${selectedImageIndex === index ? 'active' : ''}`)}${__on("click", () => setSelectedImageIndex(index))}><img${__attr("src", resolveImageUrl(img.image_url || img))}${__attr("alt", `${product.name || item.nombre} - Imagen ${index + 1}`)}></div>`
                ))}</div>`
            )}<div class="product-main-image">${mainImageSrc ? (
                __html`<img${__attr("src", mainImageSrc)}${__attr("alt", product.name || item.nombre)}>`
              ) : (
                __html`<div class="product-image-placeholder"><i class="fas fa-image"></i><p>Sin imagen</p></div>`
              )}</div></div><div class="product-info-section"><div class="product-header"><h1 class="product-title">${product.name || item.nombre}</h1>${item.sku && (
                __html`<p class="product-sku">SKU: ${item.sku}</p>`
              )}</div>${variantes.length > 0 && (
              __html`<div class="product-variant-picker"><p class="product-variant-label">Opcional: elegí una variante (si no elegís, se usa el producto base)</p><div class="product-variant-options" role="list"><button type="button" role="listitem"${__attr("class", `product-variant-chip ${selectedVariantId == null ? 'active' : ''}`)}${__attr("disabled", (item.stockMadre ?? item.stock ?? 0) <= 0)}${__on("click", () => {
                      setSelectedVariantId(null);
                      setQuantity(1);
                      setSelectedImageIndex(0);
                    })}>Producto base${(item.stockMadre ?? item.stock ?? 0) <= 0 ? ' — Sin stock' : ''}</button>${variantes.map((v) => {
                    const vStock = v.stock_variante ?? 0;
                    const disabled = vStock <= 0;
                    return (
                      __html`<button${__attr("data-key", v.id)} type="button" role="listitem"${__attr("class", `product-variant-chip ${selectedVariantId === v.id ? 'active' : ''}`)}${__attr("disabled", disabled)}${__on("click", () => {
                          setSelectedVariantId(v.id);
                          setQuantity(1);
                          setSelectedImageIndex(0);
                        })}>${v.nombre_variante}${(v.oferta_variante > 0 || v.OfertaDeVariable > 0) &&
                          ` (−${v.oferta_variante ?? v.OfertaDeVariable}%)`}${disabled ? ' — Sin stock' : ''}</button>`
                    );
                  })}</div></div>`
            )}<div class="product-price-section">${hasOffer ? (
                __html`<div class="price-group"><span class="price-old">${formatARS(listPrice)}</span><span class="price-new">${formatARS(finalPrice)}</span>${discountPercent > 0 && (
                      __html`<span class="discount-badge">${discountPercent}% OFF</span>`
                    )}</div><p class="price-installment">o en 3 cuotas de ${formatARS(finalPrice / 3)}</p>`
              ) : (
                __html`<span class="price-current">${formatARS(listPrice)}</span><p class="price-installment">o en 3 cuotas de ${formatARS(listPrice / 3)}</p>`
              )}</div>${__h(ShippingNotice, {variant: "product", freeShippingThreshold: settings.freeShippingThreshold})}<div class="product-stock-info"><span${__attr("class", `stock-dot ${hasStock ? 'in-stock' : 'out-of-stock'}`)}></span><span class="stock-text">${hasStock ? `${stock} unidades disponibles` : 'Sin stock disponible'}</span></div>${hasStock && (
              __html`<div class="product-purchase-section"><div class="quantity-selector"><label>Cantidad:</label><div class="quantity-controls"><button class="qty-btn"${__on("click", () => handleQuantityChange(-1))}${__attr("disabled", quantity <= 1)}><i class="fas fa-minus"></i></button><input type="number" min="1"${__attr("max", stock)}${__attr("value", quantity)}${__on("change", (e) => {
                        const val = parseInt(e.target.value) || 1;
                        setQuantity(Math.max(1, Math.min(stock, val)));
                      })} class="qty-input"><button class="qty-btn"${__on("click", () => handleQuantityChange(1))}${__attr("disabled", quantity >= stock)}><i class="fas fa-plus"></i></button></div></div><button${__attr("class", `btn-add-cart ${!hasStock ? 'disabled' : ''}`)}${__on("click", handleAddToCart)}${__attr("disabled", !hasStock || addingToCart)}>${addingToCart ? (
                    __html`<i class="fas fa-spinner fa-spin"></i>Agregando...`
                  ) : (
                    __html`<i class="fas fa-shopping-cart"></i>Agregar al Carrito`
                  )}</button></div>`
            )}</div></div>${item.descripcioncompletaitem && (
          __html`<div class="product-description-section"><h2 class="section-title">Descripción</h2><div class="description-content"><p>${item.descripcioncompletaitem}</p></div></div>`
        )}${attributes.length > 0 && (
          __html`<div class="product-characteristics-section"><h2 class="section-title">Características del producto</h2><div class="characteristics-grid">${attributes.map((attr, index) => (
                __html`<div${__attr("data-key", index)} class="characteristic-item"><i class="fas fa-check-circle"></i><span class="characteristic-text"><strong>${attr.attribute_key}:</strong> ${attr.attribute_value}</span></div>`
              ))}</div></div>`
        )}${relatedProducts.length > 0 && (
          __html`<div class="product-recommended-section"><h2 class="recommended-title">Productos recomendados</h2><div class="recommended-carousel">${relatedProducts.map((relatedProduct) => {
                const relatedImage = relatedProduct.item?.imagenes?.[0] || relatedProduct.item?.images?.[0]?.image_url || null;
                const relatedStockMadre = relatedProduct.item?.stockMadre ?? relatedProduct.item?.stock ?? 0;
                const relatedStockVar = relatedProduct.item?.stockVariantes ?? 0;
                const relatedStock = relatedStockMadre > 0 ? relatedStockMadre : relatedStockVar;
                const relatedPriced = computeItemUnitPrice({
                  listPrice: relatedProduct.price,
                  itemOferta: relatedProduct.item?.oferta,
                  productDiscountPercent: relatedProduct.discountPercent,
                });
                const relatedPrice = relatedPriced.finalPrice;

                return (
                  __html`<div${__attr("data-key", relatedProduct.productId)} class="recommended-card"${__on("click", () => navigate(`/shop/${relatedProduct.referenceId}`))}><div class="recommended-image">${relatedImage ? (
                        __html`<img${__attr("src", resolveImageUrl(relatedImage))}${__attr("alt", relatedProduct.name)}>`
                      ) : (
                        __html`<div class="recommended-placeholder"><i class="fas fa-box"></i></div>`
                      )}${relatedStock <= 0 && (
                        __html`<div class="recommended-out-of-stock"><span>Sin Stock</span></div>`
                      )}</div><div class="recommended-info"><h4 class="recommended-name">${relatedProduct.name || relatedProduct.item?.nombre}</h4><div class="recommended-price">${formatARS(relatedPrice)}</div></div></div>`
                );
              })}</div></div>`
        )}</div></div>`
  );
};

export default ItemsDetallePage;
