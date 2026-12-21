import { html as __html, on as __on } from '../../../lib/runtime.js';


const TestSection = ({ onStartTest }) => (
  __html`<section class="test-section"><div class="test-section__container"><div class="test-section__content"><h2 class="test-section__title">¿Cuál es tu nivel?</h2><h3 class="test-section__subtitle">Test de Evaluación</h3><p class="test-section__description">En menos de 1 minuto descubrí qué tan bueno/a sos en tu área con este test. ¡Es fácil y súper rápido hacerlo!</p><button type="button" class="btn btn--primary btn--lg test-section__button"${__on("click", onStartTest)}><i class="fas fa-play-circle" aria-hidden="true"></i><span>Empezar el Test</span></button></div><div class="test-section__visual"><div class="test-section__icon-wrapper"><i class="fas fa-clipboard-check" aria-hidden="true"></i></div></div></div></section>`
);

TestSection.defaultProps = {
  onStartTest: () => {},
};

export default TestSection;

