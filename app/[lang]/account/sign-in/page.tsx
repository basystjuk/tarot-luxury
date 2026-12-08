/**
 * Sign-in page (owner 2026-12-07): Telegram, Google, or email with a code.
 *
 * Server part: which ways work now (lib/auth/sign-in-methods.ts), where to go
 * afterwards (`?next=`, only a path on this site), and why the person is back
 * here (`?err=` from the callback). The page itself: ./_client.tsx.
 *
 * There is no separate sign-up: the first sign-in creates the account, by
 * any of the three ways.
 */

import type { Metadata } from "next";
import { safeNextPath } from "@/lib/safe-redirect";
import { availableSignInMethods } from "@/lib/auth/sign-in-methods";
import { pageMetadata } from "@/lib/seo/page-meta";
import { SignInClient, type SignInError } from "./_client";
import { SIGN_IN_TEXTS } from "./_texts";

const langOf = (raw: string) => (raw === "ru" || raw === "en" ? raw : "uk");

/** Its own title (it showed the home page's), and kept out of search: nothing to find there. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  const t = SIGN_IN_TEXTS[lang];
  return pageMetadata({ lang, path: "/account/sign-in", title: t.meta_title, description: t.meta_desc, index: false });
}

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const lang = langOf((await params).lang);
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : null, `/${lang}/account`);
  const error: SignInError | null = query.err === "exchange" ? "link" : query.err === "oauth" ? "oauth" : null;
  const methods = await availableSignInMethods();

  return <SignInClient lang={lang} next={next} methods={methods} initialError={error} />;
}
