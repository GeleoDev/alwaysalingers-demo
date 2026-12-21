import { html as __html, on as __on } from '../../../lib/runtime.js';


const ComboSection = ({ onPrimaryAction }) => (
  __html`<section class="combo-section"><div class="combo-section__container"><div class="combo-section__content"><div class="combo-section__badge">Promo Especial</div><h2 class="combo-section__title">¿Necesitas mejorar todas tus habilidades?</h2><h3 class="combo-section__subtitle">Combo Completo</h3><p class="combo-section__promo-text">Hasta agotar, todos los cursos con</p><div class="combo-section__discount"><span class="combo-section__discount-number">75%</span><span class="combo-section__discount-text">de descuento</span></div><p class="combo-section__details">24 meses de acceso y 3 cuotas sin interés</p><div class="combo-section__price"><span class="combo-section__price-old">Precio normal: $625.000</span><span class="combo-section__price-new">Solo 3 cuotas de $52.083</span></div><button type="button" class="btn btn--primary btn--xl combo-section__cta"${__on("click", onPrimaryAction)}><i class="fas fa-shopping-cart" aria-hidden="true"></i><span>¡Quiero todos los cursos!</span></button><div class="combo-section__features"><h4 class="combo-section__features-title">Incluye:</h4><ul class="combo-section__features-list"><li>Cursos Online</li><li>Eventos Exclusivos</li><li>Productos Profesionales</li><li>Asesorías Personalizadas</li><li>Acceso Ilimitado</li></ul></div><p class="combo-section__payment-info"><i class="fas fa-credit-card" aria-hidden="true"></i>Tarjeta Débito o crédito, Mercado Pago, Rapipago, Pagofácil, Transferencias</p></div><div class="combo-section__visual"><div class="combo-section__image-placeholder"><i class="fas fa-gift" aria-hidden="true"></i></div></div></div></section>`
);

ComboSection.defaultProps = {
  onPrimaryAction: () => {},
};

export default ComboSection;

