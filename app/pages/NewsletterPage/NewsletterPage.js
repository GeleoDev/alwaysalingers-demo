import { html as __html, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';

import { logError } from '../../utils/logger.js';

const resolveImageUrl = (source) => {
  if (!source) return null;
  const sanitized = String(source).replace(/\\/g, '/').replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(sanitized)) return sanitized;
  const base = getApiBaseUrl();
  if (sanitized.startsWith('/')) return `${base}${sanitized}`;
  if (sanitized.startsWith('uploads/')) return `${base}/${sanitized}`;
  return `${base}/uploads/newsletters/images/${sanitized}`;
};

const formatDate = (iso) => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
};

const NewsletterPage = () => {
  const navigate = useNavigate();
  const [newsletters, setNewsletters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNewsletters();
  }, []);

  const fetchNewsletters = async () => {
    try {
      const response = await fetch(buildApiUrl('/api/newsletters'));
      if (!response.ok) throw new Error('Error al cargar newsletters');
      const data = await response.json();
      
      // Ordenar de más viejo a más reciente (ASC por publishedAt)
      const sorted = Array.isArray(data) ? data.sort((a, b) => {
        const dateA = new Date(a.publishedAt || a.createdAt || 0);
        const dateB = new Date(b.publishedAt || b.createdAt || 0);
        return dateA - dateB;
      }) : [];
      
      setNewsletters(sorted);
    } catch (error) {
      logError('[NewsletterPage] Error fetching newsletters:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      __html`<div class="newsletter-page"><div class="newsletter-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div></div></div>`
    );
  }

  return (
    __html`<div class="newsletter-page"><section class="newsletter-hero"><div class="newsletter-hero-content"><div class="newsletter-hero-text"><div class="newsletter-hero-badge"><span>ÚLTIMAS NOTICIAS</span></div><h1 class="newsletter-hero-title">Noticias <span class="newsletter-hero-title-accent">y Novedades</span></h1><p class="newsletter-hero-description">Mantente al día con nuestras <strong>últimas noticias y actualizaciones</strong>. Descubre nuevos cursos, eventos especiales y contenido exclusivo para profesionales de la salud dental.</p><button class="newsletter-hero-button"${__on("click", () => {
                const listSection = document.querySelector('.newsletter-list-section');
                if (listSection) {
                  listSection.scrollIntoView({ behavior: 'smooth' });
                }
              })}>VER NOTICIAS</button></div><div class="newsletter-hero-illustration"><div class="newsletter-hero-icon"><i class="bi-newspaper"></i></div></div></div></section><section class="newsletter-list-section"><div class="newsletter-container">${newsletters.length === 0 ? (
            __html`<div class="newsletter-empty"><div class="newsletter-empty-icon"><i class="bi-envelope-paper"></i></div><h3>No hay newsletters disponibles</h3><p>Próximamente publicaremos nuevas noticias y novedades.</p></div>`
          ) : (
            __html`<div class="newsletter-list">${newsletters.map((newsletter, index) => {
                const coverUrl = resolveImageUrl(newsletter.coverImage);
                const publishedDate = formatDate(newsletter.publishedAt || newsletter.createdAt);

                return (
                  __html`<article${__attr("data-key", newsletter.id)} class="newsletter-card"${__on("click", () => navigate(`/newsletters/${newsletter.slug || newsletter.id}`))}${__attr("style", { animationDelay: `${index * 0.1}s` })}><div class="newsletter-card-content">${coverUrl && (
                        __html`<div class="newsletter-card-image"><img${__attr("src", coverUrl)}${__attr("alt", newsletter.title || 'Newsletter')}><div class="newsletter-card-image-overlay"></div></div>`
                      )}${!coverUrl && (
                        __html`<div class="newsletter-card-image newsletter-card-image-placeholder"><i class="bi-newspaper"></i></div>`
                      )}<div class="newsletter-card-body"><div class="newsletter-card-meta"><span class="newsletter-card-date"><i class="bi-calendar3"></i>${publishedDate}</span></div><h2 class="newsletter-card-title">${newsletter.title || 'Sin título'}</h2>${newsletter.shortDescription && (
                          __html`<p class="newsletter-card-description">${newsletter.shortDescription}</p>`
                        )}<div class="newsletter-card-footer"><span class="newsletter-card-link">Leer más<i class="bi-arrow-right"></i></span></div></div></div></article>`
                );
              })}</div>`
          )}</div></section></div>`
  );
};

export default NewsletterPage;
