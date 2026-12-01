import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceDetail } from "@/components/services/service-detail";
import { getService, SERVICES } from "@/lib/services";

/**
 * DEL-03A — one route per canonical service. The slug is the only identity:
 * metadata, title, description, capabilities and artwork all come from
 * `lib/services.ts`, so a card link and a generated route cannot disagree.
 *
 * The route mirrors the project showcase's Cache Components contract:
 * `cacheComponents` (Next 16) does not allow `dynamicParams = false`. Every
 * canonical slug is generated below and `ensureStatic = 'navigation'` requires
 * the complete route to come from that static output, so an unknown slug cannot
 * serve a partial 200 shell before `notFound()` resolves.
 */
export const ensureStatic = "navigation";

/**
 * The page reads the slug to resolve its service and metadata, so the route is
 * allowed to block rather than serve a generic instant shell. This is the
 * documented cacheComponents escape hatch for URL-data pages and keeps the
 * static output (and its 404) authoritative.
 */
export const instant = false;

export function generateStaticParams() {
  return SERVICES.map((service) => ({ slug: service.id }));
}

type ServicePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);

  if (!service) {
    return { title: "Service not found — Creative Cat" };
  }

  return {
    title: `${service.title} — Creative Cat`,
    description: service.description,
  };
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();

  return (
    <main
      data-service-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background px-5 pb-24 pt-32 text-foreground md:px-9 md:pt-40 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full max-w-[1200px]">
        <ServiceDetail service={service} />
      </div>
    </main>
  );
}
