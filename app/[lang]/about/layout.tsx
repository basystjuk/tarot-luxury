import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { type Language, getTranslation } from '@/lib/i18n/translations';
import { pageMetadata } from '@/lib/seo/page-meta';

const VALID_LANGS = ['uk', 'ru', 'en'] as const;

export function generateStaticParams() {
  return VALID_LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang: Language = VALID_LANGS.includes(rawLang as Language) ? (rawLang as Language) : 'uk';

  return pageMetadata({
    lang,
    path: '/about',
    title: getTranslation(lang, 'meta.about.title'),
    description: getTranslation(lang, 'meta.about.desc'),
  });
}

export default function AboutLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
