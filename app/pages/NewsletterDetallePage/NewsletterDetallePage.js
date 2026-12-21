import { html as __html, on as __on, attr as __attr, raw as __raw } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useParams, useNavigate } from '../../lib/router.js';
import { buildApiUrl, getApiBaseUrl } from '../../config/apiConfig.js';

import { logError } from '../../utils/logger.js';
import { cleanRichText } from '../../utils/richText.js';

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

const NewsletterDetallePage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [newsletter, setNewsletter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (slug) {
      fetchNewsletter();
    }
  }, [slug]);

  const fetchNewsletter = async () => {
    try {
      setLoading(true);
      const response = await fetch(buildApiUrl(`/api/newsletters/${slug}`));
      if (!response.ok) {
        if (response.status === 404) {
          setError('Newsletter no encontrado');
        } else {
          throw new Error('Error al cargar el newsletter');
        }
        return;
      }
      const data = await response.json();
      setNewsletter(data);
    } catch (err) {
      logError('[NewsletterDetallePage] Error fetching newsletter:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      __html`<div class="newsletter-detail-page"><div class="newsletter-detail-container"><div class="newsletter-detail-loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div></div></div></div>`
    );
  }

  if (error || !newsletter) {
    return (
      __html`<div class="newsletter-detail-page"><div class="newsletter-detail-container"><div class="newsletter-detail-error"><i class="bi-exclamation-triangle newsletter-error-icon"></i><h2>Newsletter no encontrado</h2><p>${error || 'El newsletter que buscas no existe o no está disponible.'}</p><button class="btn btn-primary"${__on("click", () => navigate('/newsletters'))}><i class="bi-arrow-left me-2"></i>Volver a newsletters</button></div></div></div>`
    );
  }

  const coverUrl = resolveImageUrl(newsletter.coverImage);
  const publishedDate = formatDate(newsletter.publishedAt || newsletter.createdAt);

  return (
    __html`<div class="newsletter-detail-page"><div class="newsletter-detail-container"><button class="newsletter-detail-back"${__on("click", () => navigate('/newsletters'))}><i class="bi-arrow-left me-2"></i>Volver a newsletters</button><article class="newsletter-detail-article">${coverUrl && (
            __html`<div class="newsletter-detail-cover"><img${__attr("src", coverUrl)}${__attr("alt", newsletter.title || 'Newsletter')}></div>`
          )}<header class="newsletter-detail-header"><div class="newsletter-detail-meta"><span class="newsletter-detail-date"><i class="bi-calendar3 me-1"></i>${publishedDate}</span></div><h1 class="newsletter-detail-title">${newsletter.title || 'Sin título'}</h1>${newsletter.shortDescription && (
              __html`<p class="newsletter-detail-subtitle">${newsletter.shortDescription}</p>`
            )}</header>${newsletter.contentHtml && (
            __html`<div class="newsletter-detail-content">${__raw(({ __html: cleanRichText(newsletter.contentHtml) } || {}).__html)}</div>`
          )}${!newsletter.contentHtml && (
            __html`<div class="newsletter-detail-empty"><p>Este newsletter aún no tiene contenido disponible.</p></div>`
          )}</article></div></div>`
  );
};

export default NewsletterDetallePage;


