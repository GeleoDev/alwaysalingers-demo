import { html as __html, attr as __attr } from '../../lib/runtime.js';
import {
  FULFILLMENT_TIMELINE_STEPS,
  resolveTimelineStepKey,
  getTimelineStepIndex,
  isTerminalTimelineStep,
  resolveTimelineDisplayStep,
} from '../../utils/fulfillmentTimeline.js';





function formatEventDate(iso) {

  if (!iso) return '';

  try {

    return new Date(iso).toLocaleDateString('es-AR', {

      day: 'numeric',

      month: 'short',

      hour: '2-digit',

      minute: '2-digit',

    });

  } catch {

    return '';

  }

}



const FulfillmentTimeline = ({

  fulfillmentStatus,

  shippingStatus,

  trackingNumber,

  events = [],

}) => {

  const activeKey = resolveTimelineStepKey({ shippingStatus, fulfillmentStatus });
  const activeIndex = getTimelineStepIndex(activeKey);
  const terminal = isTerminalTimelineStep(activeKey);
  const terminalStep = terminal ? resolveTimelineDisplayStep(activeKey) : null;

  const sortedEvents = [...(events || [])].sort(

    (a, b) => new Date(a.occurredAt) - new Date(b.occurredAt),

  );



  return (

    __html`<div class="FT-wrap" aria-label="Seguimiento del envío">${terminal && terminalStep ? (
        __html`<div${__attr("class", `FT-terminal FT-terminal--${activeKey}`)} role="status"><i${__attr("class", `fas ${terminalStep.icon}`)} aria-hidden="true"></i><span>${terminalStep.label}</span></div>`
      ) : null}<div class="FT-steps">${FULFILLMENT_TIMELINE_STEPS.map((step, index) => {

          const done = index < activeIndex;

          const current = index === activeIndex;

          const state = done ? 'done' : current ? 'current' : 'upcoming';



          return (

            __html`<div${__attr("data-key", step.key)}${__attr("class", `FT-step FT-step--${state}`)}><div class="FT-step-marker" aria-hidden="true">${done ? (

                  __html`<i class="fas fa-check"></i>`

                ) : (

                  __html`<i${__attr("class", `fas ${step.icon}`)}></i>`

                )}</div><div class="FT-step-label">${step.label}</div>${index < FULFILLMENT_TIMELINE_STEPS.length - 1 && (

                __html`<div${__attr("class", `FT-step-line${done ? ' FT-step-line--done' : ''}`)} aria-hidden="true"></div>`

              )}</div>`

          );

        })}</div>${trackingNumber && (

        __html`<div class="FT-tracking"><span class="FT-tracking-label">Nº de seguimiento</span><code>${trackingNumber}</code></div>`

      )}${sortedEvents.length > 0 && (

        __html`<ul class="FT-events" aria-label="Historial de eventos">${sortedEvents.map((ev) => (

            __html`<li${__attr("data-key", ev.id || `${ev.eventType}-${ev.occurredAt}`)} class="FT-event"><time class="FT-event-time"${__attr("datetime", ev.occurredAt)}>${formatEventDate(ev.occurredAt)}</time><span class="FT-event-desc">${ev.description || ev.eventType}</span></li>`

          ))}</ul>`

      )}</div>`

  );

};



export default FulfillmentTimeline;


