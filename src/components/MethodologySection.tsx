import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { METHODOLOGY_STEPS } from '../data/subulData';
import { METHODOLOGY_STEPS_EN } from '../data/translations';
import { usePreferences } from '../context/PreferencesContext';

interface MethodologySectionProps {
  onNavigateRfq: () => void;
}

export default function MethodologySection({ onNavigateRfq }: MethodologySectionProps) {
  const { isEn } = usePreferences();
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const steps = isEn ? METHODOLOGY_STEPS_EN : METHODOLOGY_STEPS;
  const currentStep = steps[activeStepIndex];
  const ActionArrow = isEn ? ArrowRight : ArrowLeft;

  return (
    <section
      id="methodology"
      className="w-full py-16 sm:py-24 bg-[#0B1B2B] dark:bg-[#0A1826] text-white border-y border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/15">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-[#FB923C] tracking-wide">
              {isEn ? 'Standard Operating Procedure' : 'إجراءات التشغيل القياسية'}
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {isEn
                ? 'How Subul Logistics Executes Every Mandate'
                : 'منهجية العمل في شركة سُبُل للخدمات اللوجستية'}
            </h2>
            <p className="text-[15px] text-slate-300 leading-[1.75]">
              {isEn
                ? 'Five structured stages ensuring financial transparency, verified quality compliance, and strict schedule discipline.'
                : 'خمس مراحل قياسية متسلسلة تضمن الشفافية المالية، مطابقة جودة الأصناف، والالتزام التام بالميزانية والجدول الزمني المعتمد.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onNavigateRfq}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#FB923C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isEn ? 'Request Official Quote' : 'انتقل إلى طلب عرض السعر الرسمي'}</span>
            <ActionArrow className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-5 border-t border-white/15 md:border-t-0">
          {steps.map((step, idx) => {
            const isActive = idx === activeStepIndex;
            return (
              <button
                key={step.number}
                type="button"
                onClick={() => setActiveStepIndex(idx)}
                className={`py-6 md:py-7 px-4 md:px-5 border-b md:border-b-0 ${
                  isEn ? 'text-left md:border-r last:border-r-0' : 'text-right md:border-l last:border-l-0'
                } border-white/15 transition-colors cursor-pointer ${
                  isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-2xl font-bold tabular-nums ${
                      isActive ? 'text-[#FB923C]' : 'text-slate-400'
                    }`}
                  >
                    {step.number}
                  </span>
                  <span
                    className={`h-[2px] w-8 transition-colors ${
                      isActive ? 'bg-[#C2410C]' : 'bg-white/15'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <h3
                  className={`mt-4 text-[16px] font-bold leading-snug ${
                    isActive ? 'text-white' : 'text-slate-200'
                  }`}
                >
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm text-slate-300/90 leading-[1.7]">{step.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-8 pt-6 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-[#FB923C] font-medium tabular-nums">
              {isEn
                ? `Selected Stage · ${currentStep.number} of 05`
                : `المرحلة المختارة · ${currentStep.number} من 05`}
            </div>
            <div className="text-base sm:text-lg font-bold text-white">
              {isEn
                ? `Approved Deliverable: ${currentStep.deliverable}`
                : `المخرج المعتمد: ${currentStep.deliverable}`}
            </div>
          </div>
          <div className="text-sm text-slate-300 max-w-md">{currentStep.summary}</div>
        </div>
      </div>
    </section>
  );
}
