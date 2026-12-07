import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ClientPage from '../../client-page';
import sql from '@/lib/db';
// @ts-ignore module JS sans types
import { CODE_PROJECTS } from '@/components/content/portfolioContent';

const BASE = 'https://www.thomas-leloup.fr';
export const revalidate = 0;

type ProjectRow = {
  id: string;
  title: string;
  subtitle?: string;
  context?: string;
  category?: string;
  role?: string;
  client?: string;
  year?: string;
  cover_image?: string | null;
  confidential?: boolean;
};

// pages définies dans le code (Crewline, Recours), absentes de la base
const codeProject = (id: string) => (CODE_PROJECTS as ProjectRow[]).find((p) => p.id === id) || null;

/** project : le projet trouvé ; dbOk : la base a répondu (sinon on ne conclut pas à un 404). */
async function getProject(id: string): Promise<{ project: ProjectRow | null; dbOk: boolean }> {
  try {
    const rows = (await sql`SELECT * FROM projects WHERE id = ${id} LIMIT 1`) as ProjectRow[];
    return { project: rows[0] || codeProject(id), dbOk: true };
  } catch (err) {
    console.error('getProject error:', err);
    return { project: codeProject(id), dbOk: false };
  }
}

const clean = (t: string) => t.replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();

async function getData() {
  try {
    const [projets, temoignages] = await Promise.all([
      sql`
        SELECT p.*,
          COALESCE(
            json_agg(pt.tag_id ORDER BY pt.tag_id) FILTER (WHERE pt.tag_id IS NOT NULL),
            '[]'
          ) as tags
        FROM projects p
        LEFT JOIN project_tags pt ON pt.project_id = p.id
        GROUP BY p.id
        ORDER BY p.display_order, p.created_at
      `,
      sql`SELECT * FROM testimonials ORDER BY display_order, created_at`,
    ]);
    return { projets, temoignages };
  } catch (error) {
    console.error('Erreur getData projets/[id]:', error);
    return { projets: [], temoignages: [] };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { project: p } = await getProject(id);
  if (!p) {
    return { title: 'Projet introuvable', robots: { index: false, follow: true } };
  }
  // Titre court (Google coupe vers 60 caractères, suffixe « · Thomas Leloup » compris)
  const long = clean(`${p.title} : ${(p.subtitle || '').replace(/\.$/, '')}`);
  const title = p.subtitle && long.length <= 24 ? long : p.title.length <= 24 ? clean(`${p.title} : étude de cas`) : clean(p.title);
  // Description unique : le contexte du projet, puis l'auteur, son métier et sa ville
  const signature = ' Étude de cas de Thomas Leloup, Product Designer à Niort.';
  const ctx = p.context ? clean(p.context) : `${p.role || 'Product Designer'}${p.client ? ` pour ${p.client}` : ''}.`;
  const room = 158 - signature.length;
  const description = (ctx.length > room ? ctx.slice(0, room - 1).replace(/\s+\S*$/, '') + '…' : ctx) + signature;
  const url = `${BASE}/projets/${p.id}`;
  // Image de partage : la couverture du projet, sauf s'il est confidentiel
  const image = p.cover_image && !p.confidential && /^https?:\/\//.test(p.cover_image) ? p.cover_image : `${BASE}/opengraph-image`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      title,
      description,
      siteName: 'Thomas Leloup · Portfolio',
      locale: 'fr_FR',
      images: [{ url: image, alt: `${p.title}, étude de cas de Thomas Leloup` }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function ProjectRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [initialData, { project, dbOk }] = await Promise.all([getData(), getProject(id)]);
  // Vrai 404 pour un projet inexistant (sauf si la base est injoignable)
  if (!project && dbOk) notFound();

  const creativeWorkJsonLd = project
    ? {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: project.title,
        headline: project.subtitle || project.title,
        abstract: project.context || undefined,
        url: `${BASE}/projets/${project.id}`,
        genre: project.category || undefined,
        dateCreated: project.year || undefined,
        creator: { '@type': 'Person', name: 'Thomas Leloup', url: BASE },
        about: project.client ? `Client : ${project.client}` : undefined,
      }
    : null;

  return (
    <>
      {creativeWorkJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(creativeWorkJsonLd) }}
        />
      )}
      <ClientPage initialData={initialData} initialView="project" initialProjectId={id} />
    </>
  );
}
