import { html as __html, attr as __attr } from '../../../lib/runtime.js';
const LoadingSkeleton = ({ count }) => (
  __html`<div class="cards-grid" aria-hidden="true">${Array.from({ length: count }).map((_, index) => (
      __html`<div class="card"${__attr("data-key", `skeleton-${index}`)}><div class="loading-skeleton loading-skeleton--image"></div><div class="card__content"><div class="loading-skeleton loading-skeleton--text"></div><div class="loading-skeleton loading-skeleton--text"></div><div class="loading-skeleton loading-skeleton--text"></div></div></div>`
    ))}</div>`
);

LoadingSkeleton.defaultProps = {
  count: 3,
};

export default LoadingSkeleton;





