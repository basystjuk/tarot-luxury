import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { type Language, getTranslation } from '@/lib/i18n/translations';
import { pageMetadata } from '@/lib/seo/page-meta';
import FaqSchema from '@/components/seo/FaqSchema';
import { getPublicFaq } from '@/lib/public-content';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

const VALID_LANGS = ['uk', 'ru', 'en'] as const;
const SITE_URL = 'https://ellen-soul.com';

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
    path: '/faq',
    title: getTranslation(lang, 'meta.faq.title'),
    description: getTranslation(lang, 'meta.faq.desc'),
  });
}

export default async function FaqLayout({
  children, params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = (VALID_LANGS.includes(rawLang as Language) ? rawLang : 'uk') as 'uk' | 'ru' | 'en';
  const home = lang === 'ru' ? 'Главная' : lang === 'en' ? 'Home' : 'Головна';
  const faq = lang === 'ru' ? 'Вопросы и ответы' : lang === 'en' ? 'FAQ' : 'Питання та відповіді';
  // Same FAQ the page shows (admin-edited), so the markup never diverges
  // from visible content.
  const faqs = await getPublicFaq(lang);
  return (
    <>
      <FaqSchema faqs={faqs} />
      <Breadcrumbs items={[
        { name: home, url: `${SITE_URL}/${lang}` },
        { name: faq, url: `${SITE_URL}/${lang}/faq` },
      ]} />
      {children}
    </>
  );
}
