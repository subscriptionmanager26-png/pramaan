import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeskNoteView } from "@/components/news/DeskNoteView";
import { JsonLd } from "@/components/seo/JsonLd";
import { Page } from "@/components/shell/Page";
import { getDeskNote, listDeskSidebarNews } from "@/lib/desk/notes";
import { newsArticleJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

// Build no note pages up front (there are 1,000+ and each deploy re-rendered them all).
// Each page renders on its first visit, then stays cached until that note is published again
// (the "more from the desk" sidebar refreshes weekly).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const note = await getDeskNote(slug);
  if (!note) return { title: "News" };
  const path = `/news/${slug}`;
  return pageMetadata({
    path,
    title: note.title,
    description: note.summary,
    openGraph: {
      type: "article",
      publishedTime: note.publishedAt,
      images: note.image ? [note.image] : undefined,
    },
  });
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const note = await getDeskNote(slug);
  if (!note) notFound();

  const latest = await listDeskSidebarNews(5);
  const otherNotes = latest
    .filter((a) => a.slug !== note.slug)
    .slice(0, 4)
    .map((a) => ({
      slug: a.slug,
      title: a.headline,
      summary: a.summary,
      companyOrSector: a.companyOrSector ?? "",
    }));

  const path = `/news/${note.slug}`;

  return (
    <Page width="content">
      <JsonLd
        data={newsArticleJsonLd({
          headline: note.title,
          description: note.summary,
          path,
          datePublished: note.publishedAt,
          image: note.image,
        })}
      />
      <DeskNoteView note={note} otherNotes={otherNotes} />
    </Page>
  );
}
