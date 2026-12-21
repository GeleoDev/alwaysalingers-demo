import { html as __html, h as __h, on as __on } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';
import { useState, useEffect, useCallback } from '../../../lib/runtime.js';
import { buildApiUrl, buildAssetUrl } from '../../../config/apiConfig.js';
import ProductCard from './ProductCard.js';

import { log, logError } from '../../../utils/logger.js';

const ShopItemsSection = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const response = await fetch(buildApiUrl('/api/products/public/items'));
        if (!response.ok) throw new Error('Error al cargar productos');
        const data = await response.json();
        
        const normalizedItems = (data.products || [])
          .filter(p => p.status === 'active')
          .map(item => {
            let imageUrl = '';
            if (item.image) {
              imageUrl = buildAssetUrl(item.image);
            } else if (item.rutaImagen || item.urlImagen) {
              imageUrl = buildAssetUrl(item.rutaImagen || item.urlImagen);
            } else if (item.item?.imagenes) {
              const images = typeof item.item.imagenes === 'string' 
                ? (item.item.imagenes.includes('[') ? JSON.parse(item.item.imagenes) : item.item.imagenes.split(','))
                : item.item.imagenes;
              if (Array.isArray(images) && images.length > 0) {
                imageUrl = buildAssetUrl(images[0]);
              }
            }

            return {
              id: item.id || item.productId || item.referenceId,
              type: 'product',
              name: item.name || item.NombreItem || 'Producto',
              description: item.description || item.descripcionBreve || item.item?.descripcionBreve || 'Descripción no disponible',
              originalPrice: parseFloat(item.price || item.precio || item.item?.precioVenta || 0),
              finalPrice: parseFloat(item.price || item.precio || item.item?.precioVenta || 0) * (1 - (parseFloat(item.discount || item.discountPercent || item.item?.oferta || 0) / 100)),
              discountPercent: parseFloat(item.discount || item.discountPercent || item.item?.oferta || 0),
              imageUrl,
              placeholderIcon: 'fas fa-box-open',
              detailUrl: item.id ? `/shop/${item.id}` : null,
            };
          })
          .filter(Boolean);

        setItems(normalizedItems);
      } catch (err) {
        logError('[ShopItemsSection] Error cargando productos:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, []);

  const handlePrev = useCallback(() => {
    setCurrentIndex(prev => Math.max(0, prev - 1));
  }, []);

  const handleNext = useCallback(() => {
    const maxIndex = Math.max(0, items.length - 3);
    setCurrentIndex(prev => Math.min(maxIndex, prev + 1));
  }, [items.length]);

  const handleCardClick = useCallback((item) => {
    if (item.detailUrl) {
      hardNavigate(item.detailUrl);
    }
  }, []);

  const handleAddToCart = useCallback((item) => {
    // Esta función será manejada por el componente padre si es necesario
    log('Agregar al carrito:', item);
  }, []);

  if (loading) {
    return (
      __html`<section class="shop-items-section section"><div class="shop-items-section__container"><div class="shop-items-section__loading">Cargando productos...</div></div></section>`
    );
  }

  if (items.length === 0) {
    return null;
  }

  const visibleItems = items.slice(currentIndex, currentIndex + 3);
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < items.length - 3;

  return (
    __html`<section class="shop-items-section section"><div class="shop-items-section__container"><div class="shop-items-section__header"><h2 class="shop-items-section__title"><span class="title-accent">Tienda</span></h2><p class="shop-items-section__subtitle">Herramientas y recursos profesionales para tu práctica</p></div><div class="shop-items-section__carousel">${canGoPrev && (
            __html`<button type="button" class="shop-items-section__arrow shop-items-section__arrow--prev"${__on("click", handlePrev)} aria-label="Anterior"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>`
          )}<div class="shop-items-section__cards">${visibleItems.map((item) => (
              __h(ProductCard, {item: item, onCardClick: handleCardClick, onPrimaryAction: handleAddToCart, primaryActionLabel: "Agregar al Carrito", primaryActionIcon: "fas fa-shopping-cart", isCardClickable: true}, item.id)
            ))}</div>${canGoNext && (
            __html`<button type="button" class="shop-items-section__arrow shop-items-section__arrow--next"${__on("click", handleNext)} aria-label="Siguiente"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>`
          )}</div></div></section>`
  );
};

export default ShopItemsSection;

