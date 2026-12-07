import type { MetadataRoute } from 'next';

const BASE = 'https://www.thomas-leloup.fr';

export default function robots(): MetadataRoute.Robots {
  // Previews Vercel et environnements de test : rien n'est indexé
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/'] },
    ],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  };
}
