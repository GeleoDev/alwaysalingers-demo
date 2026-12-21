import { html as __html, on as __on } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';



export const CURSO_FUNDAMENTOS_SLUG = 'fundamentos-ortodoncia-hibrida-alineadores';

const CursosBouticPage = () => {
  const navigate = useNavigate();

  const scrollToCatalog = () => {
    const el = document.getElementById('boutic-catalog');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    __html`<div class="courses-page"><section class="courses-hero"><div class="courses-hero-content"><div class="courses-hero-text"><div class="courses-hero-badges"><span class="courses-hero-badge courses-hero-badge-primary"><i class="fas fa-building" aria-hidden="true"></i>Formación IN-OFFICE</span><span class="courses-hero-badge courses-hero-badge-primary"><i class="fas fa-user-md" aria-hidden="true"></i>Always Aligners</span></div><h1 class="courses-hero-title">Cursos <span class="courses-hero-title-accent">Boutic</span></h1><p class="courses-hero-description">Programas presenciales intensivos donde combinamos${' '}<strong>diagnóstico digital</strong>, planificación con software Nemotec y práctica clínica guiada por especialistas, con criterios biomecánicos y neuromusculares propios de la ortodoncia híbrida.</p><div class="courses-hero-features"><div class="courses-hero-feature"><i class="fas fa-check-circle" aria-hidden="true"></i><span>Aula y clínica enfoque híbrido</span></div><div class="courses-hero-feature"><i class="fas fa-check-circle" aria-hidden="true"></i><span>Nemoceph · Nemocast · Nemofab</span></div><div class="courses-hero-feature"><i class="fas fa-check-circle" aria-hidden="true"></i><span>Jornadas con pacientes</span></div></div><button type="button" class="courses-hero-button"${__on("click", scrollToCatalog)}><i class="fas fa-layer-group" aria-hidden="true"></i>Ver programas</button></div></div></section><section class="courses-grid-section" id="boutic-catalog"><div class="courses-grid-container"><h2 class="courses-section-title">Programas disponibles</h2><div class="courses-grid"><article class="course-card"><div class="course-card-image"><div class="course-card-image-placeholder"><i class="fas fa-chalkboard-teacher" aria-hidden="true"></i></div></div><div class="course-card-content"><div class="boutic-card-tags"><span class="boutic-tag">Posgrado</span><span class="boutic-tag">16 h</span><span class="boutic-tag">2 días</span></div><h3 class="course-card-title">FUNDAMENTOS DE ORTODONCIA HÍBRIDA CON ALINEADORES</h3><p class="course-card-description">Diagnóstico digital, planificación y clínica: integración de alineadores, aparatología fija y anclaje esqueletal con flujo Nemotec y estrategias de staging.</p><ul class="boutic-card-highlights"><li>Día 1: teórico–práctico con software</li><li>Día 2: clínica con pacientes</li><li>Staging lineal, secuencial, diferencial, biomecánico y acelerado</li></ul><div class="course-card-actions"><button type="button" class="course-card-btn course-card-btn-cart"${__on("click", () => navigate(`/cursos-boutic/${CURSO_FUNDAMENTOS_SLUG}`))}>Ver programa completo<i class="fas fa-arrow-right" aria-hidden="true"></i></button></div></div></article></div></div></section></div>`
  );
};

export default CursosBouticPage;
