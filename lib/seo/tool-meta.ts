import type { Metadata } from "next";
import { getTranslation } from "@/lib/i18n/translations";
import { getCachedPublicContent } from "@/lib/public-content";
import type { ToolId } from "@/lib/tools-config";
import { asLang, pageMetadata } from "./page-meta";

/**
 * Search side of the Soul Studio tools (BACKLOG R4, 2026-12-06).
 *
 * A tool switched off in the admin shows «Скоро» to visitors. Such a page
 * stays out of search (noindex) and out of the sitemap; once the admin turns
 * the tool on, both follow by themselves. Until R4 the sitemap listed every
 * tool and the pages could be indexed, so search engines found «coming soon»
 * stubs.
 */

/** Out of search whatever the admin says: owner's decision (18+, 2026-12-01). */
export const NOINDEX_TOOLS: ReadonlySet<ToolId> = new Set<ToolId>(["banana-tarot"]);

/** Whether the tool is on in the admin: the same cached read the pages use. */
export async function toolIsOn(id: ToolId): Promise<boolean> {
  const content = await getCachedPublicContent();
  const enabled = (content.tools_enabled ?? {}) as Partial<Record<ToolId, boolean>>;
  return enabled[id] !== false;
}

/** The tools whose pages search engines should index now. */
export async function indexableTools(ids: readonly ToolId[]): Promise<ToolId[]> {
  const on = await Promise.all(ids.map(toolIsOn));
  return ids.filter((id, i) => on[i] && !NOINDEX_TOOLS.has(id));
}

/** Title, description, canonical, languages and social preview of a tool page. */
export async function toolMetadata(id: ToolId, rawLang: string): Promise<Metadata> {
  const lang = asLang(rawLang);
  return pageMetadata({
    lang,
    path: `/studio/${id}`,
    title: getTranslation(lang, `meta.tool.${id}.title`),
    description: getTranslation(lang, `meta.tool.${id}.desc`),
    index: (await toolIsOn(id)) && !NOINDEX_TOOLS.has(id),
  });
}
