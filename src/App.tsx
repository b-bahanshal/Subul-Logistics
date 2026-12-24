import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import Header from './components/Header';
import HeroBanner from './components/HeroBanner';
import ServicesSection from './components/ServicesSection';
import MethodologySection from './components/MethodologySection';
import CostCalculator, { type EstimateTransferPayload } from './components/CostCalculator';
import RfqPage from './components/RfqPage';
import Footer from './components/Footer';
import LoginModal from './components/LoginModal';
import ClientPortalModal from './components/ClientPortalModal';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import type { CurrencyCode } from './data/subulData';

type AppPage = 'home' | 'rfq';

function getInitialPage(): AppPage {
  if (typeof window !== 'undefined' && window.location.hash === '#rfq') {
    return 'rfq';
  }
  return 'home';
}

function SubulAppShell() {
  const { isEn } = usePreferences();
  const [currentPage, setCurrentPage] = useState<AppPage>(getInitialPage);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [estimateNote, setEstimateNote] = useState('');
  const [estimateBudget, setEstimateBudget] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalRefreshToken, setPortalRefreshToken] = useState(0);

  const scrollToSection = useCallback((sectionId?: string, behavior: ScrollBehavior = 'smooth') => {
    if (!sectionId || sectionId === 'top') {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior, block: 'start' });
    }
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash === 'rfq') {
        setCurrentPage('rfq');
        window.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        setCurrentPage('home');
        if (hash && hash !== 'top') {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => scrollToSection(hash, 'auto'));
          });
        }
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, [scrollToSection]);

  const handleToggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleClearServices = () => {
    setSelectedServiceIds([]);
  };

  const navigateToRfqPage = useCallback(() => {
    setCurrentPage('rfq');
    if (window.location.hash !== '#rfq') {
      window.history.pushState(null, '', '#rfq');
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, []);

  const navigateToHome = useCallback(
    (sectionId?: string) => {
      const wasOnRfq = currentPage === 'rfq';
      setCurrentPage('home');
      const targetHash = sectionId ? `#${sectionId}` : '#top';
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }

      if (wasOnRfq) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => scrollToSection(sectionId, 'smooth'));
        });
      } else {
        scrollToSection(sectionId, 'smooth');
      }
    },
    [currentPage, scrollToSection]
  );

  const handleApplyEstimate = (payload: EstimateTransferPayload) => {
    setEstimateNote(payload.summaryText);
    setEstimateBudget(payload.budgetDisplay);
    navigateToRfqPage();
  };

  const handleConsumeEstimate = useCallback(() => {
    setEstimateNote('');
    setEstimateBudget('');
  }, []);

  const ActionArrow = isEn ? ArrowRight : ArrowLeft;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#07131F] text-[#0F172A] dark:text-slate-100 transition-colors">
      <Header
        currentPage={currentPage}
        selectedCount={selectedServiceIds.length}
        onNavigateRfq={navigateToRfqPage}
        onNavigateHome={navigateToHome}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenPortal={() => setPortalOpen(true)}
      />

      <main key={currentPage} className="flex-1 w-full animate-subul-page-enter">
        {currentPage === 'rfq' ? (
          <RfqPage
            selectedServiceIds={selectedServiceIds}
            onToggleService={handleToggleService}
            onClearServices={handleClearServices}
            estimateNote={estimateNote}
            estimateBudget={estimateBudget}
            onConsumeEstimate={handleConsumeEstimate}
            onOpenLogin={() => setLoginOpen(true)}
            onOpenPortal={() => setPortalOpen(true)}
            onRequestSaved={() => setPortalRefreshToken((t) => t + 1)}
            onNavigateHome={navigateToHome}
          />
        ) : (
          <>
            <HeroBanner onNavigateRfq={navigateToRfqPage} onNavigateHome={navigateToHome} />

            <ServicesSection
              selectedServiceIds={selectedServiceIds}
              onToggleService={handleToggleService}
              onNavigateRfq={navigateToRfqPage}
            />

            <MethodologySection />

            <CostCalculator
              currency={currency}
              onChangeCurrency={setCurrency}
              onApplyEstimate={handleApplyEstimate}
            />

            {/* Formal Conversion Band directing to Dedicated RFQ Page */}
            <section className="w-full py-14 sm:py-16 bg-[#FFF7ED] dark:bg-[#17110C] border-b border-[#FED7AA] dark:border-[#7C2D12]/60 transition-colors">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-2xl space-y-2">
                  <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] tracking-wide flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Dedicated Quotation Portal' : 'صفحة طلب عرض السعر الرسمية'}</span>
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1B2B] dark:text-white tracking-tight">
                    {isEn
                      ? 'Ready to Request an Official Quotation?'
                      : 'هل أنت جاهز لإصدار طلب عرض سعر رسمي؟'}
                  </h2>
                  <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-[1.7]">
                    {isEn
                      ? 'Open our dedicated RFQ page to submit selected services, technical specifications, and receive an official reference code.'
                      : 'انتقل إلى الصفحة المخصصة لطلب عرض السعر لإرسال الخدمات المختارة والمواصفات الفنية والحصول على رقم مرجعي رسمي.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={navigateToRfqPage}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
                >
                  <span>
                    {isEn ? 'Open Quote Request Page' : 'الانتقال إلى صفحة طلب عرض السعر'}
                  </span>
                  {selectedServiceIds.length > 0 && (
                    <span className="tabular-nums text-white/90">
                      ({selectedServiceIds.length})
                    </span>
                  )}
                  <ActionArrow className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer onNavigateHome={navigateToHome} onNavigateRfq={navigateToRfqPage} />

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => setPortalOpen(true)}
      />

      <ClientPortalModal
        isOpen={portalOpen}
        onClose={() => setPortalOpen(false)}
        refreshToken={portalRefreshToken}
      />
    </div>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <SubulAppShell />
      </AuthProvider>
    </PreferencesProvider>
  );
}
