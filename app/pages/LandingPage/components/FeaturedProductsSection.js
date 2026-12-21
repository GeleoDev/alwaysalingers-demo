import { html as __html, h as __h } from '../../../lib/runtime.js';
import SectionHeader from './SectionHeader.js';
import LoadingSkeleton from './LoadingSkeleton.js';
import EmptyState from './EmptyState.js';
import ErrorState from './ErrorState.js';
import ProductCard from './ProductCard.js';

const FeaturedProductsSection = ({ status, products, onAddToCart }) => (
  __html`<section class="content-section" id="tienda"><div class="container">${__h(SectionHeader, {title: "Productos Destacados", subtitle: "Herramientas y recursos seleccionados para potenciar tu desarrollo profesional"})}${status === 'loading' ? __h(LoadingSkeleton, {count: 3}) : null}${status === 'error' ? __h(ErrorState, {message: "Error cargando productos"}) : null}${status === 'empty' ? (
        __h(EmptyState, {icon: "fas fa-box-open", message: "No hay productos disponibles"})
      ) : null}${status === 'success' ? (
        __html`<div class="cards-grid">${products.map((product) => (
            __h(ProductCard, {item: product, primaryActionLabel: "Agregar al Carrito", primaryActionIcon: "fas fa-shopping-cart", onPrimaryAction: onAddToCart, isCardClickable: false}, product.id)
          ))}</div>`
      ) : null}</div></section>`
);

FeaturedProductsSection.defaultProps = {
  products: [],
  onAddToCart: () => {},
};

export default FeaturedProductsSection;





