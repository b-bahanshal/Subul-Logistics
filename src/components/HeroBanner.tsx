import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { HERO_SLIDES, PERFORMANCE_METRICS } from '../data/subulData';
import { HERO_SLIDES_EN, PERFORMANCE_METRICS_EN } from '../data/translations';
import { usePreferences } from '../context/PreferencesContext';
import subulHeroPortImg from '../assets/images/subul_hero_port.jpg';

interface HeroBannerProps {
  onNavigateRfq: () => void;
  onNavigateHome: (sectionId?: string) => void;
}

export default function HeroBanner({ onNavigateRfq, onNavigateHome }: HeroBannerProps) {
  const { isEn } = usePreferences();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slides = isEn ? HERO_SLIDES_EN : HERO_SLIDES;
  const metrics = isEn ? PERFORMANCE_METRICS_EN : PERFORMANCE_METRICS;

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  const currentSlide = slides[activeIndex % slides.length];
  const ActionArrow = isEn ? ArrowRight : ArrowLeft;

  const handleNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);
  const handlePrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);

  return (
    <section id="top" className="w-full">
      <div
        className="relative w-full overflow-hidden bg-[#07131F] min-h-[460px] sm:min-h-[520px] lg:min-h-[560px] flex flex-col justify-between"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <img
          src={subulHeroPortImg}
          alt={
            isEn
              ? 'Subul Logistics port and warehouse operations hub'
              : 'مركز شركة سُبُل للخدمات اللوجستية وميناء ومستودعات الإمداد'
          }
          className={`absolute inset-0 w-full h-full object-cover object-center opacity-55 ${
            isPaused ? '' : 'animate-subul-kenburns'
          }`}
        />

        <div
          className={`absolute inset-0 ${
            isEn
              ? 'bg-gradient-to-r from-[#07131F]/95 via-[#0B1B2B]/80 to-[#0B1B2B]/45'
              : 'bg-gradient-to-l from-[#07131F]/95 via-[#0B1B2B]/80 to-[#0B1B2B]/45'
          }`}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07131F]/80 via-transparent to-[#07131F]/35"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-10 flex-1 flex flex-col justify-center">
          <div
            key={`${currentSlide.id}-${isEn ? 'en' : 'ar'}`}
            className="max-w-3xl space-y-5 animate-subul-slide-fade"
          >
            <p className="text-xs sm:text-sm font-semibold text-[#FB923C] tracking-wide">
              {currentSlide.eyebrow}
              {!isEn && (
                <>
                  <span className="mx-2 text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-300">Subul Logistics Company</span>
                </>
              )}
            </p>

            <h1 className="text-[clamp(1.9rem,4vw,3.35rem)] font-bold text-white leading-[1.22] tracking-tight">
              {currentSlide.title}
            </h1>

            <p className="text-[15px] sm:text-[17px] text-slate-200 leading-[1.75] max-w-2xl">
              {currentSlide.subtitle}
            </p>

            <p className="text-sm text-slate-300/95 font-medium pt-1">
              {currentSlide.highlight}
            </p>

            <div className="pt-4 flex flex-wrap items-center gap-3 sm:gap-4">
              {currentSlide.targetHref === '#rfq' ? (
                <button
                  type="button"
                  onClick={onNavigateRfq}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  <ActionArrow className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <a
                  href={currentSlide.targetHref}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateHome(currentSlide.targetHref.replace(/^#/, ''));
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  <ActionArrow className="w-4 h-4" aria-hidden="true" />
                </a>
              )}

              <a
                href="#services"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateHome('services');
                }}
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-white border border-white/30 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'Browse All Services' : 'تصفح كافة الخدمات'}
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Banner Controls Rail */}
        <div className="relative z-10 w-full border-t border-white/15 bg-[#07131F]/65 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 sm:gap-5 overflow-x-auto max-w-full">
              {slides.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`group flex items-center gap-2 py-1 text-xs sm:text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className={`tabular-nums ${isActive ? 'text-[#FB923C]' : 'text-slate-500'}`}>
                      0{idx + 1}
                    </span>
                    <span className="hidden sm:inline">{slide.eyebrow}</span>
                    <span
                      className={`block h-[2px] w-6 sm:w-8 transition-colors ${
                        isActive ? 'bg-[#C2410C]' : 'bg-white/20 group-hover:bg-white/40'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                className="w-8 h-8 inline-flex items-center justify-center text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                aria-label={isEn ? 'Previous slide' : 'الشريحة السابقة'}
              >
                {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((prev) => !prev)}
                className="w-8 h-8 inline-flex items-center justify-center text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                aria-label={
                  isPaused
                    ? isEn
                      ? 'Resume slideshow'
                      : 'تشغيل العرض المتحرك'
                    : isEn
                      ? 'Pause slideshow'
                      : 'إيقاف العرض المتحرك'
                }
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="w-8 h-8 inline-flex items-center justify-center text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                aria-label={isEn ? 'Next slide' : 'الشريحة التالية'}
              >
                {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Institutional 4-Column Performance Strip directly below Hero */}
      <div className="w-full bg-white dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x ${
              isEn ? '' : 'lg:divide-x-reverse'
            } divide-slate-200 dark:divide-slate-800`}
          >
            {metrics.map((item) => (
              <div key={item.label} className="py-7 sm:py-8 px-4 sm:px-6">
                <div className="text-2xl sm:text-3xl font-bold text-[#0B1B2B] dark:text-white tabular-nums tracking-tight">
                  {item.value}
                </div>
                <div className="mt-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {item.label}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {item.context}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
