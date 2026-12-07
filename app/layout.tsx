import type { Metadata } from "next";
import "../styles/tokens.css";
import "../styles/portfolio.css";
import "../styles/ds.css";
import "../styles/refonte.css";
import "../styles/grid.css";

const BASE = "https://www.thomas-leloup.fr";
const DESCRIPTION =
  "Thomas Leloup, Product Designer B2B : design systems, accessibilité et code. Applications métier pour Air France et la MAIF, ancien développeur full stack. Basé à Niort, installation à Québec prévue (PVT).";

export const metadata: Metadata = {
  metadataBase: new URL(BASE),
  title: {
    default: "Thomas Leloup · Product Designer B2B, design systems et accessibilité",
    template: "%s · Thomas Leloup",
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
    "Québec",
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
    title: "Thomas Leloup · Product Designer B2B, design systems et accessibilité",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Thomas Leloup · Product Designer B2B, design systems et accessibilité",
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
