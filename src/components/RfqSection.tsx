import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Check, Copy, ExternalLink, FileText, Trash2 } from 'lucide-react';
import { COMPANY_INFO, SERVICES } from '../data/subulData';
import { localizeCompany, SERVICES_EN } from '../data/translations';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import OfficialInvoiceModal, {
  formatInvoiceDate,
  formatInvoiceRefCode,
  type InvoiceData,
} from './OfficialInvoiceModal';

interface RfqSectionProps {
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  onClearServices: () => void;
  estimateNote: string;
  estimateBudget: string;
  onConsumeEstimate?: () => void;
  onOpenLogin: () => void;
  onOpenPortal: () => void;
  onRequestSaved: () => void;
  hideHeader?: boolean;
}

const DEFAULT_LOCATION_AR = 'اليمن - حضرموت - المكلا';
const DEFAULT_LOCATION_EN = 'Al Mukalla, Hadhramaut, Yemen';

function generateRefCode() {
  return formatInvoiceRefCode();
}

export default function RfqSection({
  selectedServiceIds,
  onToggleService,
  onClearServices,
  estimateNote,
  estimateBudget,
  onConsumeEstimate,
  onOpenLogin,
  onOpenPortal,
  onRequestSaved,
  hideHeader = false,
}: RfqSectionProps) {
  const { user, profile } = useAuth();
  const { lang, isEn } = usePreferences();
  const company = localizeCompany(lang);
  const serviceList = isEn ? SERVICES_EN : SERVICES;

  const [clientName, setClientName] = useState('');
  const [contact, setContact] = useState('');
  const [location, setLocation] = useState(isEn ? DEFAULT_LOCATION_EN : DEFAULT_LOCATION_AR);
  const [budget, setBudget] = useState('');
  const [details, setDetails] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saveFailedDraft, setSaveFailedDraft] = useState(false);
  const [draftRefCode, setDraftRefCode] = useState<string>(() => generateRefCode());
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [savedToAccount, setSavedToAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [latestInvoice, setLatestInvoice] = useState<InvoiceData | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  // Sync default location when toggling Arabic <-> English unless user entered a custom address
  useEffect(() => {
    setLocation((prev) => {
      if (prev === DEFAULT_LOCATION_AR || prev === DEFAULT_LOCATION_EN || !prev.trim()) {
        return isEn ? DEFAULT_LOCATION_EN : DEFAULT_LOCATION_AR;
      }
      return prev;
    });
  }, [isEn]);

  useEffect(() => {
    if (!profile) return;
    setClientName((prev) => prev || profile.organization || profile.displayName || '');
    setContact((prev) => prev || profile.phone || profile.email || '');
  }, [profile]);

  // Apply estimator transfer cleanly inside an effect and consume it so it never duplicates
  useEffect(() => {
    if (!estimateNote && !estimateBudget) return;
    if (estimateNote) {
      setDetails((prev) => {
        if (prev.includes(estimateNote)) return prev;
        return prev.trim() ? `${prev}\n\n${estimateNote}` : estimateNote;
      });
    }
    if (estimateBudget) {
      setBudget(estimateBudget);
    }
    setSubmittedRef(null);
    setSavedToAccount(false);
    setSaveFailedDraft(false);
    onConsumeEstimate?.();
  }, [estimateNote, estimateBudget, onConsumeEstimate]);

  const selectedServices = useMemo(
    () => serviceList.filter((s) => selectedServiceIds.includes(s.id)),
    [serviceList, selectedServiceIds]
  );

  const allSelected = serviceList.length > 0 && selectedServices.length === serviceList.length;

  const refCode = draftRefCode;
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const whatsappMessage = useMemo(() => {
    const servicesText =
      selectedServices.length > 0
        ? selectedServices.map((s) => `• ${s.title}`).join('\n')
        : isEn
          ? '• No specific service pre-selected'
          : '• لم يتم تحديد خدمة مسبقة';

    if (isEn) {
      return [
        `━━━━━━━━━━━━━━━━━━`,
        company.fullName,
        company.location,
        `${COMPANY_INFO.phonePrimary} | ${COMPANY_INFO.phoneSecondary}`,
        COMPANY_INFO.email,
        `━━━━━━━━━━━━━━━━━━`,
        `Official Request for Quotation (RFQ)`,
        `Reference: ${submittedRef ?? refCode}`,
        `Date: ${todayIso}`,
        `Organization / Client: ${clientName.trim() || 'New Client'}`,
        `Contact: ${contact.trim() || 'Not specified'}`,
        `Delivery Location: ${location.trim() || 'Al Mukalla'}`,
        budget.trim() ? `Budget / Priority: ${budget.trim()}` : null,
        ``,
        `Requested Services:`,
        servicesText,
        ``,
        `Scope & Specifications:`,
        details.trim() || 'Specifications will be provided upon follow-up.',
      ]
        .filter((line): line is string => line !== null)
        .join('\n');
    }

    return [
      `━━━━━━━━━━━━━━━━━━`,
      COMPANY_INFO.nameAr,
      COMPANY_INFO.nameEn,
      COMPANY_INFO.location,
      `${COMPANY_INFO.phonePrimary} | ${COMPANY_INFO.phoneSecondary}`,
      COMPANY_INFO.email,
      `━━━━━━━━━━━━━━━━━━`,
      `طلب عرض سعر رسمي (RFQ)`,
      `الرقم المرجعي: ${submittedRef ?? refCode}`,
      `التاريخ: ${todayIso}`,
      `الجهة / العميل: ${clientName.trim() || 'عميل جديد'}`,
      `رقم التواصل / البريد: ${contact.trim() || 'غير محدد'}`,
      `موقع التسليم / التنفيذ: ${location.trim() || 'المكلا'}`,
      budget.trim() ? `الميزانية أو الأولوية: ${budget.trim()}` : null,
      ``,
      `الخدمات المطلوبة:`,
      servicesText,
      ``,
      `تفاصيل الأصناف والمواصفات:`,
      details.trim() || 'سيتم تزويدكم بالتفاصيل عند التواصل.',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
  }, [
    isEn,
    company.fullName,
    company.location,
    selectedServices,
    submittedRef,
    refCode,
    todayIso,
    clientName,
    contact,
    location,
    budget,
    details,
  ]);

  const whatsappHref = useMemo(() => {
    return `https://wa.me/${COMPANY_INFO.whatsappNumber}?text=${encodeURIComponent(
      whatsappMessage
    )}`;
  }, [whatsappMessage]);

  const handleSelectAllServices = () => {
    serviceList.forEach((srv) => {
      if (!selectedServiceIds.includes(srv.id)) {
        onToggleService(srv.id);
      }
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleStartNewRequest = () => {
    setDraftRefCode(generateRefCode());
    setSubmittedRef(null);
    setSavedToAccount(false);
    setSaveFailedDraft(false);
    setErrorMessage('');
    setLatestInvoice(null);
    setBudget('');
    setDetails('');
    onClearServices();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || savedToAccount) return;

    const safeClientName = clientName.trim().slice(0, 160);
    const safeContact = contact.trim().slice(0, 160);
    const safeLocation = (location.trim() || company.location).slice(0, 200);
    const safeBudget = budget.trim().slice(0, 80);
    const safeDetails = details.trim().slice(0, 3000);

    if (!safeClientName) {
      setErrorMessage(
        isEn ? 'Please enter the client or organization name.' : 'يرجى إدخال اسم الجهة أو المؤسسة أو العميل.'
      );
      return;
    }
    if (!safeContact || safeContact.length < 5) {
      setErrorMessage(
        isEn
          ? 'Please enter a valid phone number or email address.'
          : 'يرجى إدخال رقم تواصل صحيح أو بريد إلكتروني فعال.'
      );
      return;
    }
    if (!safeDetails && selectedServices.length === 0) {
      setErrorMessage(
        isEn
          ? 'Please select at least one service or describe your requirements.'
          : 'يرجى اختيار خدمة واحدة على الأقل أو كتابة تفاصيل المواصفات المطلوبة.'
      );
      return;
    }

    setErrorMessage('');
    setSaveFailedDraft(false);
    // Keep the exact reference code already shown in the live WhatsApp preview
    const finalRef = draftRefCode;
    const safeTitles = selectedServices.map((s) => s.title.slice(0, 160)).slice(0, 10);
    const detailsPayload =
      safeDetails || `${isEn ? 'Requested services' : 'طلب خدمات'}: ${safeTitles.join('، ')}`.slice(0, 3000);

    const invoicePayload: InvoiceData = {
      refCode: finalRef,
      issueDate: formatInvoiceDate(new Date()),
      clientName: safeClientName,
      contact: safeContact,
      location: safeLocation,
      budget: safeBudget,
      details: detailsPayload,
      serviceTitles: safeTitles,
    };

    setSavedToAccount(false);

    if (user && user.emailVerified && user.email) {
      setSubmitting(true);
      const path = 'rfqRequests';
      try {
        await addDoc(collection(db, path), {
          refCode: finalRef,
          ownerId: user.uid,
          ownerEmail: user.email.slice(0, 200),
          clientName: safeClientName,
          contact: safeContact,
          location: safeLocation,
          budget: safeBudget,
          details: detailsPayload,
          serviceTitles: safeTitles,
          status: 'submitted',
          adminNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSavedToAccount(true);
        setSubmittedRef(finalRef);
        setLatestInvoice(invoicePayload);
        setInvoiceModalOpen(true);
        onRequestSaved();
      } catch (error) {
        setErrorMessage(
          isEn
            ? 'Could not save the request to your account right now. Please try again or send via WhatsApp using the unsaved draft below.'
            : 'تعذّر حفظ الطلب في حسابك حالياً، ولم يصل إلى لوحة المشرف بعد. يمكنك إعادة المحاولة أو فتح نسخة مسودة غير محفوظة وإرسالها عبر واتساب.'
        );
        setSaveFailedDraft(true);
        setLatestInvoice(invoicePayload);
        try {
          handleFirestoreError(error, OperationType.CREATE, path);
        } catch {
          // Logged
        }
      } finally {
        setSubmitting(false);
      }
    } else {
      setSubmittedRef(finalRef);
      setLatestInvoice(invoicePayload);
      setInvoiceModalOpen(true);
    }
  };

  return (
    <section
      id="rfq"
      className={`w-full bg-[#F8FAFC] dark:bg-[#07131F] transition-colors ${
        hideHeader ? 'py-10 sm:py-14' : 'py-16 sm:py-24'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {!hideHeader && (
          <div className="max-w-2xl space-y-2.5 pb-8 border-b border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] tracking-wide">
              {isEn ? 'Client & Partner Portal' : 'بوابة العملاء والشركاء'}
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-[#0B1B2B] dark:text-white tracking-tight">
              {isEn
                ? 'Request a Supply or Logistics Quotation (RFQ)'
                : 'طلب عرض سعر توريد أو خدمة لوجستية (RFQ)'}
            </h2>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-[1.7]">
              {isEn
                ? 'Submit your scope so our team can prepare a detailed technical and commercial quotation.'
                : 'أرسل تفاصيل احتياجك ليتم دراسته وإعداد عرض سعر فني ومالي مفصل من فريق شركة سُبُل للخدمات اللوجستية.'}
            </p>
          </div>
        )}

        <div
          className={`${
            hideHeader ? '' : 'mt-10'
          } grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start`}
        >
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-8 space-y-6"
            noValidate
          >
            <fieldset className="space-y-3.5 pb-6 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                  {isEn ? 'Required Services' : 'الخدمات المطلوبة'}{' '}
                  <span className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                    ({selectedServices.length} / {serviceList.length})
                  </span>
                </legend>
                <div className="flex items-center gap-3">
                  {!allSelected && (
                    <button
                      type="button"
                      onClick={handleSelectAllServices}
                      className="text-xs font-medium text-[#C2410C] dark:text-[#FB923C] hover:underline transition-colors cursor-pointer"
                    >
                      {isEn ? 'Select all' : 'تحديد الكل'}
                    </button>
                  )}
                  {selectedServices.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearServices}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Clear all' : 'إزالة الكل'}</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Check one or more services to include them in your quotation request and official invoice.'
                  : 'ضع علامة على خدمة واحدة أو أكثر لإضافتها مباشرةً إلى طلب عرض السعر والفاتورة الرسمية.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {serviceList.map((srv) => {
                  const isChecked = selectedServiceIds.includes(srv.id);
                  return (
                    <label
                      key={srv.id}
                      className={`group relative flex items-start gap-3 p-3 rounded-md border transition-colors cursor-pointer select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#C2410C]/40 ${
                        isChecked
                          ? 'bg-[#FFF7ED] dark:bg-[#271509] border-[#C2410C] dark:border-[#FB923C]'
                          : 'bg-white dark:bg-[#07131F] border-slate-200 dark:border-slate-700 hover:border-[#C2410C]/60 dark:hover:border-[#FB923C]/60 hover:bg-slate-50/70 dark:hover:bg-[#0B1E30]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleService(srv.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors ${
                          isChecked
                            ? 'bg-[#C2410C] border-[#C2410C] dark:bg-[#EA580C] dark:border-[#FB923C] text-white'
                            : 'bg-white dark:bg-[#0D1E30] border-slate-300 dark:border-slate-600 group-hover:border-[#C2410C]/70 dark:group-hover:border-[#FB923C]/70'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[13px] font-semibold leading-snug ${
                            isChecked
                              ? 'text-[#0B1B2B] dark:text-white'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <span
                            className={`text-[#C2410C] dark:text-[#FB923C] tabular-nums ${
                              isEn ? 'mr-1.5' : 'ml-1.5'
                            }`}
                          >
                            {srv.index}.
                          </span>
                          {srv.title}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {srv.categoryLabel}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Client / Organization Name' : 'اسم الجهة / المؤسسة / العميل'}{' '}
                  <span className="text-[#C2410C] dark:text-[#FB923C]">*</span>
                </span>
                <input
                  type="text"
                  maxLength={160}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={isEn ? 'e.g. Hadhramaut Foundation' : 'مثال: مؤسسة حضرموت للتنمية'}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Phone or Email' : 'رقم التواصل أو البريد الإلكتروني'}{' '}
                  <span className="text-[#C2410C] dark:text-[#FB923C]">*</span>
                </span>
                <input
                  type="text"
                  maxLength={160}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={isEn ? '+967 77XXXXXXX or email@org.com' : '77XXXXXXX أو name@org.com'}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Delivery / Execution Location' : 'موقع التسليم / التنفيذ'}
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Estimated Budget or Priority' : 'الميزانية التقديرية أو الأولوية'}
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder={isEn ? 'e.g. $5,000 or Urgent' : 'مثال: $5,000 أو أولوية عاجلة'}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? 'Item Details & Logistics Specifications'
                  : 'تفاصيل الأصناف المطلوبة أو المواصفات اللوجستية'}{' '}
                <span className="text-[#C2410C] dark:text-[#FB923C]">*</span>
              </span>
              <textarea
                rows={5}
                maxLength={3000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  isEn
                    ? 'Include quantities, technical specifications, freight route, and target timeline...'
                    : 'اذكر الكميات، المواصفات الفنية، أو مسار الشحن والجدول الزمني المطلوب...'
                }
                className="w-full px-3.5 py-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
              />
            </label>

            {errorMessage && (
              <div
                role="alert"
                className="px-4 py-3 text-sm font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md space-y-2.5"
              >
                <p>{errorMessage}</p>
                {saveFailedDraft && latestInvoice && (
                  <button
                    type="button"
                    onClick={() => setInvoiceModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#992618] dark:text-[#FCA5A5] bg-white dark:bg-[#0D1E30] border border-[#EBC0B8] dark:border-[#7F1D1D] hover:bg-[#FEE2E2]/40 rounded-md transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isEn ? 'View Unsaved Draft Invoice' : 'عرض نسخة مسودة غير محفوظة'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {submittedRef && (
              <div
                role="status"
                className="px-4 py-4 bg-slate-50 dark:bg-[#07131F] border border-[#0B1B2B]/25 dark:border-slate-700 rounded-md space-y-2.5"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B1B2B] dark:text-white">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {savedToAccount
                      ? isEn
                        ? 'Request saved to your account and message ready'
                        : 'تم حفظ الطلب في حسابك وتجهيز الرسالة الرسمية بنجاح'
                      : isEn
                        ? 'Official RFQ message prepared'
                        : 'تم تجهيز طلب عرض السعر الرسمي بنجاح'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn ? 'Reference:' : 'الرقم المرجعي:'}{' '}
                  <span className="font-semibold tabular-nums">{submittedRef}</span>.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {latestInvoice && (
                    <button
                      type="button"
                      onClick={() => setInvoiceModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isEn ? 'View / Print Official Invoice' : 'عرض / طباعة الفاتورة الرسمية'}
                      </span>
                    </button>
                  )}

                  {savedToAccount ? (
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                    >
                      {isEn ? 'View request in Client Portal →' : 'عرض الطلب في بوابة المتابعة ←'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="text-xs font-semibold text-[#0B1B2B] dark:text-[#E5C890] hover:underline cursor-pointer"
                    >
                      {isEn
                        ? 'Sign in to save future requests and track status →'
                        : 'سجّل دخولك لحفظ الطلبات القادمة ومتابعة حالتها داخل البوابة ←'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {savedToAccount ? (
                <button
                  type="button"
                  onClick={handleStartNewRequest}
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-slate-800 hover:bg-[#13293F] dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isEn ? 'Start New Request' : 'إنشاء طلب عرض سعر جديد'}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-slate-800 hover:bg-[#13293F] dark:hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submitting
                    ? isEn
                      ? 'Saving...'
                      : 'جارٍ الحفظ والاعتماد...'
                    : user
                      ? isEn
                        ? 'Save & Submit Official RFQ'
                        : 'حفظ واعتماد الطلب الرسمي'
                      : isEn
                        ? 'Prepare Official RFQ'
                        : 'تجهيز واعتماد الطلب الرسمي'}
                </button>
              )}

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isEn ? 'Send via WhatsApp' : 'إرسال الطلب عبر واتساب'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </form>

          <aside className="lg:col-span-5 bg-[#0B1B2B] dark:bg-[#0D1E30] border border-transparent dark:border-slate-800 text-slate-100 rounded-lg p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/15">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isEn ? 'Official Message Preview' : 'معاينة نص الرسالة الرسمية'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {isEn ? 'Ref:' : 'الرقم المرجعي:'} {submittedRef ?? refCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#E5C890]" aria-hidden="true" />
                    <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Copy Text' : 'نسخ النص'}</span>
                  </>
                )}
              </button>
            </div>

            <pre className="text-xs text-slate-200 whitespace-pre-wrap leading-[1.85] font-sans bg-[#07131F] p-4 rounded-md border border-white/10 max-h-[380px] overflow-y-auto">
              {whatsappMessage}
            </pre>

            <div className="pt-2 text-xs text-slate-400 leading-relaxed">
              {isEn ? 'Sent directly to Procurement on ' : 'تُرسل الطلبات مباشرةً إلى قسم المشتريات والعروض على الرقم '}
              <span className="text-slate-200 tabular-nums" dir="ltr">
                {COMPANY_INFO.phonePrimary}
              </span>{' '}
              {isEn ? 'or ' : 'أو البريد '}
              <a href={`mailto:${COMPANY_INFO.email}`} className="text-[#E5C890] hover:underline">
                {COMPANY_INFO.email}
              </a>
              .
            </div>
          </aside>
        </div>
      </div>

      <OfficialInvoiceModal
        invoice={invoiceModalOpen ? latestInvoice : null}
        copyType="client"
        onClose={() => setInvoiceModalOpen(false)}
      />
    </section>
  );
}
