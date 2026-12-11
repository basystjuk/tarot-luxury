"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from '@/hooks/useLanguage';
import { useModal } from '@/contexts/ModalContext';
import SnowSwitch from '@/components/snow/SnowSwitch';
import { Garland, type GarlandLook } from '@/components/snow/WinterDecor';
import { AccountButton, AccountMenuLink } from './AccountButton';
import LogoName from './LogoName';
import type { SnowAmount } from '@/lib/snow';
import type { LogoConfig } from '@/lib/newyear';

export default function Header({ snow, decor, festive, garland, logo }: {
  snow: SnowAmount | null;
  decor: boolean;
  festive: boolean;
  garland: GarlandLook;
  logo: LogoConfig;
}) {
  const { t, language, setLanguage } = useLanguage();
  const { openBooking } = useModal();
  const pathname = usePathname();

  // Порядок: Головна - Про мене - Щоденник таролога - Soul Studio - Послуги - Підказки - Контакти
  const navLinks = [
    { href: `/${language}`,          label: t('nav.home') },
    { href: `/${language}/about`,    label: t('nav.about') },
    { href: `/${language}/blog`,     label: t('nav.blog') },
    { href: `/${language}/studio`,   label: t('nav.studio') },
    { href: `/${language}/services`, label: t('nav.services') },
    { href: `/${language}/faq`,      label: language === 'ru' ? 'Подсказки' : language === 'en' ? 'Tips' : 'Підказки' },
    { href: `/${language}/contacts`, label: t('nav.contacts') },
  ];

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Scroll-based section tracking (home page only)
  const [activeSection, setActiveSection] = useState<string>('');
  const isHome = pathname === `/${language}` || pathname === `/${language}/`;

  useEffect(() => {
    if (!isHome) { setActiveSection(''); return; }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const section = (entry.target as HTMLElement).dataset.navSection;
            if (section) setActiveSection(section);
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px' }
    );
    const timer = setTimeout(() => {
      document.querySelectorAll('[data-nav-section]').forEach(el => observer.observe(el));
    }, 150);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [pathname, language, isHome]);

  // Determine if a nav link is active
  const isActive = (href: string): boolean => {
    if (isHome) {
      const sectionHref: Record<string, string> = {
        studio:   `/${language}/studio`,
        services: `/${language}/services`,
        faq:      `/${language}/faq`,
      };
      if (activeSection && sectionHref[activeSection] === href) return true;
      if (!activeSection || activeSection === 'hero') {
        return href === `/${language}` || href === `/${language}/`;
      }
      return false;
    }
    if (href === `/${language}` || href === `/${language}/`) {
      return pathname === `/${language}` || pathname === `/${language}/`;
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  // The admin panel has its own header (save status, logout); the fixed public
  // nav would cover it.
  if (pathname?.startsWith("/admin")) return null;

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
          scrolled
            ? "bg-[#FDFBF7]/92 backdrop-blur-md shadow-[0_1px_24px_rgba(0,0,0,0.06)] border-b border-[rgba(196,169,122,0.15)]"
            : "bg-transparent"
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between h-20">
          {/* Logo */}
          <Link href={`/${language}`} className="flex shrink-0 flex-col items-center whitespace-nowrap leading-none group">
            <LogoName
              logo={logo}
              className="text-2xl tracking-wide text-[#1C1512] transition-colors group-hover:text-[#B8883A] group-hover:[--sheen-base:#B8883A]"
              style={{ fontFamily: "var(--font-cormorant, 'Cormorant Garamond')", fontWeight: 400 }}
              starClassName="-right-3 -top-1.5 size-[11px]"
            />
            <span
              className="text-[10px] tracking-[0.18em] uppercase text-[#7A6A58] mt-0.5"
              style={{ fontFamily: "var(--font-jost, 'Jost')", fontWeight: 400 }}
            >
              {t('header.logo.subtitle')}
            </span>
          </Link>

          {/* Desktop Nav */}
          {/* From xl only: at 1024–1279 seven links in uk/ru squeezed the logo onto two lines (W37). */}
          <nav className="hidden xl:flex items-center gap-7">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors tracking-wide relative",
                  isActive(link.href)
                    ? "text-[#B8883A] after:absolute after:-bottom-1 after:left-0 after:right-0 after:h-px after:bg-[#D4A853]/60"
                    : "text-[#5C4530] hover:text-[#B8883A]"
                )}
                style={{ fontFamily: "var(--font-jost, 'Jost')" }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Language Switcher + CTA + Hamburger (tighter on phones: the booking button and the logo share 320px) */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Language switcher — desktop */}
            <div className="hidden lg:flex items-center gap-0 text-xs tracking-widest font-light select-none">
              {(['uk', 'ru', 'en'] as const).map((lang, i, arr) => (
                <React.Fragment key={lang}>
                  <button
                    onClick={() => setLanguage(lang)}
                    className={`px-1.5 py-0.5 transition-colors duration-200 ${
                      language === lang ? 'text-[#B8883A] font-semibold' : 'text-[#7A6A58] hover:text-[#1C1512]'
                    }`}
                  >
                    {lang === 'uk' ? 'ua' : lang}
                  </button>
                  {i < arr.length - 1 && <span className="text-[#C4A97A]/50">|</span>}
                </React.Fragment>
              ))}
            </div>
            <SnowSwitch
              scheduled={snow}
              festive={festive}
              className="hidden lg:inline-flex -mx-2 p-2 text-[#B8883A] hover:text-[#1C1512] aria-[pressed=false]:text-[#7A6A58]"
            />
            {/* The cabinet: in the bar from `sm` up; on phones it is the first
                line of the menu, and the bar keeps the booking button (owner,
                2026-12-05). */}
            <AccountButton className="hidden sm:inline-flex" />
            {/* Smaller on phones, smallest below 360px, so it stays clear of the
                logo. Separate width ranges: two overlapping max-width variants
                would leave the order of the CSS to decide. The `!` is needed while
                .btn-primary sits outside the Tailwind layers (BACKLOG D10). */}
            <button onClick={() => openBooking()} className="btn-primary max-[360px]:px-3! max-[360px]:text-xs! min-[360px]:max-sm:px-4! min-[360px]:max-sm:text-[13px]!">
              {t('header.cta')}
            </button>
            <button
              onClick={() => setMenuOpen(true)}
              className="xl:hidden -mr-2 sm:mr-0 p-2 text-[#1C1512] hover:text-[#B8883A] transition-colors"
              aria-label={t('header.menu.open')}
            >
              <Menu size={24} />
            </button>
          </div>
        </div>
      </header>
      <Garland scheduled={snow} decor={decor} look={garland} />

      {/* Mobile Overlay */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-[#1C1512]"
          >
            <div className="flex flex-col min-h-full px-8 py-10">
              {/* Close */}
              <div className="flex justify-between items-center mb-8">
                <span
                  className="text-2xl text-white/90 tracking-wide"
                  style={{ fontFamily: "var(--font-cormorant, 'Cormorant Garamond')" }}
                >
                  Ellen Soul
                </span>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-2 text-white/70 hover:text-[#D4A853] transition-colors"
                  aria-label={t('header.menu.close')}
                >
                  <X size={28} />
                </button>
              </div>

              {/* The cabinet first: on phones this menu is the way in */}
              <div className="mb-6">
                <AccountMenuLink onNavigate={() => setMenuOpen(false)} />
              </div>

              {/* Links */}
              <nav className="flex flex-col gap-2 flex-1">
                {navLinks.map((link, i) => (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.06, ease: [0.19, 1, 0.22, 1] }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        "block py-4 border-b border-white/10 text-3xl transition-colors",
                        isActive(link.href) ? "text-[#D4A853]" : "text-white/80 hover:text-[#D4A853]"
                      )}
                      style={{ fontFamily: "var(--font-cormorant, 'Cormorant Garamond')", fontWeight: 300 }}
                    >
                      {link.label}
                    </Link>
                  </motion.div>
                ))}

                {/* Language Switcher — завжди латиницею */}
                <div className="flex items-center gap-0 ml-4 mt-3 text-xs tracking-widest font-light select-none">
                  {(['uk', 'ru', 'en'] as const).map((lang, i, arr) => (
                    <React.Fragment key={lang}>
                      <button
                        onClick={() => { setLanguage(lang); setMenuOpen(false); }}
                        className={`px-1.5 py-0.5 transition-colors duration-200 ${
                          language === lang ? 'text-[#C9A96E] font-semibold' : 'text-white/50 hover:text-white/80'
                        }`}
                      >
                        {lang === 'uk' ? 'ua' : lang}
                      </button>
                      {i < arr.length - 1 && <span className="text-white/30">|</span>}
                    </React.Fragment>
                  ))}
                  <SnowSwitch
                    scheduled={snow}
                    festive={festive}
                    menu
                    onSwitch={() => setMenuOpen(false)}
                    className="ml-auto inline-flex min-h-11 gap-2 pl-4 text-[#C9A96E] hover:text-white/80 aria-[pressed=false]:text-white/50"
                  />
                </div>
              </nav>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
                className="pt-8"
              >
                <button
                  onClick={() => { openBooking(); setMenuOpen(false); }}
                  className="btn-primary w-full text-center"
                >
                  {language === 'ru' ? 'Записаться на консультацию' : language === 'en' ? 'Book a consultation' : 'Записатись на консультацію'}
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
