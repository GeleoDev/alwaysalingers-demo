import { html as __html, on as __on, attr as __attr } from '../../lib/runtime.js';
import { useEffect, useState } from '../../lib/runtime.js';
import { useNavigate, useParams } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { buildApiUrl } from '../../config/apiConfig.js';

import { log, logError } from '../../utils/logger.js';

const ExamPage = () => {
  const { courseId, examId } = useParams();
  const { user, isAuthenticated, token } = useAuth();
  const { notify } = useNotifications();
  const navigate = useNavigate();

  const [exam, setExam] = useState(null);
  const [userAnswers, setUserAnswers] = useState({});
  const [userAnswersMap, setUserAnswersMap] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      notify({
        message: 'Debes iniciar sesión para realizar el examen.',
        type: 'info',
      });
      navigate('/login', { state: { from: `/my-courses/${courseId}/exam/${examId}` } });
      return;
    }

    fetchExam();
  }, [examId, isAuthenticated, token, navigate, notify, courseId]);

  const fetchExam = async () => {
    setLoading(true);
    try {
      // Primero intentar obtener resultados si ya completó el examen
      const resultsResponse = await fetch(buildApiUrl(`/api/exams/${examId}/results`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (resultsResponse.ok) {
        const resultsData = await resultsResponse.json();
        setResult(resultsData.result);
        setShowResults(true);
        // Cargar el examen con corrección
        fetchExamWithCorrection(resultsData);
        return;
      } else if (resultsResponse.status === 404) {
        // No hay resultados aún, continuar para cargar el examen normal
        log('[ExamPage] No hay resultados previos, cargando examen para resolver');
      }

      // Si no hay resultados, obtener el examen para resolver
      const examResponse = await fetch(buildApiUrl(`/api/exams/${examId}/take`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!examResponse.ok) {
        const errorData = await examResponse.json().catch(() => ({ message: 'Error desconocido' }));
        throw new Error(errorData.error || 'Error al cargar el examen');
      }

      const examData = await examResponse.json();
      setExam(examData.exam);

      // Cargar respuestas guardadas si existen
      if (examData.userAnswers && examData.userAnswers.length > 0) {
        const answersMap = new Map();
        examData.userAnswers.forEach((answer) => {
          answersMap.set(answer.preguntaId, answer.respuestaId);
        });
        setUserAnswersMap(answersMap);
        const answersObj = {};
        examData.userAnswers.forEach((answer) => {
          answersObj[answer.preguntaId] = answer.respuestaId;
        });
        setUserAnswers(answersObj);
      }
    } catch (err) {
      logError('[ExamPage] Error fetching exam:', err);
      notify({
        message: err.message || 'Error al cargar el examen.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchExamWithCorrection = async (resultsData) => {
    try {
      const examResponse = await fetch(buildApiUrl(`/api/exams/${examId}/take`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (examResponse.ok) {
        const examData = await examResponse.json();
        let examWithCorrection = examData.exam;
        
        // Si tenemos datos de corrección, actualizar las respuestas con esCorrecta
        if (resultsData.correction && examWithCorrection.preguntas) {
          examWithCorrection.preguntas = examWithCorrection.preguntas.map((pregunta) => {
            const correctionData = resultsData.correction.find(c => c.preguntaId === pregunta.id);
            if (correctionData && correctionData.todasLasRespuestas) {
              // Actualizar las respuestas con la información de corrección
              pregunta.respuestas = pregunta.respuestas.map((respuesta) => {
                const correctedAnswer = correctionData.todasLasRespuestas.find(r => r.id === respuesta.id);
                if (correctedAnswer) {
                  return {
                    ...respuesta,
                    esCorrecta: correctedAnswer.esCorrecta
                  };
                }
                return respuesta;
              });
            }
            return pregunta;
          });
        }
        
        setExam(examWithCorrection);
        
        // Cargar respuestas del usuario desde la corrección
        if (resultsData.correction) {
          const answersMap = new Map();
          resultsData.correction.forEach((item) => {
            if (item.respuestaUsuario) {
              answersMap.set(item.preguntaId, item.respuestaUsuario.respuestaId);
            }
          });
          setUserAnswersMap(answersMap);
        }
      }
    } catch (err) {
      logError('[ExamPage] Error fetching exam with correction:', err);
    }
  };

  const handleAnswerSelect = async (preguntaId, respuestaId) => {
    // Actualizar estado local inmediatamente
    setUserAnswers((prev) => ({
      ...prev,
      [preguntaId]: respuestaId,
    }));

    const newMap = new Map(userAnswersMap);
    newMap.set(preguntaId, respuestaId);
    setUserAnswersMap(newMap);

    // Guardar respuesta en el servidor
    try {
      await fetch(buildApiUrl(`/api/exams/${examId}/answer`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          preguntaId: parseInt(preguntaId),
          respuestaId: parseInt(respuestaId),
        }),
      });
    } catch (err) {
      logError('[ExamPage] Error saving answer:', err);
      notify({
        message: 'Error al guardar la respuesta. Intenta nuevamente.',
        type: 'warning',
      });
    }
  };

  const handleSubmitExam = async () => {
    if (!exam || !exam.preguntas) return;

    const totalQuestions = exam.preguntas.length;
    const answeredQuestions = Object.keys(userAnswers).length;

    if (answeredQuestions < totalQuestions) {
      const confirm = window.confirm(
        `Has respondido ${answeredQuestions} de ${totalQuestions} preguntas. ¿Deseas enviar el examen de todas formas?`
      );
      if (!confirm) return;
    }

    setSubmitting(true);
    try {
      const submitResponse = await fetch(buildApiUrl(`/api/exams/${examId}/submit`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}), // Enviar body vacío para cumplir con Content-Type
      });

      if (!submitResponse.ok) {
        const errorData = await submitResponse.json().catch(() => ({ message: 'Error desconocido' }));
        throw new Error(errorData.error || 'Error al enviar el examen');
      }

      const submitData = await submitResponse.json();
      setResult(submitData.result);
      setShowResults(true);

      // Obtener corrección completa
      const resultsResponse = await fetch(buildApiUrl(`/api/exams/${examId}/results`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (resultsResponse.ok) {
        const resultsData = await resultsResponse.json();
        fetchExamWithCorrection(resultsData);
      }

      const puntajeNum = parseFloat(submitData.details.puntaje) || 0;
      notify({
        message: submitData.result.aprobado
          ? `¡Felicitaciones! Aprobaste el examen con ${puntajeNum.toFixed(0)}%`
          : `Examen completado. Obtuviste ${puntajeNum.toFixed(0)}% (mínimo requerido: ${exam.notaMinima}%)`,
        type: submitData.result.aprobado ? 'success' : 'info',
      });
    } catch (err) {
      logError('[ExamPage] Error submitting exam:', err);
      notify({
        message: err.message || 'Error al enviar el examen.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      __html`<div class="exam-page loading-state"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando examen...</span></div><p>Cargando examen...</p></div>`
    );
  }

  if (!exam) {
    return (
      __html`<div class="exam-page error-state"><div class="alert alert-danger" role="alert"><i class="fas fa-exclamation-circle me-2"></i>Examen no encontrado</div><button class="btn btn-primary mt-3"${__on("click", () => navigate(`/my-courses/${courseId}/content`))}><i class="fas fa-arrow-left me-2"></i>Volver al Curso</button></div>`
    );
  }

  const totalQuestions = exam.preguntas?.length || 0;
  const answeredQuestions = Object.keys(userAnswers).length;
  const isComplete = answeredQuestions === totalQuestions;

  return (
    __html`<div class="exam-page"><div class="exam-container"><div class="exam-header"><button class="btn btn-link back-button"${__on("click", () => navigate(`/my-courses/${courseId}/content`))}><i class="fas fa-arrow-left me-2"></i>Volver al Curso</button><div class="exam-header-content"><h1 class="exam-title">${exam.titulo}</h1>${exam.descripcion && __html`<p class="exam-description">${exam.descripcion}</p>`}<div class="exam-info"><span><i class="fas fa-question-circle me-1"></i>${totalQuestions} ${totalQuestions === 1 ? 'pregunta' : 'preguntas'}</span><span><i class="fas fa-check-circle me-1"></i>Nota mínima: ${exam.notaMinima}%</span>${!showResults && (
                __html`<span${__attr("class", isComplete ? 'text-success' : 'text-warning')}><i class="fas fa-edit me-1"></i>${answeredQuestions} / ${totalQuestions} respondidas</span>`
              )}</div></div></div>${showResults && result && (
          __html`<div${__attr("class", `exam-result-summary ${result.aprobado ? 'approved' : 'failed'}`)}><div class="result-icon"><i${__attr("class", `fas fa-${result.aprobado ? 'check' : 'times'}-circle`)}></i></div><div class="result-content"><h2>${result.aprobado ? '¡Felicitaciones! Aprobaste el examen' : 'Examen no aprobado'}</h2><div class="result-score"><span class="score-value">${(parseFloat(result.puntaje) || 0).toFixed(0)}%</span><span class="score-label">Puntaje obtenido</span></div><p class="result-message">${result.aprobado
                  ? 'Has completado exitosamente el examen del curso.'
                  : `Necesitas al menos ${exam.notaMinima}% para aprobar. Puedes intentar nuevamente.`}</p></div></div>`
        )}${exam.preguntas && exam.preguntas.length > 0 ? (
          __html`<div class="exam-questions">${exam.preguntas.map((pregunta, index) => {
              const selectedAnswerId = userAnswersMap.get(pregunta.id);
              const isMultiple = pregunta.tipo === 'multiple';

              return (
                __html`<div${__attr("data-key", pregunta.id)} class="exam-question-card"><div class="question-header"><span class="question-number">Pregunta ${index + 1}</span><span class="question-type">${isMultiple ? 'Múltiple opción' : 'Opción única'}</span></div><h3 class="question-text">${pregunta.pregunta}</h3><div class="question-answers">${pregunta.respuestas && pregunta.respuestas.length > 0 ? (
                      pregunta.respuestas.map((respuesta) => {
                        const isSelected = selectedAnswerId === respuesta.id;
                        const isCorrect = showResults && respuesta.esCorrecta;
                        const wasSelected = showResults && isSelected;
                        const showCorrect = showResults && isCorrect;
                        const showIncorrect = showResults && wasSelected && !isCorrect;

                        return (
                          __html`<label${__attr("data-key", respuesta.id)}${__attr("class", `answer-option ${isSelected ? 'selected' : ''} ${
                              showCorrect ? 'correct' : ''
                            } ${showIncorrect ? 'incorrect' : ''} ${showResults ? 'disabled' : ''}`)}><input${__attr("type", isMultiple ? 'checkbox' : 'radio')}${__attr("name", `pregunta-${pregunta.id}`)}${__attr("value", respuesta.id)}${__attr("checked", isSelected)}${__on("change", () => !showResults && handleAnswerSelect(pregunta.id, respuesta.id))}${__attr("disabled", showResults)}><span class="answer-text">${respuesta.texto}</span>${showResults && (
                              __html`<span class="answer-feedback">${showCorrect && __html`<i class="fas fa-check-circle text-success"></i>`}${showIncorrect && __html`<i class="fas fa-times-circle text-danger"></i>`}</span>`
                            )}</label>`
                        );
                      })
                    ) : (
                      __html`<p class="text-muted">Esta pregunta no tiene respuestas disponibles.</p>`
                    )}</div></div>`
              );
            })}</div>`
        ) : (
          __html`<div class="exam-empty"><i class="fas fa-inbox"></i><p>Este examen aún no tiene preguntas disponibles.</p></div>`
        )}${!showResults && (
          __html`<div class="exam-actions"><button class="btn btn-primary btn-lg submit-exam-button"${__on("click", handleSubmitExam)}${__attr("disabled", submitting || totalQuestions === 0)}>${submitting ? (
                __html`<span class="spinner-border spinner-border-sm me-2" role="status"></span>Enviando...`
              ) : (
                __html`<i class="fas fa-paper-plane me-2"></i>Enviar Examen`
              )}</button></div>`
        )}</div></div>`
  );
};

export default ExamPage;

