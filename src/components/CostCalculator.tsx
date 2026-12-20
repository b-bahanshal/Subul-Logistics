import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  CURRENCY_CONFIG,
  OPERATION_OPTIONS,
  ROUTE_OPTIONS,
  type CurrencyCode,
} from '../data/subulData';
import { OPERATION_OPTIONS_EN, ROUTE_OPTIONS_EN } from '../data/translations';
import { usePreferences } from '../context/PreferencesContext';

export interface EstimateTransferPayload {
  summaryText: string;
  budgetDisplay: string;
}

interface CostCalculatorProps {
  currency: CurrencyCode;
  onChangeCurrency: (code: CurrencyCode) => void;
  onApplyEstimate: (payload: EstimateTransferPayload) => void;
}

function formatMoney(amountUsd: number, currency: CurrencyCode, isEn: boolean): string {
  const cfg = CURRENCY_CONFIG[currency];
  const converted = Math.round(amountUsd * cfg.rateFromUsd);
  const formatted = new Intl.NumberFormat('en-US').format(converted);
  if (currency === 'USD') return `$${formatted}`;
  const sym = isEn ? currency : cfg.symbol;
  return `${formatted} ${sym}`;
}

export default function CostCalculator({
  currency,
  onChangeCurrency,
  onApplyEstimate,
}: CostCalculatorProps) {
  const { isEn } = usePreferences();
  const [operationId, setOperationId] = useState(OPERATION_OPTIONS[0].id);
  const [routeId, setRouteId] = useState(ROUTE_OPTIONS[0].id);
  const [weightKg, setWeightKg] = useState(500);
  const [volumeCbm, setVolumeCbm] = useState(2);
  const [storageDays, setStorageDays] = useState(3);
  const [goodsValueUsd, setGoodsValueUsd] = useState(2500);
  const [includeQa, setIncludeQa] = useState(true);
  const [includePacking, setIncludePacking] = useState(false);
  const [urgentPriority, setUrgentPriority] = useState(false);

  const operations = isEn ? OPERATION_OPTIONS_EN : OPERATION_OPTIONS;
  const routes = isEn ? ROUTE_OPTIONS_EN : ROUTE_OPTIONS;
  const ActionArrow = isEn ? ArrowRight : ArrowLeft;

  const calculation = useMemo(() => {
    const operation = operations.find((o) => o.id === operationId) ?? operations[0];
    const route = routes.find((r) => r.id === routeId) ?? routes[0];

    const safeWeight = Math.max(0, Number.isFinite(weightKg) ? weightKg : 0);
    const safeVolume = Math.max(0, Number.isFinite(volumeCbm) ? volumeCbm : 0);
    const safeDays = Math.max(0, Number.isFinite(storageDays) ? storageDays : 0);
    const safeGoods = Math.max(0, Number.isFinite(goodsValueUsd) ? goodsValueUsd : 0);

    const shippingCostUsd =
      (operation.baseFeeUsd +
        safeWeight * operation.ratePerKgUsd +
        safeVolume * operation.ratePerCbmUsd) *
      route.multiplier;

    const procurementAndQaUsd =
      safeGoods * operation.procPercent + (includeQa ? Math.max(45, safeGoods * 0.015) : 0);

    const storageAndPackingUsd =
      safeDays * (12 + safeVolume * 3.5) +
      (includePacking ? 35 + safeWeight * 0.08 + safeVolume * 14 : 0);

    const subtotal = shippingCostUsd + procurementAndQaUsd + storageAndPackingUsd;
    const urgentFeeUsd = urgentPriority ? subtotal * 0.18 : 0;
    const totalUsd = subtotal + urgentFeeUsd;
    const safeTotal = totalUsd > 0 ? totalUsd : 1;

    return {
      operation,
      route,
      shippingCostUsd,
      procurementAndQaUsd,
      storageAndPackingUsd,
      urgentFeeUsd,
      totalUsd,
      shares: {
        shipping: Math.round((shippingCostUsd / safeTotal) * 100),
        procurement: Math.round((procurementAndQaUsd / safeTotal) * 100),
        storage: Math.round(((storageAndPackingUsd + urgentFeeUsd) / safeTotal) * 100),
      },
    };
  }, [
    operations,
    routes,
    operationId,
    routeId,
    weightKg,
    volumeCbm,
    storageDays,
    goodsValueUsd,
    includeQa,
    includePacking,
    urgentPriority,
  ]);

  const handleApply = () => {
    const budgetDisplay = formatMoney(calculation.totalUsd, currency, isEn);
    const summaryLines = isEn
      ? [
          `Initial Cost Estimator Summary:`,
          `- Operation: ${calculation.operation.label}`,
          `- Corridor: ${calculation.route.label}`,
          `- Weight: ${weightKg} kg | Volume: ${volumeCbm} CBM | Storage: ${storageDays} days`,
          `- Goods Value: $${new Intl.NumberFormat('en-US').format(goodsValueUsd)}`,
          `- Add-ons: ${
            [
              includeQa ? 'QA Inspection' : null,
              includePacking ? 'Packing & Assurance' : null,
              urgentPriority ? 'Urgent Priority' : null,
            ]
              .filter(Boolean)
              .join(', ') || 'None'
          }`,
          `- Estimated Total: ${budgetDisplay}`,
        ]
      : [
          `تقدير أولي من حاسبة التكاليف:`,
          `- نوع العملية: ${calculation.operation.label}`,
          `- المسار: ${calculation.route.label}`,
          `- الوزن: ${weightKg} كجم | الحجم: ${volumeCbm} CBM | التخزين: ${storageDays} أيام`,
          `- القيمة التقديرية للبضاعة: $${new Intl.NumberFormat('en-US').format(goodsValueUsd)}`,
          `- الخيارات الإضافية: ${
            [
              includeQa ? 'فحص الجودة QA' : null,
              includePacking ? 'تغليف وتأمين' : null,
              urgentPriority ? 'أولوية مستعجلة' : null,
            ]
              .filter(Boolean)
              .join('، ') || 'بدون إضافات'
          }`,
          `- الإجمالي التقديري للعملية: ${budgetDisplay}`,
        ];

    onApplyEstimate({ summaryText: summaryLines.join('\n'), budgetDisplay });
  };

  return (
    <section
      id="calculator"
      className="w-full py-16 sm:py-24 bg-white dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-[#B83220] dark:text-[#F07A67] tracking-wide">
              {isEn ? 'Instant Planning Tool' : 'أداة التقدير المبدئي'}
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-[#0B1B2B] dark:text-white tracking-tight">
              {isEn
                ? 'Logistics & Procurement Cost Estimator'
                : 'حاسبة تكاليف الشحن والتوريد اللوجستي'}
            </h2>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-[1.7]">
              {isEn
                ? 'Estimate indicative costs and lead times for freight, sourcing, and storage (1 USD = 3.75 SAR | 530 YER).'
                : 'احسب التكلفة التقديرية والمدة الزمنية المتوقعة لعمليات الشحن والتوريد وإدارة المخزون (1$ = 3.75 ر.س | 530 ر.ي).'}
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 shrink-0 self-start lg:self-auto"
            role="group"
            aria-label={isEn ? 'Select currency' : 'اختيار عملة عرض التكاليف'}
          >
            {(['USD', 'SAR', 'YER'] as CurrencyCode[]).map((code) => {
              const active = currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeCurrency(code)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0B1B2B] dark:bg-[#B83220] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1B2B] dark:hover:text-white'
                  }`}
                >
                  {isEn
                    ? code
                    : code === 'USD'
                      ? 'دولار ($)'
                      : code === 'SAR'
                        ? 'ريال سعودي'
                        : 'ريال يمني'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Operation Type' : 'نوع العملية اللوجستية'}
                </span>
                <select
                  value={operationId}
                  onChange={(e) => setOperationId(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                >
                  {operations.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Route / Coverage Area' : 'المسار / نطاق التغطية'}
                </span>
                <select
                  value={routeId}
                  onChange={(e) => setRouteId(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                >
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Estimated Gross Weight (kg)' : 'الوزن الإجمالي التقديري (كجم)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Estimated Volume (CBM)' : 'الحجم التقديري (متر مكعب CBM)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={volumeCbm}
                  onChange={(e) => setVolumeCbm(Number(e.target.value))}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Interim Warehouse Storage (days)' : 'فترة التخزين المؤقت بالمستودع (أيام)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={storageDays}
                  onChange={(e) => setStorageDays(Number(e.target.value))}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Estimated Cargo Value (USD)' : 'القيمة التقديرية للبضاعة / المشتريات ($ USD)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={goodsValueUsd}
                  onChange={(e) => setGoodsValueUsd(Number(e.target.value))}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>
            </div>

            <div className="pt-2 space-y-3">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isEn ? 'Inspection & Execution Options' : 'خيارات الفحص والتنفيذ'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'qa',
                    label: isEn ? 'QA Inspection' : 'فحص ومطابقة الجودة (QA)',
                    checked: includeQa,
                    onChange: setIncludeQa,
                  },
                  {
                    id: 'packing',
                    label: isEn ? 'Packing & Assurance' : 'تغليف وتأمين ميداني',
                    checked: includePacking,
                    onChange: setIncludePacking,
                  },
                  {
                    id: 'urgent',
                    label: isEn ? 'Urgent Priority' : 'أولوية تنفيذ مستعجلة',
                    checked: urgentPriority,
                    onChange: setUrgentPriority,
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 px-3.5 py-3 border rounded-md text-sm cursor-pointer transition-colors ${
                      opt.checked
                        ? 'border-[#0B1B2B] dark:border-[#C9A66B] bg-slate-50 dark:bg-slate-800/80 text-[#0B1B2B] dark:text-white font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#07131F] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.onChange(e.target.checked)}
                      className="w-4 h-4 accent-[#0B1B2B] dark:accent-[#B83220] shrink-0"
                    />
                    <span className="leading-snug">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F8FAFC] dark:bg-[#07131F] border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-8 space-y-6">
            <div className="pb-5 border-b border-slate-200 dark:border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Estimated Quote Summary' : 'ملخص العرض التقديري'}
              </div>
              <div className="text-3xl sm:text-4xl font-bold text-[#0B1B2B] dark:text-white tabular-nums tracking-tight">
                {formatMoney(calculation.totalUsd, currency, isEn)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                {isEn ? 'Lead time:' : 'المدة المتوقعة:'} {calculation.operation.etaDays}
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                {calculation.route.extraDays}
              </div>
            </div>

            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-300">
                  {isEn ? 'Core Freight & Transport' : 'تكلفة النقل والشحن الأساسي'}
                </dt>
                <dd className="font-semibold text-[#0B1B2B] dark:text-white tabular-nums">
                  {formatMoney(calculation.shippingCostUsd, currency, isEn)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-300">
                  {isEn ? 'Procurement & QA Inspection' : 'إدارة المشتريات وفحص الجودة (QA)'}
                </dt>
                <dd className="font-semibold text-[#0B1B2B] dark:text-white tabular-nums">
                  {formatMoney(calculation.procurementAndQaUsd, currency, isEn)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-300">
                  {isEn ? 'Storage, Handling & Packing' : 'التخزين والمناولة والتغليف'}
                </dt>
                <dd className="font-semibold text-[#0B1B2B] dark:text-white tabular-nums">
                  {formatMoney(calculation.storageAndPackingUsd, currency, isEn)}
                </dd>
              </div>
              {urgentPriority && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-600 dark:text-slate-300">
                    {isEn ? 'Urgent Priority Fee (18%)' : 'أولوية التنفيذ المستعجلة (18%)'}
                  </dt>
                  <dd className="font-semibold text-[#B83220] dark:text-[#F07A67] tabular-nums">
                    {formatMoney(calculation.urgentFeeUsd, currency, isEn)}
                  </dd>
                </div>
              )}
            </dl>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isEn ? 'Cost Breakdown Share' : 'التحليل النسبي لعناصر التكلفة'}
              </div>
              <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                <div
                  className="bg-[#0B1B2B] dark:bg-slate-400 h-full"
                  style={{ width: `${calculation.shares.shipping}%` }}
                />
                <div
                  className="bg-[#B83220] h-full"
                  style={{ width: `${calculation.shares.procurement}%` }}
                />
                <div
                  className="bg-[#A68142] h-full"
                  style={{ width: `${calculation.shares.storage}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  {isEn ? 'Freight' : 'النقل والشحن'} {calculation.shares.shipping}%
                </span>
                <span>
                  {isEn ? 'Sourcing & QA' : 'المشتريات والجودة'} {calculation.shares.procurement}%
                </span>
                <span>
                  {isEn ? 'Storage' : 'التخزين والأولوية'} {calculation.shares.storage}%
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#B83220] hover:bg-[#992618] rounded-md transition-colors cursor-pointer"
            >
              <span>
                {isEn ? 'Apply Estimate to Official RFQ' : 'اعتماد التقدير في طلب عرض سعر رسمي'}
              </span>
              <ActionArrow className="w-4 h-4" aria-hidden="true" />
            </button>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'This estimate is indicative for planning purposes. Final pricing is confirmed in the official quotation issued by our procurement team.'
                : 'هذا التقدير مبدئي لأغراض التخطيط؛ يتم تثبيت السعر النهائي في عرض السعر المالي الرسمي الصادر من إدارة المشتريات والعمليات.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
