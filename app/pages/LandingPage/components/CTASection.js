import { html as __html, on as __on } from '../../../lib/runtime.js';


const CTASection = ({ onPrimaryAction, onSecondaryAction }) => (
  __html`<section class="cta-new"><div class="cta-new__background"><div class="cta-new__pattern"></div></div><div class="cta-new__container"><div class="cta-new__content"><div class="cta-new__icon-wrapper"><div class="cta-new__icon-circle"><i class="fas fa-rocket" aria-hidden="true"></i></div></div><h2 class="cta-new__title">¿Listo para <span class="cta-new__highlight">transformar</span> tu carrera?</h2><p class="cta-new__description">Únete a miles de profesionales que ya están revolucionando su práctica odontológica. Accede a formación de calidad, certificaciones reconocidas y una comunidad exclusiva.</p><div class="cta-new__stats"><div class="cta-new__stat"><div class="cta-new__stat-number">120K+</div><div class="cta-new__stat-label">Profesionales</div></div><div class="cta-new__stat-divider"></div><div class="cta-new__stat"><div class="cta-new__stat-number">98%</div><div class="cta-new__stat-label">Satisfacción</div></div><div class="cta-new__stat-divider"></div><div class="cta-new__stat"><div class="cta-new__stat-number">24/7</div><div class="cta-new__stat-label">Disponible</div></div></div><div class="cta-new__actions"><button type="button" class="cta-new__button cta-new__button--primary"${__on("click", onPrimaryAction)}><span class="cta-new__button-text">Crear Cuenta Gratis</span><i class="fas fa-arrow-right" aria-hidden="true"></i></button><button type="button" class="cta-new__button cta-new__button--secondary"${__on("click", onSecondaryAction)}><span class="cta-new__button-text">Iniciar Sesión</span></button></div><div class="cta-new__trust"><div class="cta-new__trust-item"><i class="fas fa-shield-check" aria-hidden="true"></i><span>100% Seguro</span></div><div class="cta-new__trust-item"><i class="fas fa-credit-card" aria-hidden="true"></i><span>Sin tarjeta</span></div><div class="cta-new__trust-item"><i class="fas fa-clock" aria-hidden="true"></i><span>Acceso inmediato</span></div></div></div></div></section>`
);

CTASection.defaultProps = {
  onPrimaryAction: () => {},
  onSecondaryAction: () => {},
};

export default CTASection;

