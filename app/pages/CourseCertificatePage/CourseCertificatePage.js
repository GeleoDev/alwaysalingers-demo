import { loadHtml2pdf } from '../../lib/vendor.js';
import { html as __html, on as __on, attr as __attr, ref as __ref } from '../../lib/runtime.js';
import { useEffect, useRef, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { buildApiUrl } from '../../config/apiConfig.js';

import { logError } from '../../utils/logger.js';

const CourseCertificatePage = () => {
  const { courseId } = useParams();
  const { user, token, isAuthenticated } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();
  const [courseTitle, setCourseTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const certRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('cert-printing');
    return () => {
      document.body.classList.remove('cert-printing');
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      navigate('/login', {
        state: { from: `/my-courses/${courseId}/certificate` },
      });
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        const progRes = await fetch(buildApiUrl(`/api/user/courses/progress/${courseId}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!progRes.ok) {
          throw new Error('No se pudo verificar tu progreso en este curso.');
        }
        const prog = await progRes.json();
        if (!prog.certificateEligible) {
          notify({
            message: 'Aún no podés obtener el certificado de este curso.',
            type: 'warning',
          });
          navigate('/my-courses');
          return;
        }

        const courseRes = await fetch(buildApiUrl(`/api/courses/${courseId}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!courseRes.ok) {
          throw new Error('No se pudo cargar el curso.');
        }
        const courseData = await courseRes.json();
        const c = courseData.course || courseData;
        setCourseTitle(c.titulo || c.nombre || 'Curso');
      } catch (err) {
        logError('[CourseCertificatePage]', err);
        notify({
          message: err.message || 'Error al cargar el certificado.',
          type: 'error',
        });
        navigate('/my-courses');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [courseId, isAuthenticated, token, navigate, notify]);

  const fullName = [user?.nombre, user?.apellido].filter(Boolean).join(' ').trim()
    || user?.name
    || 'Estudiante';

  const issuedDate = new Date().toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleDownloadPdf = async () => {
    const el = certRef.current;
    if (!el) return;
    setPdfBusy(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const html2pdf = await loadHtml2pdf();
      const filename = `certificado-always-aligners-${courseId}.pdf`;
      await html2pdf()
        .set({
          margin: [12, 12, 12, 12],
          filename,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
            letterRendering: true,
            scrollY: 0,
            scrollX: 0,
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
        })
        .from(el)
        .save();
    } catch (err) {
      logError('[CourseCertificatePage] handleDownloadPdf', err);
      notify({
        message: 'No se pudo generar el PDF. Probá de nuevo o usá Imprimir.',
        type: 'error',
      });
    } finally {
      setPdfBusy(false);
    }
  };

  if (!isAuthenticated || !user) {
    return null;
  }

  if (loading) {
    return (
      __html`<div class="cert-page cert-page--loading"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando...</span></div><p>Preparando tu certificado...</p></div>`
    );
  }

  return (
    __html`<div class="cert-page"><div class="cert-toolbar no-print"><button type="button" class="cert-btn cert-btn--ghost"${__on("click", () => navigate('/my-courses'))}${__attr("disabled", pdfBusy)}><i class="fas fa-arrow-left" aria-hidden></i>Volver a Mis cursos</button><button type="button" class="cert-btn cert-btn--primary"${__on("click", handleDownloadPdf)}${__attr("disabled", pdfBusy)}>${pdfBusy ? (
            __html`<span class="spinner-border spinner-border-sm" role="status" aria-hidden></span>Generando PDF…`
          ) : (
            __html`<i class="fas fa-file-pdf" aria-hidden></i>Descargar PDF`
          )}</button><button type="button" class="cert-btn cert-btn--ghost"${__on("click", () => window.print())}${__attr("disabled", pdfBusy)} title="En Chrome/Edge: en Más opciones desactivá «Encabezados y pies de página» para un PDF sin fecha ni URL."><i class="fas fa-print" aria-hidden></i>Imprimir</button></div><article${__ref(certRef)} class="cert-frame" aria-label="Certificado de finalización de curso"><div class="cert-frame-inner"><header class="cert-header"><p class="cert-brand">Always Aligners System</p></header><p class="cert-lead">Este certificado acredita que:</p><p class="cert-body"><span class="cert-name">${fullName}</span>${' '}ha participado con éxito en el curso${' '}<span class="cert-course-title">${courseTitle}</span>.</p><p class="cert-filler">Ha cumplido con los requisitos del programa y la aprobación de las evaluaciones, conforme a la formación continua de Always Aligners System.</p><p class="cert-date cert-date--inline"><span class="cert-date-label">Fecha de emisión: </span>${issuedDate}</p><div class="cert-sign-block"><p class="cert-signature-script">Esp. Patricia Tarquini</p><p class="cert-signature-print">Patricia Tarquini</p><p class="cert-signature-creds">Od. Especialista en Ortodoncia - Ortopedia - Diagnóstico por Imagen</p></div></div></article></div>`
  );
};

export default CourseCertificatePage;
