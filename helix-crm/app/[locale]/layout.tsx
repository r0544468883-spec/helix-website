import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import '../globals.css';
import { getDict, isRtl, locales, type Locale } from '@/lib/i18n';
import { THEME_COOKIE, themeFrom } from '@/lib/theme';

// Document shell only. Next.js allows exactly one root layout on a path, and every
// page lives under app/[locale]/, so <html>/<body>, the fonts and globals.css stay
// here. The chrome moved down into the two route groups: (crm) renders the lean CRM
// shell, (stage) keeps the directory chrome it always had. See DESIGN.md — CRM Shell.
//
// Fonts are loaded with a plain Google Fonts <link> (not next/font/google), which
// fetches at build time and broke App Hosting builds with a next/font loader crash.
// The three --font-* CSS variables globals.css expects are set on <html>.
const FONT_VARS = {
  '--font-heebo': "'Heebo', sans-serif",
  '--font-rubik': "'Rubik', sans-serif",
  '--font-jetbrains': "'JetBrains Mono', monospace",
} as CSSProperties;
const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700;900&family=JetBrains+Mono:wght@500&family=Rubik:wght@400;700;900&display=swap';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getDict(locale);
  return { title: t.meta.title, description: t.meta.description };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();
  const t = getDict(locale);
  // Light unless this browser chose dark. Every locale route already renders
  // dynamically, so reading the cookie here changes no route's rendering mode.
  const theme = themeFrom((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang={locale} dir={isRtl(locale) ? 'rtl' : 'ltr'} data-theme={theme} style={FONT_VARS}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS_HREF} />
      </head>
      <body
        className="bg-bg text-ink min-h-screen flex flex-col"
        style={{ fontFamily: "'Heebo', sans-serif" }}
      >
        {/* Stays at the document level so it is the first focusable thing in the DOM,
            ahead of whichever group layout renders the nav. Targets the <main> that
            each group renders. */}
        <a href="#main-content" className="skip-nav">
          {t.nav.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
