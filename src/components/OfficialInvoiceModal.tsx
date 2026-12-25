import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Check,
  Copy,
  Download,
  ImageDown,
  Loader2,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { COMPANY_INFO } from '../data/subulData';
import { usePreferences } from '../context/PreferencesContext';
import subulLogoImg from '../assets/images/subul_logo.png';
import { toEnglishDigits } from '../utils/numerals';

export interface InvoiceData {
  refCode: string;
  issueDate: string;
  clientName: string;
  contact: string;
  location: string;
  budget?: string;
  details?: string;
  serviceTitles: string[];
  adminNote?: string;
}

interface OfficialInvoiceModalProps {
  invoice: InvoiceData | null;
  copyType?: 'client' | 'admin';
  onClose: () => void;
}

export function formatInvoiceDate(dateInput?: Date | null): string {
  const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function formatInvoiceRefCode(): string {
  const code = Math.floor(1000 + Math.random() * 9000);
  return `INV-SBL-${code}`;
}

function getPricingBasis(title: string): string {
  const t = title.toLowerCase();
  if (
    title.includes('التنموية') ||
    title.includes('الإنسانية') ||
    t.includes('humanitarian') ||
    t.includes('development')
  ) {
    return 'تسعيرة تعاقدية للمنظمات';
  }
  if (
    title.includes('عبر الإنترنت') ||
    title.includes('التوريد الخارجي') ||
    t.includes('online') ||
    t.includes('international sourcing')
  ) {
    return 'حسب الفاتورة + الشحن';
  }
  if (
    title.includes('المشتريات والتوريد المؤسسي') ||
    t.includes('corporate procurement')
  ) {
    return 'نسبة إدارية 5% - 8%';
  }
  if (
    title.includes('للفعاليات') ||
    title.includes('المؤتمرات') ||
    t.includes('events') ||
    t.includes('conferences')
  ) {
    return 'حسب باقة التجهيز';
  }
  if (
    title.includes('النقل البري') ||
    title.includes('ميناء المكلا') ||
    t.includes('land freight') ||
    t.includes('mukalla port')
  ) {
    return 'حسب الوزن والمسار';
  }
  if (
    title.includes('التخزين') ||
    title.includes('الجرد') ||
    t.includes('warehousing') ||
    t.includes('inventory')
  ) {
    return 'تسعيرة تخزين وجرد';
  }
  if (
    title.includes('نقل وتغليف') ||
    title.includes('المنازل') ||
    t.includes('relocation')
  ) {
    return 'حسب حجم الأثاث والموقع';
  }
  if (
    title.includes('الأصول') ||
    title.includes('العهد') ||
    t.includes('asset') ||
    t.includes('custody')
  ) {
    return 'تسعيرة حسب عدد الأصول';
  }
  return 'حسب العرض الفني والمالي';
}

export default function OfficialInvoiceModal({
  invoice,
  copyType = 'client',
  onClose,
}: OfficialInvoiceModalProps) {
  const { isEn } = usePreferences();
  const invoiceSheetRef = useRef<HTMLDivElement | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [downloading, setDownloading] = useState<'pdf' | 'png' | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloadSuccess, setDownloadSuccess] = useState<'pdf' | 'png' | null>(null);

  useEffect(() => {
    if (!invoice) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const lineItems =
    invoice.serviceTitles.length > 0
      ? invoice.serviceTitles
      : ['طلب توريد وخدمات لوجستية حسب المواصفات المرفقة'];

  const detailsParagraph = toEnglishDigits(
    invoice.details?.trim()
      ? invoice.details.trim()
      : `طلب توريد وتنفيذ الخدمات المحددة (${lineItems.join(' + ')}) وفق معايير الجودة المعتمدة QA.`
  );

  const budgetText = toEnglishDigits(invoice.budget?.trim() || 'حسب العرض الفني والمالي');
  const displayRef = toEnglishDigits(invoice.refCode);
  const displayDate = toEnglishDigits(invoice.issueDate);
  const displayClient = toEnglishDigits(invoice.clientName);
  const displayLocation = toEnglishDigits(invoice.location);
  const displayContact = toEnglishDigits(invoice.contact);
  const displayAdminNote = invoice.adminNote?.trim() ? toEnglishDigits(invoice.adminNote.trim()) : '';
  const safeFileRef = (displayRef || 'invoice').replace(/[^A-Za-z0-9_-]/g, '');

  const captureInvoicePng = async (): Promise<string> => {
    const node = invoiceSheetRef.current;
    if (!node) {
      throw new Error('Invoice element not ready');
    }
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      await document.fonts.ready;
    }
    return toPng(node, {
      cacheBust: true,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      skipAutoScale: true,
    });
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPdf = async () => {
    if (downloading) return;
    setDownloading('pdf');
    setDownloadError('');
    setDownloadSuccess(null);
    try {
      const dataUrl = await captureInvoicePng();
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load rendered invoice image'));
        img.src = dataUrl;
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;

      let renderWidth = printableWidth;
      let renderHeight = (img.height * renderWidth) / img.width;

      if (renderHeight > printableHeight) {
        renderHeight = printableHeight;
        renderWidth = (img.width * renderHeight) / img.height;
      }

      const xOffset = (pageWidth - renderWidth) / 2;
      const yOffset = margin;

      pdf.addImage(dataUrl, 'PNG', xOffset, yOffset, renderWidth, renderHeight, undefined, 'FAST');
      pdf.save(`subul-invoice-${safeFileRef}.pdf`);
      setDownloadSuccess('pdf');
      window.setTimeout(() => setDownloadSuccess(null), 2500);
    } catch {
      setDownloadError(
        isEn
          ? 'Could not generate PDF directly. Please use the Print button instead.'
          : 'تعذر تحميل ملف PDF مباشرةً. يمكنك استخدام زر الطباعة.'
      );
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPng = async () => {
    if (downloading) return;
    setDownloading('png');
    setDownloadError('');
    setDownloadSuccess(null);
    try {
      const dataUrl = await captureInvoicePng();
      triggerDownload(dataUrl, `subul-invoice-${safeFileRef}.png`);
      setDownloadSuccess('png');
      window.setTimeout(() => setDownloadSuccess(null), 2500);
    } catch {
      setDownloadError(
        isEn
          ? 'Could not save image directly. Please use Print or Download PDF.'
          : 'تعذر حفظ صورة الفاتورة مباشرةً. يرجى تجربة الطباعة أو تحميل PDF.'
      );
    } finally {
      setDownloading(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(invoice.refCode);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      setCopiedRef(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#07131F]/80 backdrop-blur-sm overflow-y-auto p-2 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-invoice-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-4xl bg-white dark:bg-[#0D1E30] rounded-lg shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700 print:max-w-none print:rounded-none print:shadow-none print:border-0">
        {/* Non-printing Toolbar */}
        <div className="print:hidden bg-[#0B1B2B] dark:bg-[#07131F] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#C2410C]/50">
          <div className="flex items-center gap-2.5 min-w-0">
            {copyType === 'admin' && (
              <ShieldCheck className="w-4 h-4 text-[#FB923C] shrink-0" aria-hidden="true" />
            )}
            <h2
              id="official-invoice-modal-title"
              className="text-sm sm:text-[15px] font-bold text-white truncate"
            >
              {copyType === 'admin'
                ? isEn
                  ? 'Admin Copy — Official Invoice'
                  : 'نسخة المشرف — الفاتورة الرسمية'
                : isEn
                  ? 'Official Quotation Invoice'
                  : 'فاتورة طلب عرض السعر الرسمية'}
            </h2>
            <span
              className="text-xs font-semibold text-[#FB923C] tabular-nums whitespace-nowrap"
              dir="ltr"
            >
              {displayRef}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedRef ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#FB923C]" aria-hidden="true" />
                  <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Copy Ref' : 'نسخ الرقم'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 disabled:opacity-60 border border-white/20 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {downloading === 'png' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : downloadSuccess === 'png' ? (
                <Check className="w-3.5 h-3.5 text-[#FB923C]" aria-hidden="true" />
              ) : (
                <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {downloading === 'png'
                  ? isEn
                    ? 'Saving...'
                    : 'جارٍ الحفظ...'
                  : downloadSuccess === 'png'
                    ? isEn
                      ? 'Saved'
                      : 'تم التحميل'
                    : isEn
                      ? 'Download PNG'
                      : 'تحميل صورة'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {downloading === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : downloadSuccess === 'pdf' ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {downloading === 'pdf'
                  ? isEn
                    ? 'Preparing PDF...'
                    : 'جارٍ التحميل...'
                  : downloadSuccess === 'pdf'
                    ? isEn
                      ? 'Downloaded'
                      : 'تم التحميل'
                    : isEn
                      ? 'Download PDF'
                      : 'تحميل PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              title={isEn ? 'Print' : 'طباعة'}
              aria-label={isEn ? 'Print invoice' : 'طباعة الفاتورة'}
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{isEn ? 'Print' : 'طباعة'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              aria-label={isEn ? 'Close invoice' : 'إغلاق الفاتورة'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div
            role="alert"
            className="print:hidden px-5 py-2.5 text-xs font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border-b border-[#EBC0B8] dark:border-[#7F1D1D]"
          >
            {downloadError}
          </div>
        )}

        {/* Official White Paper Invoice Sheet (Exact match to attached template) */}
        <div
          ref={invoiceSheetRef}
          id="subul-printable-invoice"
          dir="rtl"
          className="bg-white text-[#0F172A] px-5 sm:px-9 py-7 sm:py-9 font-sans subul-invoice-sheet"
        >
          {/* Letterhead: 3 Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center pb-5">
            {/* Right: Arabic Official Header */}
            <div className="sm:col-span-5 text-right space-y-1">
              <p className="text-[11px] font-semibold text-[#D97706]">
                الجمهورية اليمنية — حضرموت — المكلا
              </p>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0B1B2B] leading-tight">
                {COMPANY_INFO.nameAr}
              </h3>
              <p className="text-[11px] sm:text-xs font-medium text-slate-600">
                إدارة المشتريات وسلاسل الإمداد وفحص الجودة (QA)
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-slate-800">
                بإشراف: أ. أحمد علي باحنشل
              </p>
            </div>

            {/* Center: Official Logo + RFQ Title */}
            <div className="sm:col-span-3 flex flex-col items-center justify-center text-center gap-1.5 order-first sm:order-none">
              <img
                src={subulLogoImg}
                alt={COMPANY_INFO.nameAr}
                className="h-14 sm:h-16 w-auto object-contain"
              />
              <p className="text-[10px] sm:text-[11px] font-bold text-[#0B1B2B] tracking-tight whitespace-nowrap">
                طلب عرض سعر | REQUEST FOR QUOTATION
              </p>
            </div>

            {/* Left: English Official Header */}
            <div className="sm:col-span-4 text-left space-y-0.5" dir="ltr">
              <h3 className="text-sm sm:text-[15px] font-extrabold text-[#0B1B2B] leading-tight">
                {COMPANY_INFO.nameEn}
              </h3>
              <p className="text-[11px] text-slate-600">Hadhramaut - Mukalla - Yemen</p>
              <p className="text-[11px] font-medium text-slate-700 tabular-nums">
                Tel: {COMPANY_INFO.phonePrimary} | {COMPANY_INFO.phoneSecondary}
              </p>
              <p className="text-[11px] font-semibold text-[#D97706]">
                Email: {COMPANY_INFO.email}
              </p>
            </div>
          </div>

          {/* Solid Orange-Gold Accent Divider */}
          <div className="h-[3px] w-full bg-[#E68A00] mb-5" aria-hidden="true" />

          {/* Invoice Metadata Summary Box */}
          <div className="bg-[#F4F6F9] border border-[#CBD5E1] rounded-sm px-4 sm:px-5 py-3.5 mb-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-xs sm:text-[13px]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="font-bold text-[#0B1B2B]">رقم الفاتورة / المرجع:</span>
                <span className="font-bold text-[#0B1B2B] tabular-nums" dir="ltr">
                  {displayRef}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="font-bold text-[#0B1B2B]">الجهة المستفيدة / العميل:</span>
                <span className="font-semibold text-slate-800">{displayClient}</span>
              </div>
            </div>

            <div className="space-y-1.5 sm:text-left">
              <div className="flex flex-wrap items-baseline gap-1.5 sm:justify-end">
                <span className="font-bold text-[#0B1B2B]">تاريخ الإصدار:</span>
                <span className="font-semibold text-slate-800 tabular-nums" dir="ltr">
                  {displayDate}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-1.5 sm:justify-end">
                <span className="font-bold text-[#0B1B2B]">الموقع:</span>
                <span className="font-semibold text-slate-800">{displayLocation}</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-1.5 sm:justify-end">
                <span className="font-bold text-[#0B1B2B]">أرقام التواصل:</span>
                <span className="font-semibold text-slate-800 tabular-nums" dir="ltr">
                  {displayContact}
                </span>
              </div>
            </div>
          </div>

          {/* Services Table */}
          <div className="overflow-x-auto border border-[#CBD5E1] rounded-sm mb-5">
            <table className="w-full text-right border-collapse text-xs sm:text-[13px]">
              <thead>
                <tr className="bg-[#0B1B2B] text-white">
                  <th className="py-2.5 px-3 font-bold text-center w-10 border-l border-white/10">
                    م
                  </th>
                  <th className="py-2.5 px-3.5 font-bold border-l border-white/10">
                    البيان / الخدمة اللوجستية المطلوبة
                  </th>
                  <th className="py-2.5 px-3 font-bold text-center whitespace-nowrap border-l border-white/10">
                    معيار الجودة
                  </th>
                  <th className="py-2.5 px-3.5 font-bold text-left whitespace-nowrap">
                    التكلفة / الميزانية
                  </th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((title, idx) => (
                  <tr
                    key={`${title}-${idx}`}
                    className={`${
                      idx % 2 === 1 ? 'bg-[#F4F6F9]' : 'bg-white'
                    } border-t border-[#E2E8F0]`}
                  >
                    <td className="py-2.5 px-3 text-center font-semibold text-slate-700 tabular-nums border-l border-[#E2E8F0]">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3.5 font-semibold text-[#0B1B2B] border-l border-[#E2E8F0]">
                      {title}
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold text-[#15803D] whitespace-nowrap border-l border-[#E2E8F0]">
                      ✓ مطابق لمعايير QA
                    </td>
                    <td className="py-2.5 px-3.5 text-left font-medium text-slate-800 whitespace-nowrap">
                      {getPricingBasis(title)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Warm Cream Specifications & Budget Box */}
          <div className="bg-[#FEF9EC] border border-[#E6A91A] rounded-sm px-4 sm:px-5 py-4 mb-6 space-y-2.5 text-xs sm:text-[13px]">
            <p className="text-slate-800 leading-[1.85] whitespace-pre-wrap">
              <strong className="text-[#0B1B2B]">التفاصيل والمواصفات: </strong>
              {detailsParagraph}
            </p>
            <p className="text-sm font-extrabold text-[#0B1B2B] pt-1">
              <span>إجمالي الميزانية / القيمة التقديرية: </span>
              <span>{budgetText}</span>
            </p>
          </div>

          {displayAdminNote && (
            <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-sm px-4 sm:px-5 py-3 mb-6 text-xs sm:text-[13px]">
              <strong className="text-[#C2410C]">رد / ملاحظة إدارة شركة سُبُل: </strong>
              <span className="text-slate-800 whitespace-pre-wrap">{displayAdminNote}</span>
            </div>
          )}

          {/* Footer: Terms + Stamp + Signature */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-6 items-end">
            {/* Right: Standard Terms */}
            <div className="sm:col-span-5 text-right space-y-1.5">
              <p className="text-xs font-extrabold text-[#0B1B2B]">الشروط والضوابط القياسية:</p>
              <ul className="text-[11px] text-slate-600 leading-[1.8] space-y-0.5">
                <li>• تخضع جميع التوريدات لفحص ومطابقة الجودة (QA) قبل التسليم.</li>
                <li>• يسري عرض السعر لمدة 15 يوماً من تاريخ إصدار الفاتورة.</li>
              </ul>
            </div>

            {/* Center: Monochrome Tilted Official Stamp */}
            <div className="sm:col-span-3 flex items-center justify-center">
              <img
                src={subulLogoImg}
                alt="ختم شركة سُبُل للخدمات اللوجستية"
                className="h-14 sm:h-16 w-auto object-contain grayscale opacity-75 -rotate-12 select-none"
              />
            </div>

            {/* Left: Supervisor & Signature */}
            <div className="sm:col-span-4 flex flex-col items-center sm:items-end justify-end gap-1">
              <p className="text-xs font-extrabold text-[#0B1B2B] mb-1">
                بإشراف: أ. أحمد علي باحنشل
              </p>
              <svg
                viewBox="0 0 210 72"
                className="w-36 h-12 text-[#1E3A5F]"
                fill="none"
                aria-label="توقيع المشرف"
              >
                <path
                  d="M18 48 C30 22, 46 18, 42 40 C38 56, 54 32, 64 26 C68 24, 58 46, 68 48 C78 50, 82 28, 92 22 C88 38, 86 52, 98 44 C108 38, 114 26, 122 30 C128 34, 118 48, 130 46 C140 44, 148 34, 158 38 C166 41, 174 34, 188 36 M24 58 C64 46, 118 42, 192 40 M42 18 L56 62"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M28 24 L82 14 L52 50"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
