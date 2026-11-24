/**
 * Published pages. Unpublished drafts are visible only to the workspace that owns them (?preview=1).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRepos } from "@/db";
import { mergeBrand } from "@/agent/brand";
import { currentWorkspace } from "@/lib/workspaceCookie";
import { PageRenderer } from "@/templates/PageRenderer";

// Published pages render fully on the server (complete HTML for SEO and link previews), so blocking is intended.
export const instant = false;

async function load(slug: string, preview: boolean) {
  const repos = getRepos();
  const page = await repos.pages.getBySlug(slug);
  if (!page) return null;
  if (!page.publishedAt) {
    const owner = preview && (await currentWorkspace(repos))?.id === page.workspaceId;
    if (!owner) return null;
  }
  const brand = (await repos.brands.get(page.workspaceId)) ?? mergeBrand(null, {}, {});
  return { page, brand };
}

export async function generateMetadata(props: PageProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const page = await getRepos().pages.getBySlug(slug);
  if (!page) return { title: "Not found", robots: { index: false } };
  if (!page.publishedAt) return { title: "Draft preview", robots: { index: false } };
  const brand = await getRepos().brands.get(page.workspaceId);
  return { title: brand?.businessName ?? "Made with Ploy", description: brand?.oneLiner };
}

export default async function PublishedPage(props: PageProps<"/s/[slug]">) {
  const { slug } = await props.params;
  const { preview } = await props.searchParams;
  const data = await load(slug, preview === "1");
  if (!data) notFound();
  return <PageRenderer content={data.page.content} brand={data.brand} draft={!data.page.publishedAt} />;
}
