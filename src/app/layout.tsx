import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Kanit, Noto_Sans_Thai } from "next/font/google";
import { getSiteSettings } from "@/lib/data";
import { getLang } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n/pick";
import { siteUrl } from "@/lib/site";
import Script from "next/script";
import { INTRO_SEEN_SCRIPT } from "@/lib/intro";
import "./globals.css";

// Headings: Kanit — compact, modern Thai with a clean geometric Latin.
const display = Kanit({
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-display",
  display: "swap",
});

// Body: Noto Sans Thai — loopless, even spacing, easy to read at small sizes.
const body = Noto_Sans_Thai({
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500"],
  variable: "--font-body",
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [settings, lang] = await Promise.all([getSiteSettings(), getLang()]);
  const title = pick(settings, "seo_title", lang) || settings.site_name;
  const description = pick(settings, "seo_description", lang) || undefined;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s — ${settings.site_name}` },
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: settings.site_name,
      title,
      description,
      locale: lang === "th" ? "th_TH" : "en_US",
      ...(settings.og_image_url ? { images: [settings.og_image_url] } : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const viewport: Viewport = {
  themeColor: "#050816",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, lang] = await Promise.all([getSiteSettings(), getLang()]);
  return (
    <html
      // The intro script below may add data-intro-seen before hydration.
      suppressHydrationWarning
      lang={lang}
      className={`${display.variable} ${body.variable} ${serif.variable}`}
      style={{ "--accent": settings.accent_color } as React.CSSProperties}
    >
      <body>
        {/* Static string, no user input: lets repeat visits skip the intro overlay before first paint */}
        <Script id="intro-seen" strategy="beforeInteractive">
          {INTRO_SEEN_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
