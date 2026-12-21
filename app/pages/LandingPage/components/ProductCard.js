import { html as __html, spread as __spread, attr as __attr, on as __on } from '../../../lib/runtime.js';
import { formatARS } from '../../../utils/currency.js';

const ProductCard = ({
  item,
  onPrimaryAction,
  onCardClick,
  primaryActionLabel,
  primaryActionIcon,
  isCardClickable,
}) => {
  const {
    name,
    description,
    imageUrl,
    placeholderIcon,
    meta,
    finalPrice,
    originalPrice,
    discountPercent,
  } = item;

  const cardProps = { className: 'card' };
  if (isCardClickable) {
    cardProps.className = 'card card--clickable';
    cardProps.onClick = () => onCardClick?.(item);
    cardProps.onKeyUp = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onCardClick?.(item);
      }
    };
    cardProps.role = 'button';
    cardProps.tabIndex = 0;
  }

  return (
    __html`<div${__spread(cardProps)}>${discountPercent > 0 && __html`<div class="card__badge">¡OFERTA!</div>`}<div class="card__image-container">${imageUrl ? (
          __html`<img${__attr("src", imageUrl)}${__attr("alt", name)} class="card__image" loading="lazy"${__on("error", (event) => {
              event.currentTarget.style.display = 'none';
              if (event.currentTarget.nextElementSibling) {
                event.currentTarget.nextElementSibling.style.display = 'flex';
              }
            })}>`
        ) : null}<div${__attr("class", `card__placeholder ${placeholderIcon ? `card__placeholder--${item.type}` : ''}`)}${__attr("style", { display: imageUrl ? 'none' : 'flex' })}><i${__attr("class", placeholderIcon)} aria-hidden="true"></i></div></div><div class="card__content"><div class="card__header"><h3 class="card__title">${name}</h3><p class="card__description">${description}</p></div><div class="card__footer">${meta ? (
            __html`<div class="card__meta"><i${__attr("class", `${meta.icon} card__meta-icon`)} aria-hidden="true"></i><span>${meta.text}</span></div>`
          ) : null}<div class="card__price-section"><div class="card__price-container">${discountPercent > 0 && originalPrice > finalPrice ? (
                __html`<span class="card__price-old">${formatARS(originalPrice)}</span>`
              ) : null}<span class="card__price">${formatARS(finalPrice)}</span>${discountPercent > 0 ? __html`<span class="card__discount">-${discountPercent}%</span>` : null}</div></div><div class="card__action"><button type="button" class="btn btn--primary btn--sm card__action-btn"${__on("click", (event) => {
                event.stopPropagation();
                onPrimaryAction?.(item);
              })}><i${__attr("class", primaryActionIcon)} aria-hidden="true"></i><span>${primaryActionLabel}</span></button></div></div></div></div>`
  );
};

ProductCard.defaultProps = {
  onPrimaryAction: undefined,
  onCardClick: undefined,
  primaryActionLabel: 'Ver Detalles',
  primaryActionIcon: 'fas fa-arrow-right',
  isCardClickable: false,
};

export default ProductCard;

