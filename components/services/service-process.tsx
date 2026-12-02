import { ProcessArt } from "./service-process-art";
import {
  PROCESS_EYEBROW,
  PROCESS_HEADING,
  PROCESS_STAGES,
  PROCESS_SUPPORT,
} from "./service-process.data";
import { ServiceProcessInteractive } from "./service-process-interactive";
import "./service-process.css";

/**
 * DEL-SVC-A4.1 — "How We Create" / the Creative Thread.
 *
 * Sits after Video & Motion and immediately before the shared footer. The
 * section is server-rendered: the heading, supporting copy and the complete
 * five-stage static list exist before hydration. The interactive thread is a
 * separate client component, hidden below 768px and when scripting is off,
 * where the static list becomes the primary presentation.
 *
 * The five illustrations are conceptual process studies, not client work. No
 * duration, revision guarantee, price, outcome or other operational promise is
 * stated in the copy.
 */

const pad2 = (value: number) => String(value).padStart(2, "0");

export function ServiceProcess() {
  return (
    <section
      data-service-process
      data-header-surface="inherit"
      aria-labelledby="service-process-title"
    >
      <div data-svc-shell>
        <div data-proc-inner>
          <header data-proc-header>
            <div>
              <p data-proc-eyebrow>{PROCESS_EYEBROW}</p>
              <h2 id="service-process-title" data-proc-title>
                {PROCESS_HEADING}
              </h2>
            </div>
            <p data-proc-support>{PROCESS_SUPPORT}</p>
          </header>

          <ServiceProcessInteractive />

          <div data-proc-static>
            <ol data-proc-static-list>
              {PROCESS_STAGES.map((stage) => (
                <li
                  key={stage.id}
                  data-proc-static-stage
                  data-proc-static-stage-id={stage.id}
                >
                  <div data-proc-static-marker aria-hidden>
                    {pad2(stage.order)}
                  </div>
                  <div data-proc-static-body>
                    <h3 data-proc-static-title>{stage.title}</h3>
                    <p data-proc-static-desc>{stage.description}</p>
                    <div data-proc-static-art aria-hidden>
                      <ProcessArt stage={stage.id} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
