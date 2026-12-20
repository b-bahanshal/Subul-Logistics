import { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { localizeCompany } from '../data/translations';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function LoginModal({ isOpen, onClose, onSuccess }: LoginModalProps) {
  const { signingIn, authError, clearAuthError, signInWithGoogle } = useAuth();
  const { lang, isEn } = usePreferences();
  const company = localizeCompany(lang);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onClose();
      onSuccess?.();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#07131F]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          clearAuthError();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#0D1E30] rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xl">
        <div className="bg-[#0B1B2B] dark:bg-[#07131F] px-6 py-5 flex items-center justify-between gap-4 border-b border-[#C9A66B]/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-white rounded-md p-1.5 flex items-center justify-center shrink-0">
              <img
                src="/src/assets/images/subul_mark.png"
                alt={company.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 id="login-modal-title" className="text-base font-bold text-white leading-snug">
                {isEn ? 'Sign In to Client Portal' : 'تسجيل الدخول إلى البوابة'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{company.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              clearAuthError();
              onClose();
            }}
            className="w-8 h-8 inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
            aria-label={isEn ? 'Close login dialog' : 'إغلاق نافذة تسجيل الدخول'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-[1.75]">
            {isEn ? (
              <>
                Sign in with Google to access the <strong>Client &amp; Partner Portal</strong>, save
                your RFQ requests, and track quotation updates from any device.
              </>
            ) : (
              <>
                سجّل دخولك عبر حساب Google للوصول إلى <strong>بوابة العملاء والشركاء</strong>، حفظ
                طلبات عروض الأسعار (RFQ)، ومتابعة حالة الردود والملاحظات الرسمية من أي جهاز.
              </>
            )}
          </p>

          <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#07131F] border border-slate-200 dark:border-slate-800 rounded-md p-4">
            <li className="flex items-start gap-2">
              <ShieldCheck
                className="w-4 h-4 text-[#0B1B2B] dark:text-[#C9A66B] mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                {isEn
                  ? 'Save submitted RFQ history linked to verified reference codes.'
                  : 'حفظ سجل طلبات عروض الأسعار وربطه برقم مرجعي موثق.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck
                className="w-4 h-4 text-[#0B1B2B] dark:text-[#C9A66B] mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                {isEn
                  ? 'Monitor quotation status and official responses in real time.'
                  : 'الاطلاع على حالة كل طلب وملاحظات قسم المشتريات أولاً بأول.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck
                className="w-4 h-4 text-[#0B1B2B] dark:text-[#C9A66B] mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                {isEn
                  ? 'Auto-fill your organization details on future quote requests.'
                  : 'تعبئة تلقائية لبيانات جهتك في الطلبات الجديدة.'}
              </span>
            </li>
          </ul>

          {authError && (
            <div
              role="alert"
              className="px-4 py-3 text-xs font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md leading-relaxed"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="w-full h-12 inline-flex items-center justify-center gap-3 px-5 bg-[#0B1B2B] dark:bg-[#B83220] hover:bg-[#13293F] dark:hover:bg-[#992618] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>
              {signingIn
                ? isEn
                  ? 'Signing in...'
                  : 'جارٍ تسجيل الدخول...'
                : isEn
                  ? 'Continue with Google'
                  : 'المتابعة باستخدام حساب Google'}
            </span>
          </button>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
            {isEn
              ? 'Your account data is private and isolated. Public browsing and cost estimation do not require signing in.'
              : 'بيانات حسابك محمية ومقصورة عليك فقط ولا تظهر للزوار أو الحسابات الأخرى. يمكنك تصفح الخدمات واستخدام حاسبة التكاليف دون تسجيل الدخول.'}
          </p>
        </div>
      </div>
    </div>
  );
}
