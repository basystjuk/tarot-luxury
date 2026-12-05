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
 */

import { unstable_cache } from "next/cache";
import { contentDefaults } from "./content-defaults";
import { getContentStore, parseContentDocument, withoutPrivateKeys } from "./content-store";
import { DEFAULT_TOOLS_ENABLED, toolsOrder } from "./tools-config";

export const CONTENT_CACHE_TAG = "site-content";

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
