import type { Metadata } from 'next';
import ClientPage from './client-page';

export const metadata: Metadata = {
  title: 'Page introuvable',
  robots: { index: false, follow: true },
};

// 404 aux couleurs du site (renvoie bien le statut HTTP 404)
export default function NotFound() {
  return <ClientPage initialData={{}} initialView="404" />;
}
