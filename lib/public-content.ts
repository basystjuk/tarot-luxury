/**
 * Server-side readers of the site content document.
 *
 * - loadPublicContent(): what visitors may see — stored document merged over
 *   the built-in defaults, server-only keys removed, code-disabled tools kept
 *   off. Fail-soft: any storage problem yields the defaults.
 * - getCachedPublicContent(): the same for pages rendered on the server, cached
 *   for five minutes. Admin saves expire it via CONTENT_CACHE_TAG. If the
 *   storage fails when the copy gets old, the old copy stays in use: the
 *   defaults have every tool on.
 * - loadStoredContent(): the raw stored document (incl. AI prompts) for
 *   server code that needs private keys.
 * - publishContent(): call after every write, so pages show the new version.
 */

import { revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";
import { contentDefaults } from "./content-defaults";
import { getContentStore, parseContentDocument, waitForVersion, withoutPrivateKeys, type ContentStore } from "./content-store";
import { DEFAULT_TOOLS_ENABLED, toolsOrder } from "./tools-config";
import { DEFAULT_ORG, DEFAULT_SERVICES, lowestPrice, type OrgItem, type ServiceItem } from "./data/services";
import { faqFor, type FaqItem } from "./data/faq";

export const CONTENT_CACHE_TAG = "site-content";

/** How long a save waits for the new version to reach the CDN before it answers. */
const SAVE_WAITS_MS = 8_000;
/**
 * Vercel Blob: an overwrite reaches the CDN within 60 s (docs). The routes that
 * write the document set maxDuration = 60, and the wait after the response
 * ends inside it.
 */
const CDN_CATCHES_UP_MS = 55_000;

/**
 * Makes a newly written version of the document show on the pages, and says
 * whether they show it already.
 *
 * Right after an overwrite the Blob CDN can still serve the old copy for up to
 * a minute, and the pages keep what they read for five minutes. Expiring the
 * cache at once let a page re-read the old copy, so switched-off snow kept
 * falling for minutes (2026-12-05). So the cache expires once the CDN serves
 * the new version: the save waits a few seconds for that. When the CDN takes
 * longer, the cache expires now and once more, after the response, as soon as
 * the new version arrives.
 */
export async function publishContent(store: ContentStore, version: string): Promise<boolean> {
  const writtenAt = Date.now();
  const live = await waitForVersion(store, version, writtenAt + SAVE_WAITS_MS);
  revalidateTag(CONTENT_CACHE_TAG, { expire: 0 });
  if (!live) {
    after(async () => {
      if (await waitForVersion(store, version, writtenAt + CDN_CATCHES_UP_MS)) {
        revalidateTag(CONTENT_CACHE_TAG, { expire: 0 });
      } else {
        console.error("[content] the CDN still serves an old copy a minute after the save");
      }
    });
  }
  return live;
}

type PublicContent = ReturnType<typeof contentDefaults> & Record<string, unknown>;

export async function loadStoredContent(): Promise<Record<string, unknown> | null> {
  const store = getContentStore();
  if (!store) return null;
  const current = await store.read();
  return current ? parseContentDocument(current.text) : null;
}

/** Throws when the storage does not answer. */
async function readPublicContent(): Promise<PublicContent> {
  const stored = await loadStoredContent();
  if (!stored) return contentDefaults();
  const data = withoutPrivateKeys(stored);
  // Merge tools_enabled so newly added tool IDs always have a default.
  // Stored values normally win — but tools switched off in code
  // (DEFAULT_TOOLS_ENABLED === false) stay off, even if a stale stored entry
  // says otherwise: the safety net for tools that mustn't surface publicly.
  const storedTools = (data.tools_enabled ?? {}) as Partial<typeof DEFAULT_TOOLS_ENABLED>;
  const toolsEnabled = { ...DEFAULT_TOOLS_ENABLED, ...storedTools };
  for (const [id, defaultOn] of Object.entries(DEFAULT_TOOLS_ENABLED)) {
    if (defaultOn === false) toolsEnabled[id as keyof typeof DEFAULT_TOOLS_ENABLED] = false;
  }
  return {
    ...contentDefaults(),
    ...data,
    tools_enabled: toolsEnabled,
    tools_order: toolsOrder(data.tools_order),
  } as PublicContent;
}

/**
 * Visitors still get the defaults, but this must show up in the logs: a silent
 * fallback hid a broken read for seven weeks (RETROSPECTIVE).
 */
function defaultsAfter(err: unknown): PublicContent {
  console.error("[content] stored content unreadable, serving code defaults:", err);
  return contentDefaults();
}

export const loadPublicContent = (): Promise<PublicContent> => readPublicContent().catch(defaultsAfter);

// The error is caught outside the cache, so the defaults never get into it.
const cachedPublicContent = unstable_cache(readPublicContent, ["public-site-content"], {
  revalidate: 300,
  tags: [CONTENT_CACHE_TAG],
});

export const getCachedPublicContent = (): Promise<PublicContent> => cachedPublicContent().catch(defaultsAfter);

/** Services as edited in the admin (what /services shows); the code list is only a fallback. */
export async function getPublicServices(): Promise<ServiceItem[]> {
  const stored = (await getCachedPublicContent()).services as ServiceItem[] | undefined;
  return Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_SERVICES;
}

/** The practical notes under the services (payment, urgent answer, extension) as edited in the admin. */
export async function getPublicOrg(): Promise<OrgItem[]> {
  const stored = (await getCachedPublicContent()).org as OrgItem[] | undefined;
  return Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_ORG;
}

/** "From $X" in search descriptions: the cheapest admin price, as the visitor sees it. */
export async function getLowestServicePrice(): Promise<string> {
  return lowestPrice(await getPublicServices()) ?? lowestPrice(DEFAULT_SERVICES) ?? "";
}

/** The FAQ as edited in the admin, in one language; the code list if it has none. */
export async function getPublicFaq(lang: "uk" | "ru" | "en"): Promise<FaqItem[]> {
  const stored = (await getCachedPublicContent())[`faq_${lang}`] as FaqItem[] | undefined;
  return Array.isArray(stored) && stored.length > 0 ? stored : faqFor(lang);
}
