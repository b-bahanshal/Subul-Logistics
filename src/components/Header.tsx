import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { MARQUEE_ANNOUNCEMENTS } from '../data/subulData';
import { localizeCompany, MARQUEE_EN } from '../data/translations';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface HeaderProps {
  selectedCount: number;
  onNavigateRfq: () => void;
  onOpenLogin: () => void;
  onOpenPortal: () => void;
}

export default function Header({
  selectedCount,
  onNavigateRfq,
  onOpenLogin,
  onOpenPortal,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user } = useAuth();
  const { lang, isDark, isEn, toggleTheme, toggleLang } = usePreferences();

  const company = localizeCompany(lang);
  const marqueeItems = isEn ? MARQUEE_EN : MARQUEE_ANNOUNCEMENTS;

  const navLinks = isEn
    ? [
        { href: '#services', label: 'Services' },
        { href: '#methodology', label: 'Process' },
        { href: '#calculator', label: 'Estimator' },
        { href: '#contact', label: 'Contact' },
      ]
    : [
        { href: '#services', label: 'الخدمات' },
        { href: '#methodology', label: 'منهجية العمل' },
        { href: '#calculator', label: 'الحاسبة التقديرية' },
        { href: '#contact', label: 'تواصل معنا' },
      ];

  const portalLabel = user
    ? isEn
      ? 'Client Portal'
      : 'بوابة المتابعة'
    : isEn
      ? 'Sign In'
      : 'تسجيل الدخول';

  const ctaLabel = isEn ? 'Request Quote' : 'طلب عرض سعر';

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-[#0B1B2B]/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 transition-colors">
      {/* Slim Animated Executive Banner inside Header */}
      <div
        className="marquee-container w-full h-8 bg-[#0B1B2B] dark:bg-[#07131F] text-slate-100 overflow-hidden flex items-center border-b border-[#C9A66B]/30"
        aria-label={isEn ? 'Animated announcement banner' : 'شريط الإعلانات والخدمات المتحرك'}
      >
        <div className="animate-subul-marquee items-center text-[12px] font-medium tracking-wide">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              className="flex items-center shrink-0"
              aria-hidden={dupIndex === 1}
            >
              {marqueeItems.map((text, idx) => (
                <span key={`${dupIndex}-${idx}`} className="flex items-center shrink-0">
                  <span className="px-6 whitespace-nowrap">{text}</span>
                  <span className="text-[#C9A66B] select-none shrink-0" aria-hidden="true">
                    |
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 3-Zone Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 md:gap-6">
        {/* Zone 1: Brand wordmark + emblem */}
        <a
          href="#top"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1B2B] dark:focus-visible:ring-white rounded-sm"
        >
          <span className="w-8 h-8 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/src/assets/images/subul_mark.png"
              alt={company.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </span>
          <span className="text-[15px] sm:text-[17px] font-bold text-[#0B1B2B] dark:text-white tracking-tight whitespace-nowrap shrink-0">
            {company.name}
          </span>
        </a>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          aria-label={isEn ? 'Primary navigation' : 'التنقل الرئيسي'}
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="py-1 border-b-2 border-transparent hover:border-[#B83220] hover:text-[#0B1B2B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1B2B] dark:focus-visible:ring-white rounded-sm"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={user ? onOpenPortal : onOpenLogin}
            className="py-1 border-b-2 border-transparent hover:border-[#B83220] text-[#0B1B2B] dark:text-white font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1B2B] dark:focus-visible:ring-white rounded-sm"
          >
            {portalLabel}
          </button>
        </nav>

        {/* Zone 3: Language + Theme toggles + Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            className="h-9 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={isEn ? 'Switch to Arabic' : 'Switch to English'}
          >
            {isEn ? 'عربي' : 'EN'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors shrink-0 cursor-pointer"
            aria-label={
              isDark
                ? isEn
                  ? 'Switch to light mode'
                  : 'التبديل إلى الوضع النهاري'
                : isEn
                  ? 'Switch to dark mode'
                  : 'التبديل إلى الوضع الليلي'
            }
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onNavigateRfq}
            className="hidden sm:inline-flex items-center justify-center h-9 px-4 text-xs sm:text-sm font-semibold text-white bg-[#B83220] hover:bg-[#992618] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83220] focus-visible:ring-offset-2"
          >
            <span>{ctaLabel}</span>
            {selectedCount > 0 && (
              <span className={`${isEn ? 'ml-1.5' : 'mr-1.5'} tabular-nums text-white/90`}>
                ({selectedCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 text-[#0B1B2B] dark:text-white border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label={
              mobileMenuOpen
                ? isEn
                  ? 'Close menu'
                  : 'إغلاق القائمة'
                : isEn
                  ? 'Open menu'
                  : 'فتح القائمة'
            }
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1B2B] px-4 py-4 space-y-2">
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (user) {
                  onOpenPortal();
                } else {
                  onOpenLogin();
                }
              }}
              className={`px-3 py-2.5 text-sm font-semibold text-[#0B1B2B] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer ${
                isEn ? 'text-left' : 'text-right'
              }`}
            >
              {portalLabel}
            </button>
          </nav>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateRfq();
              }}
              className="w-full inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-white bg-[#B83220] hover:bg-[#992618] rounded-md transition-colors cursor-pointer"
            >
              <span>{ctaLabel}</span>
              {selectedCount > 0 && (
                <span className={`${isEn ? 'ml-1.5' : 'mr-1.5'} tabular-nums`}>
                  ({selectedCount})
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
