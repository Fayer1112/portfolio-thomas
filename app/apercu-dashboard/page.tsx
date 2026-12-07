import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import DemoDashboard from './demo-client';

export const metadata: Metadata = { title: 'Aperçu du dashboard (données fictives)', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Aperçu public du dashboard avec des données FICTIVES, uniquement hors production
// (previews Vercel et local). En prod, la page n'existe pas : la démo reste accessible
// dans le back-office via le bouton « Données fictives ».
export default function Page() {
  if (process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL_ENV && process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO !== '1')) notFound();
  return <DemoDashboard />;
}
