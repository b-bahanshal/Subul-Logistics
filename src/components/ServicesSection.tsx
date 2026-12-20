import { useState } from 'react';
import {
  Briefcase,
  Check,
  Globe,
  Handshake,
  Plus,
  Presentation,
  QrCode,
  Ship,
  Truck,
  Warehouse,
} from 'lucide-react';
import {
  SERVICE_CATEGORIES,
  SERVICES,
  type ServiceCategory,
  type SubulService,
} from '../data/subulData';
import { SERVICE_CATEGORIES_EN, SERVICES_EN } from '../data/translations';
import { usePreferences } from '../context/PreferencesContext';

interface ServicesSectionProps {
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  onNavigateRfq: () => void;
}

function renderServiceIcon(iconKey: SubulService['iconKey']) {
  const cls = 'w-5 h-5 text-[#0B1B2B] dark:text-slate-100';
  switch (iconKey) {
    case 'briefcase':
      return <Briefcase className={cls} strokeWidth={1.6} />;
    case 'globe':
      return <Globe className={cls} strokeWidth={1.6} />;
    case 'handshake':
      return <Handshake className={cls} strokeWidth={1.6} />;
    case 'presentation':
      return <Presentation className={cls} strokeWidth={1.6} />;
    case 'ship':
      return <Ship className={cls} strokeWidth={1.6} />;
    case 'warehouse':
      return <Warehouse className={cls} strokeWidth={1.6} />;
    case 'truck':
      return <Truck className={cls} strokeWidth={1.6} />;
    case 'qr':
      return <QrCode className={cls} strokeWidth={1.6} />;
  }
}

export default function ServicesSection({
  selectedServiceIds,
  onToggleService,
  onNavigateRfq,
}: ServicesSectionProps) {
  const { isEn } = usePreferences();
  const [activeCategory, setActiveCategory] = useState<ServiceCategory>('all');

  const categories = isEn ? SERVICE_CATEGORIES_EN : SERVICE_CATEGORIES;
  const allServices = isEn ? SERVICES_EN : SERVICES;

  const filteredServices =
    activeCategory === 'all'
      ? allServices
      : allServices.filter((s) => s.category === activeCategory);

  return (
    <section
      id="services"
      className="w-full py-16 sm:py-24 bg-[#F8FAFC] dark:bg-[#07131F] transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-[#B83220] dark:text-[#F07A67] tracking-wide">
              {isEn ? 'Approved Service Portfolio' : 'دليل الخدمات المعتمدة'}
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-[#0B1B2B] dark:text-white tracking-tight">
              {isEn
                ? 'Subul Logistics & Procurement Services'
                : 'خدمات شركة سُبُل اللوجستية والمشتريات'}
            </h2>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-[1.7]">
              {isEn
                ? 'Integrated corporate, humanitarian, and individual logistics services. Select any services to add them directly to your quote request.'
                : 'منظومة خدمات رسمية للشركات والمنظمات والأفراد. اختر الخدمات المطلوبة لإضافتها مباشرةً إلى طلب عرض السعر الرسمي.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateRfq}
              className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-[#0B1B2B] dark:text-white bg-white dark:bg-[#0B1B2B] border border-slate-300 dark:border-slate-700 hover:border-[#0B1B2B] dark:hover:border-slate-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isEn ? 'Continue to Quote' : 'متابعة طلب العرض'}</span>
              <span
                className={`${isEn ? 'ml-1.5' : 'mr-1.5'} tabular-nums text-[#B83220] dark:text-[#F07A67]`}
              >
                ({selectedServiceIds.length})
              </span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2"
          role="tablist"
          aria-label={isEn ? 'Filter services by category' : 'تصفية الخدمات حسب التصنيف'}
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0B1B2B] dark:bg-[#B83220] text-white'
                    : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-[#0B1B2B] dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* 2-Column Editorial Hairline Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {filteredServices.map((service) => {
            const isSelected = selectedServiceIds.includes(service.id);
            return (
              <article
                key={service.id}
                className={`p-6 sm:p-8 flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'bg-[#FDF3F1]/60 dark:bg-[#2A1614]'
                    : 'bg-white dark:bg-[#0D1E30] hover:bg-slate-50/70 dark:hover:bg-[#11263B]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#B83220] dark:text-[#F07A67] tabular-nums">
                        {service.index}.
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{service.categoryLabel}</span>
                    </div>
                    <div className="w-10 h-10 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {renderServiceIcon(service.iconKey)}
                    </div>
                  </div>

                  <h3 className="mt-4 text-lg sm:text-xl font-bold text-[#0B1B2B] dark:text-white leading-snug">
                    {service.title}
                  </h3>

                  <p className="mt-3 text-[15px] text-slate-600 dark:text-slate-300 leading-[1.75]">
                    {service.description}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {service.metric}
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleService(service.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#0B1B2B] dark:bg-[#B83220] text-white hover:bg-[#13293F] dark:hover:bg-[#992618]'
                        : 'bg-white dark:bg-transparent text-[#0B1B2B] dark:text-slate-100 border border-slate-300 dark:border-slate-600 hover:border-[#B83220] hover:text-[#B83220] dark:hover:border-[#F07A67] dark:hover:text-[#F07A67]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{isEn ? 'Added to Quote' : 'مضافة إلى الطلب'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>{isEn ? 'Add to Quote' : 'إضافة للعرض'}</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
