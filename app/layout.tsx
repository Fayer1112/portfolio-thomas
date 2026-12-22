import type { Metadata } from "next";
import "../styles/tokens.css";
import "../styles/portfolio.css";
import "../styles/ds.css";
import "../styles/refonte.css";
import "../styles/grid.css";
import "../styles/charte.css";
import "../styles/contact.css";
import "../styles/story.css";
import "../styles/projet.css";
import "../styles/plugin.css";

const BASE = "https://www.thomas-leloup.fr";
const HOME_TITLE = "Thomas Leloup · Product Designer B2B à Niort et en région parisienne";
const IS_PROD = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";
const DESCRIPTION =
  "Thomas Leloup, Product Designer B2B à Niort : design systems, accessibilité et code. Applications métier pour Air France et la MAIF. Disponible à Niort, en région parisienne et en mobilité nationale.";

export const metadata: Metadata = {
  metadataBase: new URL(BASE),
  title: {
    default: HOME_TITLE,
    template: "%s · Thomas Leloup, Product Designer",
  },
  description: DESCRIPTION,
  keywords: [
    "Product Designer",
    "UX Designer",
    "UI Designer",
    "Design System",
    "Design Ops",
    "UX Research",
    "Applications métiers B2B",
    "Accessibilité",
    "Freelance",
    "Niort",
    "Région parisienne",
    "Thomas Leloup",
  ],
  authors: [{ name: "Thomas Leloup", url: BASE }],
  creator: "Thomas Leloup",
  alternates: { canonical: BASE },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: BASE,
    siteName: "Thomas Leloup · Portfolio",
    title: HOME_TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: DESCRIPTION,
  },
  // Les previews Vercel ne doivent jamais apparaître dans Google
  robots: IS_PROD
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
    : { index: false, follow: false, googleBot: { index: false, follow: false } },
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Thomas Leloup",
  jobTitle: "Product Designer",
  description: DESCRIPTION,
  url: BASE,
  email: "leloupthomas.pro@gmail.com",
  image: `${BASE}/opengraph-image`,
  address: { "@type": "PostalAddress", addressLocality: "Niort", addressCountry: "FR" },
  knowsLanguage: ["fr", "en"],
  sameAs: ["https://www.linkedin.com/in/thomas--leloup/"],
  knowsAbout: [
    "UX Design",
    "UI Design",
    "Design System",
    "Design Ops",
    "UX Research",
    "Accessibilité numérique",
    "Applications métiers B2B",
    "Prototypage",
    "Figma",
  ],
  alumniOf: { "@type": "CollegeOrUniversity", name: "Digital Campus Paris" },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Thomas Leloup · Portfolio",
  url: BASE,
  inLanguage: "fr-FR",
  author: { "@type": "Person", name: "Thomas Leloup", url: BASE },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="preload"
          href="/boxicons/fonts/boxicons.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <link rel="stylesheet" href="/boxicons/css/boxicons.min.css" precedence="default" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([personJsonLd, websiteJsonLd]) }}
        />
        {/* Sans JavaScript, les blocs animés restent visibles */}
        <noscript>
          <style>{`.rv{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
