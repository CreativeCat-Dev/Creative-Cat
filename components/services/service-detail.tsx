import { ArrowLeft, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import type { Service } from "@/lib/services";
import { focusRing, microLabel } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * DEL-03A — the shared, data-driven service detail foundation.
 *
 * This is deliberately an editorial foundation, not the final immersive service
 * experience. It renders only what the canonical collection can prove: the
 * service title, its owner-supplied description, exactly three supporting
 * capabilities and the approved artwork. No deliverable list, statistic, client
 * outcome, timeline, certification or performance guarantee is added.
 *
 * The route owns identity, metadata, static params and 404 behavior; this
 * component is shared by all six destinations and receives one `Service`.
 */
export function ServiceDetail({ service }: { service: Service }) {
  const number = String(service.order).padStart(2, "0");

  return (
    <article data-service-detail data-service-slug={service.id}>
      <Link
        href="/services"
        className={cn(
          "inline-flex min-h-11 items-center gap-2 text-muted-foreground transition-colors hover:text-primary",
          microLabel,
          focusRing,
        )}
      >
        <ArrowLeft size={12} weight="bold" aria-hidden />
        Back to Services
      </Link>

      <div className="mt-8 grid items-start gap-10 md:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.88fr)] lg:gap-16">
        <header>
          <p className={`text-primary ${microLabel}`}>Services / {number}</p>

          <h1 className="mt-4 max-w-[16ch] font-heading text-[clamp(44px,6.5vw,96px)] leading-[0.92] font-medium tracking-[-0.025em]">
            {service.title}
          </h1>

          <p className="mt-6 max-w-[46ch] text-[clamp(17px,1.5vw,21px)] leading-[1.55] text-foreground/75">
            {service.description}
          </p>

          <section
            aria-labelledby="service-capabilities-title"
            className="mt-12 border-t border-border pt-6"
          >
            <h2
              id="service-capabilities-title"
              className={`text-muted-foreground ${microLabel}`}
            >
              Supporting capabilities
            </h2>

            <ul className="mt-4 max-w-[46ch]">
              {service.capabilities.map((capability, index) => (
                <li
                  key={capability}
                  className="flex items-baseline gap-4 border-b border-border py-3 text-sm leading-snug md:text-base"
                >
                  <span
                    aria-hidden
                    className="text-[10px] tabular-nums text-muted-foreground"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-10">
            <Link
              href="/contact"
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                focusRing,
              )}
            >
              Start a project
              <ArrowUpRight size={14} weight="bold" aria-hidden />
            </Link>
          </div>
        </header>

        <figure>
          <div
            className="overflow-hidden rounded-[16px] border border-border bg-secondary"
            style={{
              aspectRatio: `${service.image.width} / ${service.image.height}`,
            }}
          >
            <Image
              src={service.image.src}
              alt={service.image.alt}
              width={service.image.width}
              height={service.image.height}
              priority
              sizes="(min-width: 1024px) 520px, 92vw"
              className="h-full w-full object-cover"
            />
          </div>
          <figcaption className="mt-3 text-xs text-muted-foreground">
            Canonical {service.title} artwork.
          </figcaption>
        </figure>
      </div>
    </article>
  );
}
