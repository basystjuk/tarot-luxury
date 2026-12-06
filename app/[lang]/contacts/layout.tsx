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
    path: '/contacts',
    title: getTranslation(lang, 'meta.contacts.title'),
    description: getTranslation(lang, 'meta.contacts.desc'),
  });
}

export default function ContactsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
