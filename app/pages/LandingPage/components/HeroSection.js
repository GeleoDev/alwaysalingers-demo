import { html as __html, attr as __attr, ref as __ref, on as __on } from '../../../lib/runtime.js';
import { hardNavigate } from '../../../lib/router.js';
import { useCallback, useEffect, useMemo, useRef, useState } from '../../../lib/runtime.js';
import { buildApiUrl, buildAssetUrl } from '../../../config/apiConfig.js';

import { log, logError, warn } from '../../../utils/logger.js';

/** Tiempo que se muestra cada imagen antes de pasar a la siguiente (ms). */
const IMAGE_SLIDE_MS = 15000;

const parseSlidesFromHero = (hero) => {
  if (!hero) return [];
  let raw = hero.slides;

  if (Array.isArray(raw)) {
    // API / Sequelize a veces ya devuelve el array parseado
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      raw = null;
    } else {
      try {
        raw = JSON.parse(trimmed);
      } catch {
        raw = null;
      }
    }
  } else if (raw != null && typeof raw === 'object') {
    raw = [raw];
  } else {
    raw = null;
  }

  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .filter((s) => s && s.url)
      .map((s) => {
        const t = String(s.type || 'image').toLowerCase();
        const type = t === 'video' ? 'video' : 'image';
        return { type, url: String(s.url).trim() };
      })
      .filter((s) => s.url);
  }
  const mediaType = String(hero.media_type || 'image').toLowerCase();
  if (mediaType === 'video' && hero.video) {
    return [{ type: 'video', url: hero.video }];
  }
  if (hero.img) {
    return [{ type: 'image', url: hero.img }];
  }
  return [];
};

const buildLandingCarousel = (heroes) => {
  if (!heroes?.length) {
    return { slides: [], textbuttom: '', urlbuttom: '' };
  }
  const slides = heroes.flatMap((h) => parseSlidesFromHero(h));
  const lead = heroes[0];
  return {
    slides,
    textbuttom: lead?.textbuttom || '',
    urlbuttom: lead?.urlbuttom || '',
  };
};

const HeroSection = () => {
  const [carousel, setCarousel] = useState({ slides: [], textbuttom: '', urlbuttom: '' });
  const [loading, setLoading] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const videoRefs = useRef({});

  useEffect(() => {
    const fetchHero = async () => {
      try {
        const response = await fetch(buildApiUrl('/api/heroes/public'), {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error('Error al cargar hero');
        const data = await response.json();
        if (data.heroes && data.heroes.length > 0) {
          setCarousel(buildLandingCarousel(data.heroes));
        }
      } catch (err) {
        logError('[HeroSection] Error cargando hero:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHero();
  }, []);

  const { slides, textbuttom, urlbuttom } = carousel;
  const slidesKey = useMemo(() => slides.map((s) => `${s.type}:${s.url}`).join('|'), [slides]);

  const slidesRef = useRef(slides);
  slidesRef.current = slides;

  useEffect(() => {
    setSlideIndex(0);
  }, [slidesKey]);

  const goNext = useCallback(() => {
    setSlideIndex((i) => {
      const list = slidesRef.current;
      if (list.length <= 1) return 0;
      return (i + 1) % list.length;
    });
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return undefined;

    const id = window.setInterval(() => {
      setSlideIndex((idx) => {
        const list = slidesRef.current;
        if (!list.length || list.length <= 1) return 0;
        const safeIdx = ((idx % list.length) + list.length) % list.length;
        const cur = list[safeIdx];
        if (cur?.type === 'image') {
          return (safeIdx + 1) % list.length;
        }
        return safeIdx;
      });
    }, IMAGE_SLIDE_MS);

    return () => window.clearInterval(id);
  }, [slidesKey, slides.length]);

  useEffect(() => {
    slides.forEach((s, i) => {
      const el = videoRefs.current[i];
      if (!el || s.type !== 'video') return;
      if (i === slideIndex) {
        el.muted = true;
        const p = el.play();
        if (p !== undefined) {
          p.then(() => log('[HeroSection] Video activo')).catch((error) => {
            warn('[HeroSection] Autoplay bloqueado:', error);
            const onInteract = () => {
              el.play().catch(() => {});
              document.removeEventListener('click', onInteract);
              document.removeEventListener('touchstart', onInteract);
            };
            document.addEventListener('click', onInteract);
            document.addEventListener('touchstart', onInteract);
          });
        }
      } else {
        el.pause();
      }
    });
  }, [slideIndex, slides, slidesKey]);

  const handleButtonClick = () => {
    if (urlbuttom) {
      if (urlbuttom.startsWith('http')) {
        window.open(urlbuttom, '_blank');
      } else {
        hardNavigate(urlbuttom);
      }
    }
  };

  const trackTransform =
    slides.length > 0 ? `translateX(-${(100 * slideIndex) / slides.length}%)` : 'none';

  if (loading) {
    return (
      __html`<section class="hero hero--loading"><div class="hero__container"><div class="hero__loading">Cargando...</div></div></section>`
    );
  }

  if (!slides.length) {
    return null;
  }

  return (
    __html`<section class="hero"><div class="hero__media-root"><div class="hero__slider-viewport"${__attr("style", { '--hero-slide-count': slides.length })}><div class="hero__slider-track"${__attr("style", {
              width: `${slides.length * 100}%`,
              transform: trackTransform,
            })}>${slides.map((slide, i) => (
              __html`<div${__attr("data-key", `${slide.type}-${slide.url}-${i}`)} class="hero__slider-slide">${slide.type === 'video' ? (
                  __html`<div class="hero__slider-video-wrap"><video${__ref((el) => {
                        if (el) videoRefs.current[i] = el;
                        else delete videoRefs.current[i];
                      })} class="hero__slider-video" muted playsinline${__attr("preload", i === slideIndex ? 'auto' : 'metadata')}${__on("ended", () => {
                        setSlideIndex((current) => {
                          if (current !== i) return current;
                          const list = slidesRef.current;
                          if (!list.length || list.length <= 1) return 0;
                          return (current + 1) % list.length;
                        });
                      })}><source${__attr("src", buildAssetUrl(slide.url))} type="video/mp4"><source${__attr("src", buildAssetUrl(slide.url))} type="video/webm"></video></div>`
                ) : (
                  __html`<div class="hero__slider-image"${__attr("style", {
                      backgroundImage: slide.url ? `url(${buildAssetUrl(slide.url)})` : 'none',
                    })}></div>`
                )}</div>`
            ))}</div></div>${slides.length > 1 && (
          __html`<div class="hero__dots" aria-hidden>${slides.map((_, i) => (
              __html`<button${__attr("data-key", `hero-slide-dot-${i}`)} type="button"${__attr("class", `hero__dot ${i === slideIndex ? 'hero__dot--active' : ''}`)}${__on("click", () => setSlideIndex(i))}${__attr("aria-label", `Ir al slide ${i + 1}`)}></button>`
            ))}</div>`
        )}</div><div class="hero__container"><div class="hero__content">${textbuttom && (
            __html`<button type="button" class="hero__button"${__on("click", handleButtonClick)}>${textbuttom}</button>`
          )}</div></div></section>`
  );
};

export default HeroSection;
