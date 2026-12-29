import { ServiceProcessGallery } from "./service-process-gallery";
import { PROCESS_STAGES } from "./service-process.data";
import "./service-process.css";

/**
 * "How We Create": the kinetic process gallery.
 *
 * The heading, supporting copy and the five stages live in the client gallery
 * (a pinned, horizontally travelling 3D experience). A plain ordered list of the
 * same five stages is rendered here for scripting-off and print, where the
 * gallery cannot run. All copy comes from `service-process.data.ts`; no
 * duration, price, outcome or other operational promise is stated.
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
          <ServiceProcessGallery />

          <ol data-proc-static>
            {PROCESS_STAGES.map((stage) => (
              <li key={stage.id}>
                <span aria-hidden>{pad2(stage.order)}</span>
                <div>
                  <h3>{stage.title}</h3>
                  <p>{stage.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
