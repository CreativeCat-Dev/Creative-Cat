import type { Metadata } from "next";
import { cn } from "@/lib/utils";
import "lenis/dist/lenis.css";
import "./globals.css";
import { clashDisplay, montserrat } from "./fonts";
import { PageShell } from "@/components/layout/page-shell";
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { CustomCursor } from "@/components/ui/custom-cursor";
import { HERO_STORY_INIT } from "@/components/sections/hero/hero-story.config";
import { ALLOW_INDEXING, SITE_CONFIG } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: SITE_CONFIG.defaultTitle,
  description: SITE_CONFIG.defaultDescription,
  robots: ALLOW_INDEXING
    ? { index: true, follow: true }
    : { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: SITE_CONFIG.locale,
    siteName: SITE_CONFIG.name,
    title: SITE_CONFIG.defaultTitle,
    description: SITE_CONFIG.defaultDescription,
    url: SITE_CONFIG.url,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_CONFIG.defaultTitle,
    description: SITE_CONFIG.defaultDescription,
  },
  icons: {
    icon: SITE_CONFIG.favicon,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", montserrat.variable, clashDisplay.variable)}
    >
      <body className="min-h-full flex flex-col">
        {/*
          The hero's pre-hydration height switch. It has to run during parse,
          before the browser restores a scroll position, so it cannot be queued
          for hydration and cannot live in a component that is re-rendered on a
          client-side navigation. The root layout renders once per document and
          stays mounted, so this executes in the initial HTML and is never
          re-created by a route change. It is generated from the hero config and
          fails closed (no JS, reduced motion or a narrow viewport leave the
          hero one viewport tall).
        */}
        <script dangerouslySetInnerHTML={{ __html: HERO_STORY_INIT }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SmoothScrollProvider>
            <PageShell>{children}</PageShell>
            <CustomCursor />
          </SmoothScrollProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
