import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { SERVICES } from "@/lib/services";
import { focusRing, microLabel } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Services — Creative Cat",
  description:
    "End-to-end digital capabilities from Creative Cat — brand, marketing, development, product, motion and experience design.",
};

/**
 * DEL-03A — a minimal, functional Services index.
 *
 * It exists so the six homepage cards always have a real, populated parent
 * destination. It deliberately reuses the canonical collection and the homepage
 * introduction copy without importing the GSAP card architecture; the full
 * Services experience is a separate owner-authorized checkpoint.
 */
export default function ServicesPage() {
  return (
    <main
      data-services-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background px-5 pb-24 pt-32 text-foreground md:px-9 md:pt-40 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full max-w-[1200px]">
        <header className="max-w-[900px]">
          <p className={`text-primary ${microLabel}`}>
            What we do / Our expertise
          </p>

          <h1 className="mt-4 max-w-[16ch] font-heading text-[clamp(44px,7vw,104px)] leading-[0.92] font-medium tracking-[-0.025em]">
            End-to-end digital capabilities.
          </h1>

          <p className="mt-6 max-w-[52ch] text-[clamp(17px,1.5vw,21px)] leading-[1.55] text-foreground/75">
            From the first spark of an idea to the experience your audience
            remembers.
          </p>
        </header>

        <ul
          aria-label="Creative Cat services"
          className="mt-14 grid gap-px overflow-hidden rounded-[16px] border border-border bg-border md:mt-20 md:grid-cols-2"
        >
          {SERVICES.map((service) => (
            <li key={service.id} className="bg-background">
              <Link
                href={service.href}
                className={cn(
                  "group flex h-full flex-col justify-between gap-10 p-6 outline-none transition-colors hover:bg-muted/60 md:p-8",
                  focusRing,
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[11px] font-medium tabular-nums tracking-[0.18em] text-muted-foreground">
                    {String(service.order).padStart(2, "0")}
                  </span>

                  <span
                    aria-hidden
                    className="grid size-10 shrink-0 place-items-center rounded-full border border-border transition-[background-color,color,transform] duration-300 group-hover:rotate-45 group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:rotate-45 group-focus-visible:bg-primary group-focus-visible:text-primary-foreground motion-reduce:transition-none motion-reduce:group-hover:rotate-0"
                  >
                    <ArrowUpRight size={16} weight="bold" />
                  </span>
                </div>

                <div>
                  <h2 className="font-heading text-[clamp(26px,3.2vw,40px)] leading-[0.98] font-medium tracking-[-0.02em] transition-colors group-hover:text-primary">
                    {service.title}
                  </h2>
                  <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-muted-foreground md:text-[15px]">
                    {service.description}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
