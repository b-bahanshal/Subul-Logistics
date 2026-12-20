import { useState } from 'react';
import Header from './components/Header';
import HeroBanner from './components/HeroBanner';
import ServicesSection from './components/ServicesSection';
import MethodologySection from './components/MethodologySection';
import CostCalculator, { type EstimateTransferPayload } from './components/CostCalculator';
import RfqSection from './components/RfqSection';
import Footer from './components/Footer';
import LoginModal from './components/LoginModal';
import ClientPortalModal from './components/ClientPortalModal';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import type { CurrencyCode } from './data/subulData';

function SubulAppShell() {
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [estimateNote, setEstimateNote] = useState('');
  const [estimateBudget, setEstimateBudget] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalRefreshToken, setPortalRefreshToken] = useState(0);

  const handleToggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleClearServices = () => {
    setSelectedServiceIds([]);
  };

  const scrollToRfq = () => {
    const el = document.getElementById('rfq');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyEstimate = (payload: EstimateTransferPayload) => {
    setEstimateNote(payload.summaryText);
    setEstimateBudget(payload.budgetDisplay);
    scrollToRfq();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#07131F] text-[#0F172A] dark:text-slate-100 transition-colors">
      <Header
        selectedCount={selectedServiceIds.length}
        onNavigateRfq={scrollToRfq}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenPortal={() => setPortalOpen(true)}
      />

      <main className="flex-1 w-full">
        <HeroBanner onNavigateRfq={scrollToRfq} />

        <ServicesSection
          selectedServiceIds={selectedServiceIds}
          onToggleService={handleToggleService}
          onNavigateRfq={scrollToRfq}
        />

        <MethodologySection />

        <CostCalculator
          currency={currency}
          onChangeCurrency={setCurrency}
          onApplyEstimate={handleApplyEstimate}
        />

        <RfqSection
          selectedServiceIds={selectedServiceIds}
          onToggleService={handleToggleService}
          onClearServices={handleClearServices}
          estimateNote={estimateNote}
          estimateBudget={estimateBudget}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenPortal={() => setPortalOpen(true)}
          onRequestSaved={() => setPortalRefreshToken((t) => t + 1)}
        />
      </main>

      <Footer />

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
