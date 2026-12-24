import { ArrowLeft, ArrowRight, Calculator, FileText } from 'lucide-react';
import RfqSection from './RfqSection';
import { usePreferences } from '../context/PreferencesContext';

interface RfqPageProps {
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  onClearServices: () => void;
  estimateNote: string;
  estimateBudget: string;
  onConsumeEstimate?: () => void;
  onOpenLogin: () => void;
  onOpenPortal: () => void;
  onRequestSaved: () => void;
  onNavigateHome: (sectionId?: string) => void;
}

export default function RfqPage({
  selectedServiceIds,
  onToggleService,
  onClearServices,
  estimateNote,
  estimateBudget,
  onConsumeEstimate,
  onOpenLogin,
  onOpenPortal,
  onRequestSaved,
  onNavigateHome,
}: RfqPageProps) {
  const { isEn } = usePreferences();
  const BackArrow = isEn ? ArrowLeft : ArrowRight;

  return (
    <div id="rfq-page" className="w-full min-h-[calc(100vh-160px)] bg-[#F8FAFC] dark:bg-[#07131F] transition-colors">
      {/* Formal Executive Page Header */}
      <section className="w-full bg-[#0B1B2B] dark:bg-[#091522] text-white border-b-2 border-[#C2410C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <nav
                className="flex items-center gap-2 text-xs text-slate-300"
                aria-label={isEn ? 'Breadcrumb' : 'مسار التنقل'}
              >
                <button
                  type="button"
                  onClick={() => onNavigateHome()}
                  className="hover:text-[#FB923C] transition-colors cursor-pointer"
                >
                  {isEn ? 'Home' : 'الرئيسية'}
                </button>
                <span className="text-slate-500" aria-hidden="true">
                  /
                </span>
                <span className="text-[#FB923C] font-medium">
                  {isEn ? 'Request Official Quote (RFQ)' : 'طلب عرض سعر رسمي (RFQ)'}
                </span>
              </nav>

              <p className="text-xs font-semibold text-[#FB923C] tracking-wide flex items-center gap-2 pt-1">
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Dedicated Procurement Desk' : 'مكتب المشتريات وعروض الأسعار'}</span>
              </p>

              <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
                {isEn
                  ? 'Request a Supply or Logistics Quotation (RFQ)'
                  : 'طلب عرض سعر توريد أو خدمة لوجستية (RFQ)'}
              </h1>

              <p className="text-[15px] text-slate-300 leading-[1.75] max-w-2xl">
                {isEn
                  ? 'Complete the formal quotation request below with your required services, delivery location, and specifications so our team can issue a detailed technical and commercial offer.'
                  : 'أكمل نموذج طلب عرض السعر الرسمي أدناه موضحاً الخدمات المطلوبة، موقع التسليم، والمواصفات الفنية ليقوم فريق شركة سُبُل بإعداد عرض فني ومالي معتمد.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateHome('calculator')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white border border-white/25 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calculator className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
                <span>{isEn ? 'Cost Estimator' : 'حاسبة التكاليف'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateHome()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BackArrow className="w-4 h-4" aria-hidden="true" />
                <span>{isEn ? 'Back to Home' : 'العودة للرئيسية'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated RFQ Form & Preview */}
      <RfqSection
        hideHeader
        selectedServiceIds={selectedServiceIds}
        onToggleService={onToggleService}
        onClearServices={onClearServices}
        estimateNote={estimateNote}
        estimateBudget={estimateBudget}
        onConsumeEstimate={onConsumeEstimate}
        onOpenLogin={onOpenLogin}
        onOpenPortal={onOpenPortal}
        onRequestSaved={onRequestSaved}
      />
    </div>
  );
}
