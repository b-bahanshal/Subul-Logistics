import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Calculator,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Sun,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AuthProvider, BOOTSTRAPPED_ADMIN_EMAIL, useAuth } from '../context/AuthContext';
import { PreferencesProvider, usePreferences } from '../context/PreferencesContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { COMPANY_INFO, SERVICES, type CurrencyCode } from '../data/subulData';
import { localizeCompany } from '../data/translations';
import { formatNumberEn, toEnglishDigits } from '../utils/numerals';
import subulMarkImg from '../assets/images/subul_mark.png';
import OfficialInvoiceModal, {
  formatInvoiceDate,
  formatInvoiceRefCode,
  type InvoiceData,
} from '../components/OfficialInvoiceModal';
import AdminFinanceTools, {
  type FinanceSection,
  type IssueInvoicePayload,
  type SavedProfitRecord,
} from './AdminFinanceTools';

const HOME_URL = import.meta.env.BASE_URL || '/';

type RfqStatus = 'submitted' | 'in_review' | 'quoted' | 'closed';
type InvoiceSourceType = 'pricing' | 'profit' | 'manual';
type AdminSection =
  | 'overview'
  | 'requests'
  | 'clients'
  | 'invoices'
  | FinanceSection
  | 'admins';

const ADMIN_SECTIONS: AdminSection[] = [
  'overview',
  'requests',
  'clients',
  'pricing',
  'profit',
  'shipping',
  'invoices',
  'admins',
];

function getInitialAdminSection(): AdminSection {
  if (typeof window === 'undefined') return 'overview';
  const hash = window.location.hash.replace(/^#/, '') as AdminSection;
  return ADMIN_SECTIONS.includes(hash) ? hash : 'overview';
}

interface AdminInviteRecord {
  email: string;
  label: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

interface AdminRfqRecord {
  id: string;
  refCode: string;
  ownerId: string;
  ownerEmail: string;
  clientName: string;
  contact: string;
  location: string;
  budget: string;
  details: string;
  serviceTitles: string[];
  status: RfqStatus;
  adminNote: string;
  createdAt?: Timestamp | null;
}

interface AdminClientRecord {
  uid: string;
  displayName: string;
  email: string;
  organization: string;
  phone: string;
  createdAt?: Timestamp | null;
}

interface AdminInvoiceRecord {
  id: string;
  refCode: string;
  issueDate: string;
  sourceType: InvoiceSourceType;
  clientName: string;
  contact: string;
  location: string;
  currency: CurrencyCode;
  budget: string;
  totalAmount: number;
  netProfitAmount: number;
  details: string;
  serviceTitles: string[];
  adminNote: string;
  createdBy: string;
  createdAt?: Timestamp | null;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
}

const STATUS_META: Record<
  RfqStatus,
  { ar: string; en: string; className: string; barColor: string }
> = {
  submitted: {
    ar: 'تم الاستلام',
    en: 'Submitted',
    className:
      'text-[#0B1B2B] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
    barColor: '#0B1B2B',
  },
  in_review: {
    ar: 'قيد المراجعة',
    en: 'In Review',
    className:
      'text-[#8F6B2E] dark:text-[#E5C890] bg-[#FCF7EC] dark:bg-[#2A2212] border-[#E8D6AE] dark:border-[#6B5427]',
    barColor: '#C9A66B',
  },
  quoted: {
    ar: 'تم إصدار العرض',
    en: 'Quoted',
    className:
      'text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border-[#BBF7D0] dark:border-[#1E5E3A]',
    barColor: '#15803D',
  },
  closed: {
    ar: 'مغلق',
    en: 'Closed',
    className:
      'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',
    barColor: '#94A3B8',
  },
};

function formatDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  return toEnglishDigits(ts.toDate().toISOString().slice(0, 10));
}

function generateRfqRefCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SBL-${new Date().getFullYear()}-${num}`;
}

function sanitizeRefCode(raw?: string): string {
  const cleaned = toEnglishDigits(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 40);
  if (cleaned.length >= 4 && /^[A-Z0-9-]+$/.test(cleaned)) {
    return cleaned;
  }
  return formatInvoiceRefCode();
}

function sanitizeServiceTitles(list: string[]): string[] {
  return list
    .map((s) => toEnglishDigits(s).trim().slice(0, 160))
    .filter((s) => s.length > 0)
    .slice(0, 10);
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Number(n.toFixed(2))));
}

function clampNonNeg(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Number(n.toFixed(2)));
}

function safeFinite(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Number(n.toFixed(2));
}

function formatMoneyAmount(amount: number, currency: CurrencyCode): string {
  const decimals = Math.abs(amount - Math.round(amount)) < 0.005 ? 0 : 2;
  const formatted = formatNumberEn(amount, decimals);
  if (currency === 'USD') return `$${formatted}`;
  if (currency === 'SAR') return `${formatted} SAR`;
  return `${formatted} YER`;
}

function AdminLoginScreen() {
  const { signingIn, authError, signInWithGoogle } = useAuth();
  const { lang, isDark, isEn, toggleTheme, toggleLang } = usePreferences();
  const company = localizeCompany(lang);

  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#07131F] flex flex-col items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-md flex justify-end gap-2 mb-3">
        <button
          type="button"
          onClick={toggleLang}
          className="h-8 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
        >
          {isEn ? 'عربي' : 'EN'}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className="w-8 h-8 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
          aria-label={isDark ? 'Light mode' : 'Dark mode'}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="w-full max-w-md bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <div className="bg-[#0B1B2B] dark:bg-[#07131F] px-6 py-6 border-b border-[#C9A66B]/30 flex items-center gap-3.5">
          <div className="w-10 h-10 bg-white rounded-md p-1.5 flex items-center justify-center shrink-0">
            <img
              src={subulMarkImg}
              alt={company.name}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-base font-bold text-white leading-snug">
              {isEn ? 'Admin Console' : 'لوحة تحكم المشرف'}
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">{company.name}</p>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-[1.75]">
            {isEn
              ? 'This standalone page is restricted exclusively to authorized Subul Logistics administrators for managing RFQ requests and client accounts.'
              : 'هذه الصفحة مستقلة ومخصصة فقط لمشرفي شركة سُبُل للخدمات اللوجستية لإدارة طلبات عروض الأسعار (RFQ) وسجل العملاء المسجلين.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="px-4 py-3 text-xs font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={signInWithGoogle}
            className="w-full h-12 inline-flex items-center justify-center gap-3 px-5 bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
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
                  ? 'Verifying...'
                  : 'جارٍ التحقق...'
                : isEn
                  ? 'Admin Sign In with Google'
                  : 'دخول المشرف عبر حساب Google'}
            </span>
          </button>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
            <a
              href={HOME_URL}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0B1B2B] dark:hover:text-white transition-colors"
            >
              {isEn ? 'Go to public website →' : 'الانتقال إلى الصفحة الرئيسية للعملاء ←'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function AccessDeniedScreen() {
  const { user, signOutUser } = useAuth();
  const { isEn } = usePreferences();

  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#07131F] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg p-7 space-y-5 text-center">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-[#B83220] dark:text-[#F07A67]" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-bold text-[#0B1B2B] dark:text-white">
            {isEn ? 'Access Denied' : 'صلاحية الدخول غير متوفرة'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn ? 'The signed-in account (' : 'الحساب المسجل حالياً ('}
            <span dir="ltr" className="font-medium text-slate-800 dark:text-white">
              {user?.email}
            </span>
            {isEn
              ? ') does not have administrator permissions.'
              : ') لا يملك صلاحيات المشرف للوصول إلى هذه اللوحة.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={signOutUser}
            className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer"
          >
            {isEn ? 'Sign Out' : 'تسجيل الخروج'}
          </button>
          <a
            href={HOME_URL}
            className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors"
          >
            {isEn ? 'Return to Website' : 'العودة إلى الموقع'}
          </a>
        </div>
      </div>
    </div>
  );
}

function AdminDashboardShell() {
  const { authReady, user, isAdmin, isSuperAdmin, signOutUser } = useAuth();
  const { isDark, isEn, toggleTheme, toggleLang } = usePreferences();
  const [section, setSection] = useState<AdminSection>(getInitialAdminSection);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const navigateSection = useCallback(
    (next: AdminSection) => {
      const target: AdminSection = next === 'admins' && !isSuperAdmin ? 'overview' : next;
      setSection(target);
      const nextHash = `#${target}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [isSuperAdmin]
  );

  // Guard admins tab once auth resolves and keep Back/Forward synced with URL hash
  useEffect(() => {
    if (authReady && !isSuperAdmin && section === 'admins') {
      setSection('overview');
      if (window.location.hash === '#admins') {
        window.history.replaceState(null, '', '#overview');
      }
    }
  }, [authReady, isSuperAdmin, section]);

  useEffect(() => {
    const syncFromHash = () => {
      const parsed = getInitialAdminSection();
      setSection(parsed === 'admins' && !isSuperAdmin ? 'overview' : parsed);
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, [isSuperAdmin]);

  const [requests, setRequests] = useState<AdminRfqRecord[]>([]);
  const [clients, setClients] = useState<AdminClientRecord[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInviteRecord[]>([]);
  const [savedProfitRecords, setSavedProfitRecords] = useState<SavedProfitRecord[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Unified Delete Confirmation Modal
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [deletingAction, setDeletingAction] = useState(false);

  // Admins state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [editingAdminEmail, setEditingAdminEmail] = useState<string | null>(null);
  const [editingAdminLabel, setEditingAdminLabel] = useState('');
  const [savingAdminLabel, setSavingAdminLabel] = useState(false);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);

  // Filters
  const [rfqSearch, setRfqSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RfqStatus>('all');
  const [clientSearch, setClientSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // RFQ Drawer (Full Edit) & Create Modal
  const [activeRfqId, setActiveRfqId] = useState<string | null>(null);
  const [editRfqClient, setEditRfqClient] = useState('');
  const [editRfqContact, setEditRfqContact] = useState('');
  const [editRfqLocation, setEditRfqLocation] = useState('');
  const [editRfqBudget, setEditRfqBudget] = useState('');
  const [editRfqDetails, setEditRfqDetails] = useState('');
  const [editRfqServices, setEditRfqServices] = useState<string[]>([]);
  const [editStatus, setEditStatus] = useState<RfqStatus>('submitted');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [rfqCreateOpen, setRfqCreateOpen] = useState(false);
  const [newRfqClient, setNewRfqClient] = useState('');
  const [newRfqContact, setNewRfqContact] = useState('');
  const [newRfqLocation, setNewRfqLocation] = useState('المكلا — حضرموت');
  const [newRfqBudget, setNewRfqBudget] = useState('');
  const [newRfqDetails, setNewRfqDetails] = useState('');
  const [newRfqServices, setNewRfqServices] = useState<string[]>([]);
  const [newRfqStatus, setNewRfqStatus] = useState<RfqStatus>('submitted');
  const [newRfqNote, setNewRfqNote] = useState('');
  const [creatingRfq, setCreatingRfq] = useState(false);

  // Client Add / Edit Modal
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClientUid, setEditingClientUid] = useState<string | null>(null);
  const [clientFormName, setClientFormName] = useState('');
  const [clientFormEmail, setClientFormEmail] = useState('');
  const [clientFormOrg, setClientFormOrg] = useState('');
  const [clientFormPhone, setClientFormPhone] = useState('');
  const [savingClient, setSavingClient] = useState(false);

  // Profit & Invoice state
  const [savingProfit, setSavingProfit] = useState(false);
  const [issuingInvoice, setIssuingInvoice] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<InvoiceData | null>(null);

  // Invoice Add / Edit Modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [invFormClient, setInvFormClient] = useState('');
  const [invFormContact, setInvFormContact] = useState('');
  const [invFormLocation, setInvFormLocation] = useState('المكلا — حضرموت');
  const [invFormCurrency, setInvFormCurrency] = useState<CurrencyCode>('USD');
  const [invFormIssueDate, setInvFormIssueDate] = useState(formatInvoiceDate());
  const [invFormBudget, setInvFormBudget] = useState('');
  const [invFormTotal, setInvFormTotal] = useState('0');
  const [invFormNetProfit, setInvFormNetProfit] = useState('0');
  const [invFormDetails, setInvFormDetails] = useState('');
  const [invFormServices, setInvFormServices] = useState<string[]>([]);
  const [invFormNote, setInvFormNote] = useState('');
  const [savingInvoiceForm, setSavingInvoiceForm] = useState(false);

  const statusLabel = (st: RfqStatus) => (isEn ? STATUS_META[st].en : STATUS_META[st].ar);
  const invoiceSourceLabel = (src: InvoiceSourceType) => {
    if (src === 'pricing') return isEn ? 'Pricing' : 'قسم التسعير';
    if (src === 'profit') return isEn ? 'Net Profit' : 'صافي الربح';
    return isEn ? 'Manual' : 'يدوية';
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDialog && !deletingAction) {
        setConfirmDialog(null);
      } else if (invoiceModalOpen && !savingInvoiceForm) {
        setInvoiceModalOpen(false);
      } else if (clientModalOpen && !savingClient) {
        setClientModalOpen(false);
      } else if (rfqCreateOpen && !creatingRfq) {
        setRfqCreateOpen(false);
      } else if (activeRfqId && !activeInvoice) {
        setActiveRfqId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmDialog,
    deletingAction,
    invoiceModalOpen,
    savingInvoiceForm,
    clientModalOpen,
    savingClient,
    rfqCreateOpen,
    creatingRfq,
    activeRfqId,
    activeInvoice,
  ]);

  const loadAllData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [rfqSnap, clientsSnap, profitSnap, invoicesSnap, invitesSnap] = await Promise.all([
        getDocs(query(collection(db, 'rfqRequests'), limit(100))),
        getDocs(query(collection(db, 'userProfiles'), limit(100))),
        getDocs(query(collection(db, 'adminProfitRecords'), limit(100))),
        getDocs(query(collection(db, 'adminInvoices'), limit(100))),
        isSuperAdmin
          ? getDocs(query(collection(db, 'adminEmails'), limit(50)))
          : Promise.resolve(null),
      ]);

      const loadedRfqs: AdminRfqRecord[] = rfqSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          refCode: toEnglishDigits(String(data.refCode ?? '')),
          ownerId: String(data.ownerId ?? ''),
          ownerEmail: String(data.ownerEmail ?? ''),
          clientName: String(data.clientName ?? ''),
          contact: toEnglishDigits(String(data.contact ?? '')),
          location: String(data.location ?? ''),
          budget: toEnglishDigits(String(data.budget ?? '')),
          details: toEnglishDigits(String(data.details ?? '')),
          serviceTitles: Array.isArray(data.serviceTitles)
            ? data.serviceTitles.map((x) => String(x))
            : [],
          status: (['submitted', 'in_review', 'quoted', 'closed'].includes(data.status)
            ? data.status
            : 'submitted') as RfqStatus,
          adminNote: String(data.adminNote ?? ''),
          createdAt: data.createdAt ?? null,
        };
      });

      loadedRfqs.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setRequests(loadedRfqs);

      const loadedClients: AdminClientRecord[] = clientsSnap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? ''),
          email: String(data.email ?? ''),
          organization: String(data.organization ?? ''),
          phone: toEnglishDigits(String(data.phone ?? '')),
          createdAt: data.createdAt ?? null,
        };
      });
      loadedClients.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setClients(loadedClients);

      const loadedProfits: SavedProfitRecord[] = profitSnap.docs.map((d) => {
        const data = d.data();
        const cur = (['USD', 'SAR', 'YER'].includes(data.currency)
          ? data.currency
          : 'USD') as CurrencyCode;
        return {
          id: d.id,
          title: String(data.title ?? ''),
          currency: cur,
          revenue: Number(data.revenue ?? 0),
          discount: Number(data.discount ?? 0),
          goodsCost: Number(data.goodsCost ?? 0),
          shippingCost: Number(data.shippingCost ?? 0),
          warehouseQaCost: Number(data.warehouseQaCost ?? 0),
          operationsCost: Number(data.operationsCost ?? 0),
          commissionsCost: Number(data.commissionsCost ?? 0),
          taxPct: Number(data.taxPct ?? 0),
          contingencyPct: Number(data.contingencyPct ?? 0),
          netRevenue: Number(data.netRevenue ?? 0),
          totalCost: Number(data.totalCost ?? 0),
          grossProfit: Number(data.grossProfit ?? 0),
          netProfit: Number(data.netProfit ?? 0),
          netMarginPct: Number(data.netMarginPct ?? 0),
          roiPct: Number(data.roiPct ?? 0),
          breakEven: Number(data.breakEven ?? 0),
          enableSplit: Boolean(data.enableSplit),
          reservePct: Number(data.reservePct ?? 0),
          supervisorPct: Number(data.supervisorPct ?? 0),
          partnerPct: Number(data.partnerPct ?? 0),
          notes: String(data.notes ?? ''),
          createdBy: String(data.createdBy ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      loadedProfits.sort(
        (a, b) =>
          (b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0) -
          (a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0)
      );
      setSavedProfitRecords(loadedProfits);

      const loadedInvoices: AdminInvoiceRecord[] = invoicesSnap.docs.map((d) => {
        const data = d.data();
        const cur = (['USD', 'SAR', 'YER'].includes(data.currency)
          ? data.currency
          : 'USD') as CurrencyCode;
        const src = (['pricing', 'profit', 'manual'].includes(data.sourceType)
          ? data.sourceType
          : 'manual') as InvoiceSourceType;
        return {
          id: d.id,
          refCode: toEnglishDigits(String(data.refCode ?? '')),
          issueDate: toEnglishDigits(String(data.issueDate ?? '')),
          sourceType: src,
          clientName: String(data.clientName ?? ''),
          contact: toEnglishDigits(String(data.contact ?? '')),
          location: String(data.location ?? ''),
          currency: cur,
          budget: toEnglishDigits(String(data.budget ?? '')),
          totalAmount: Number(data.totalAmount ?? 0),
          netProfitAmount: Number(data.netProfitAmount ?? 0),
          details: toEnglishDigits(String(data.details ?? '')),
          serviceTitles: Array.isArray(data.serviceTitles)
            ? data.serviceTitles.map((x) => String(x))
            : [],
          adminNote: String(data.adminNote ?? ''),
          createdBy: String(data.createdBy ?? ''),
          createdAt: data.createdAt ?? null,
        };
      });
      loadedInvoices.sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );
      setInvoices(loadedInvoices);

      if (invitesSnap) {
        const loadedInvites: AdminInviteRecord[] = invitesSnap.docs.map((d) => {
          const data = d.data();
          return {
            email: String(data.email ?? d.id),
            label: String(data.label ?? ''),
            addedBy: String(data.addedBy ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        loadedInvites.sort(
          (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
        setAdminInvites(loadedInvites);
      }
    } catch (error) {
      setErrorMsg(
        isEn
          ? 'Could not load dashboard data. Please try again.'
          : 'تعذر تحميل بيانات لوحة التحكم، يرجى المحاولة مجدداً.'
      );
      try {
        handleFirestoreError(error, OperationType.LIST, 'rfqRequests');
      } catch {
        // Logged
      }
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, isSuperAdmin, isEn]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadAllData();
    }
  }, [authReady, user, isAdmin, loadAllData]);

  const activeRfq = useMemo(
    () => requests.find((r) => r.id === activeRfqId) ?? null,
    [requests, activeRfqId]
  );

  const openRfqDrawer = (record: AdminRfqRecord) => {
    setActiveRfqId(record.id);
    setEditRfqClient(record.clientName);
    setEditRfqContact(record.contact);
    setEditRfqLocation(record.location);
    setEditRfqBudget(record.budget);
    setEditRfqDetails(record.details);
    setEditRfqServices(record.serviceTitles);
    setEditStatus(record.status);
    setEditNote(record.adminNote);
    setFeedbackMsg('');
    setErrorMsg('');
  };

  const openInvoiceCopyFromRfq = (record: AdminRfqRecord) => {
    setActiveInvoice({
      refCode: record.refCode,
      issueDate: formatInvoiceDate(record.createdAt?.toDate ? record.createdAt.toDate() : null),
      clientName: record.clientName,
      contact: record.contact,
      location: record.location,
      budget: record.budget,
      details: record.details,
      serviceTitles: record.serviceTitles,
      adminNote: record.adminNote,
    });
  };

  const openInvoiceCopyFromSaved = (inv: AdminInvoiceRecord) => {
    setActiveInvoice({
      refCode: inv.refCode,
      issueDate: inv.issueDate,
      clientName: inv.clientName,
      contact: inv.contact,
      location: inv.location,
      budget: inv.budget || formatMoneyAmount(inv.totalAmount, inv.currency),
      details: inv.details,
      serviceTitles: inv.serviceTitles,
      adminNote: inv.adminNote,
    });
  };

  const executeConfirmDialog = async () => {
    if (!confirmDialog) return;
    setDeletingAction(true);
    try {
      await confirmDialog.onConfirm();
      setConfirmDialog(null);
    } finally {
      setDeletingAction(false);
    }
  };

  // --- RFQ CRUD ---
  const handleCreateRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    const clientName = toEnglishDigits(newRfqClient).trim().slice(0, 160);
    const contact = toEnglishDigits(newRfqContact).trim().slice(0, 160);
    const location = toEnglishDigits(newRfqLocation).trim().slice(0, 200);
    const budget = toEnglishDigits(newRfqBudget).trim().slice(0, 80);
    const details = toEnglishDigits(newRfqDetails).trim().slice(0, 3000);
    const serviceTitles = sanitizeServiceTitles(newRfqServices);
    const adminNote = toEnglishDigits(newRfqNote).trim().slice(0, 1000);

    setErrorMsg('');
    setFeedbackMsg('');

    if (!clientName || !location || !details) {
      setErrorMsg(
        isEn
          ? 'Please fill in client name, location, and request details.'
          : 'يرجى تعبئة اسم العميل والموقع وتفاصيل الطلب.'
      );
      return;
    }
    if (contact.length < 5) {
      setErrorMsg(
        isEn
          ? 'Contact number/email must be at least 5 characters.'
          : 'يرجى إدخال وسيلة تواصل صحيحة (5 أحرف أو أرقام على الأقل).'
      );
      return;
    }

    setCreatingRfq(true);
    const refCode = generateRfqRefCode();
    try {
      const ref = await addDoc(collection(db, 'rfqRequests'), {
        refCode,
        ownerId: user.uid,
        ownerEmail: user.email.slice(0, 200),
        clientName,
        contact,
        location,
        budget,
        details,
        serviceTitles,
        status: newRfqStatus,
        adminNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRequests((prev) => [
        {
          id: ref.id,
          refCode,
          ownerId: user.uid,
          ownerEmail: user.email!,
          clientName,
          contact,
          location,
          budget,
          details,
          serviceTitles,
          status: newRfqStatus,
          adminNote,
          createdAt: null,
        },
        ...prev,
      ]);
      setRfqCreateOpen(false);
      setNewRfqClient('');
      setNewRfqContact('');
      setNewRfqLocation('المكلا — حضرموت');
      setNewRfqBudget('');
      setNewRfqDetails('');
      setNewRfqServices([]);
      setNewRfqStatus('submitted');
      setNewRfqNote('');
      setFeedbackMsg(
        isEn ? `Created RFQ ${refCode}.` : `تمت إضافة الطلب الجديد برقم ${refCode}.`
      );
    } catch (error) {
      setErrorMsg(isEn ? 'Failed to create RFQ request.' : 'تعذر إضافة الطلب الجديد.');
      try {
        handleFirestoreError(error, OperationType.CREATE, 'rfqRequests');
      } catch {
        // Logged
      }
    } finally {
      setCreatingRfq(false);
    }
  };

  const handleSaveRfqUpdate = async () => {
    if (!activeRfq) return;
    const clientName = toEnglishDigits(editRfqClient).trim().slice(0, 160);
    const contact = toEnglishDigits(editRfqContact).trim().slice(0, 160);
    const location = toEnglishDigits(editRfqLocation).trim().slice(0, 200);
    const budget = toEnglishDigits(editRfqBudget).trim().slice(0, 80);
    const details = toEnglishDigits(editRfqDetails).trim().slice(0, 3000);
    const serviceTitles = sanitizeServiceTitles(editRfqServices);
    const safeNote = toEnglishDigits(editNote).trim().slice(0, 1000);

    setErrorMsg('');
    setFeedbackMsg('');

    if (!clientName || !location || !details) {
      setErrorMsg(
        isEn
          ? 'Client name, location, and details cannot be empty.'
          : 'لا يمكن ترك اسم العميل أو الموقع أو التفاصيل فارغة.'
      );
      return;
    }
    if (contact.length < 5) {
      setErrorMsg(
        isEn
          ? 'Contact must be at least 5 characters.'
          : 'يجب أن لا تقل بيانات التواصل عن 5 أحرف أو أرقام.'
      );
      return;
    }

    setSaving(true);
    const path = `rfqRequests/${activeRfq.id}`;
    try {
      await updateDoc(doc(db, 'rfqRequests', activeRfq.id), {
        clientName,
        contact,
        location,
        budget,
        details,
        serviceTitles,
        status: editStatus,
        adminNote: safeNote,
        updatedAt: serverTimestamp(),
      });
      setRequests((prev) =>
        prev.map((r) =>
          r.id === activeRfq.id
            ? {
                ...r,
                clientName,
                contact,
                location,
                budget,
                details,
                serviceTitles,
                status: editStatus,
                adminNote: safeNote,
              }
            : r
        )
      );
      setFeedbackMsg(
        isEn
          ? `Saved updates for ${activeRfq.refCode}.`
          : `تم حفظ جميع التعديلات على الطلب ${activeRfq.refCode}.`
      );
    } catch (error) {
      setErrorMsg(isEn ? 'Failed to save updates.' : 'تعذر حفظ تعديلات الطلب.');
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch {
        // Logged
      }
    } finally {
      setSaving(false);
    }
  };

  const requestDeleteRfq = (record: AdminRfqRecord) => {
    setConfirmDialog({
      title: isEn ? 'Confirm Request Deletion' : 'تأكيد حذف الطلب',
      message: isEn
        ? `Are you sure you want to permanently delete RFQ "${record.refCode}" (${record.clientName})? This action cannot be undone.`
        : `هل أنت متأكد من حذف الطلب "${record.refCode}" (${record.clientName}) نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`,
      confirmLabel: isEn ? 'Delete Permanently' : 'حذف نهائي',
      onConfirm: async () => {
        const path = `rfqRequests/${record.id}`;
        try {
          await deleteDoc(doc(db, 'rfqRequests', record.id));
          setRequests((prev) => prev.filter((r) => r.id !== record.id));
          if (activeRfqId === record.id) setActiveRfqId(null);
          setFeedbackMsg(
            isEn ? `Deleted request ${record.refCode}.` : `تم حذف الطلب ${record.refCode}.`
          );
        } catch (error) {
          setErrorMsg(isEn ? 'Failed to delete request.' : 'تعذر حذف الطلب.');
          try {
            handleFirestoreError(error, OperationType.DELETE, path);
          } catch {
            // Logged
          }
        }
      },
    });
  };

  // --- Clients CRUD ---
  const openAddClientModal = () => {
    setEditingClientUid(null);
    setClientFormName('');
    setClientFormEmail('');
    setClientFormOrg('');
    setClientFormPhone('');
    setErrorMsg('');
    setClientModalOpen(true);
  };

  const openEditClientModal = (client: AdminClientRecord) => {
    setEditingClientUid(client.uid);
    setClientFormName(client.displayName);
    setClientFormEmail(client.email);
    setClientFormOrg(client.organization);
    setClientFormPhone(client.phone);
    setErrorMsg('');
    setClientModalOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = toEnglishDigits(clientFormName).trim().slice(0, 100);
    const email = toEnglishDigits(clientFormEmail).trim().toLowerCase().slice(0, 200);
    const organization = toEnglishDigits(clientFormOrg).trim().slice(0, 150);
    const phone = toEnglishDigits(clientFormPhone).trim().slice(0, 40);
    const emailPattern = /^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/;

    setErrorMsg('');
    setFeedbackMsg('');

    if (!displayName) {
      setErrorMsg(isEn ? 'Client name is required.' : 'يرجى إدخال اسم العميل.');
      return;
    }
    if (!emailPattern.test(email)) {
      setErrorMsg(isEn ? 'Please enter a valid email address.' : 'يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setSavingClient(true);
    try {
      if (editingClientUid) {
        const path = `userProfiles/${editingClientUid}`;
        await updateDoc(doc(db, 'userProfiles', editingClientUid), {
          displayName,
          email,
          organization,
          phone,
          updatedAt: serverTimestamp(),
        });
        setClients((prev) =>
          prev.map((c) =>
            c.uid === editingClientUid ? { ...c, displayName, email, organization, phone } : c
          )
        );
        setFeedbackMsg(
          isEn ? `Updated client "${displayName}".` : `تم تعديل بيانات العميل "${displayName}".`
        );
      } else {
        const newId = `manual-${Date.now()}`;
        const path = `userProfiles/${newId}`;
        await setDoc(doc(db, 'userProfiles', newId), {
          uid: newId,
          displayName,
          email,
          organization,
          phone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setClients((prev) => [
          { uid: newId, displayName, email, organization, phone, createdAt: null },
          ...prev,
        ]);
        setFeedbackMsg(
          isEn ? `Added client "${displayName}".` : `تمت إضافة العميل "${displayName}" بنجاح.`
        );
        void path;
      }
      setClientModalOpen(false);
    } catch (error) {
      setErrorMsg(
        isEn ? 'Could not save client record.' : 'تعذر حفظ بيانات العميل.'
      );
      try {
        handleFirestoreError(
          error,
          editingClientUid ? OperationType.UPDATE : OperationType.CREATE,
          editingClientUid ? `userProfiles/${editingClientUid}` : 'userProfiles'
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingClient(false);
    }
  };

  const requestDeleteClient = (client: AdminClientRecord) => {
    setConfirmDialog({
      title: isEn ? 'Confirm Client Deletion' : 'تأكيد حذف العميل',
      message: isEn
        ? `Are you sure you want to permanently delete client "${client.displayName}" (${client.email})?`
        : `هل أنت متأكد من حذف العميل "${client.displayName}" (${client.email})؟ لا يمكن التراجع عن الحذف.`,
      confirmLabel: isEn ? 'Delete Client' : 'حذف العميل',
      onConfirm: async () => {
        const path = `userProfiles/${client.uid}`;
        try {
          await deleteDoc(doc(db, 'userProfiles', client.uid));
          setClients((prev) => prev.filter((c) => c.uid !== client.uid));
          setFeedbackMsg(
            isEn ? `Deleted client "${client.displayName}".` : `تم حذف العميل "${client.displayName}".`
          );
        } catch (error) {
          setErrorMsg(isEn ? 'Failed to delete client.' : 'تعذر حذف سجل العميل.');
          try {
            handleFirestoreError(error, OperationType.DELETE, path);
          } catch {
            // Logged
          }
        }
      },
    });
  };

  // --- Saved Net Profit Operations CRUD ---
  const handleSaveProfitRecord = async (
    payload: Omit<SavedProfitRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    existingId: string | null
  ): Promise<boolean> => {
    if (!user || !user.email) return false;
    const title = toEnglishDigits(payload.title).trim().slice(0, 160);
    if (!title) {
      setErrorMsg(
        isEn
          ? 'Please enter an operation title before saving.'
          : 'يرجى إدخال اسم العملية / المشروع قبل الحفظ.'
      );
      return false;
    }

    const sanitized = {
      title,
      currency: (['USD', 'SAR', 'YER'].includes(payload.currency)
        ? payload.currency
        : 'USD') as CurrencyCode,
      revenue: clampNonNeg(payload.revenue),
      discount: clampNonNeg(payload.discount),
      goodsCost: clampNonNeg(payload.goodsCost),
      shippingCost: clampNonNeg(payload.shippingCost),
      warehouseQaCost: clampNonNeg(payload.warehouseQaCost),
      operationsCost: clampNonNeg(payload.operationsCost),
      commissionsCost: clampNonNeg(payload.commissionsCost),
      taxPct: clampPct(payload.taxPct),
      contingencyPct: clampPct(payload.contingencyPct),
      netRevenue: clampNonNeg(payload.netRevenue),
      totalCost: clampNonNeg(payload.totalCost),
      grossProfit: safeFinite(payload.grossProfit),
      netProfit: safeFinite(payload.netProfit),
      netMarginPct: safeFinite(payload.netMarginPct),
      roiPct: safeFinite(payload.roiPct),
      breakEven: clampNonNeg(payload.breakEven),
      enableSplit: Boolean(payload.enableSplit),
      reservePct: clampPct(payload.reservePct),
      supervisorPct: clampPct(payload.supervisorPct),
      partnerPct: clampPct(payload.partnerPct),
      notes: toEnglishDigits(payload.notes || '').trim().slice(0, 1000),
    };

    setSavingProfit(true);
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      if (existingId) {
        const path = `adminProfitRecords/${existingId}`;
        await updateDoc(doc(db, 'adminProfitRecords', existingId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setSavedProfitRecords((prev) =>
          prev.map((rec) => (rec.id === existingId ? { ...rec, ...sanitized } : rec))
        );
        setFeedbackMsg(
          isEn
            ? `Updated saved profit calculation "${title}".`
            : `تم تحديث عملية حساب صافي الربح "${title}" بنجاح.`
        );
        void path;
      } else {
        const ref = await addDoc(collection(db, 'adminProfitRecords'), {
          ...sanitized,
          createdBy: user.email.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSavedProfitRecords((prev) => [
          {
            id: ref.id,
            ...sanitized,
            createdBy: user.email!,
            createdAt: null,
            updatedAt: null,
          },
          ...prev,
        ]);
        setFeedbackMsg(
          isEn
            ? `Saved profit calculation "${title}" to database.`
            : `تم حفظ عملية حساب صافي الربح "${title}" ونتائجها بنجاح.`
        );
      }
      return true;
    } catch (error) {
      setErrorMsg(
        isEn
          ? 'Could not save net profit calculation.'
          : 'تعذر حفظ عملية حساب صافي الربح، يرجى المحاولة مجدداً.'
      );
      try {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          existingId ? `adminProfitRecords/${existingId}` : 'adminProfitRecords'
        );
      } catch {
        // Logged
      }
      return false;
    } finally {
      setSavingProfit(false);
    }
  };

  const requestDeleteProfitRecord = (record: SavedProfitRecord) => {
    setConfirmDialog({
      title: isEn ? 'Confirm Profit Record Deletion' : 'تأكيد حذف عملية صافي الربح',
      message: isEn
        ? `Are you sure you want to permanently delete "${record.title}"?`
        : `هل أنت متأكد من حذف العملية المحفوظة "${record.title}" نهائياً؟`,
      confirmLabel: isEn ? 'Delete Record' : 'حذف السجل',
      onConfirm: async () => {
        const path = `adminProfitRecords/${record.id}`;
        try {
          await deleteDoc(doc(db, 'adminProfitRecords', record.id));
          setSavedProfitRecords((prev) => prev.filter((r) => r.id !== record.id));
          setFeedbackMsg(
            isEn ? `Deleted "${record.title}".` : `تم حذف سجل صافي الربح "${record.title}".`
          );
        } catch (error) {
          setErrorMsg(isEn ? 'Failed to delete record.' : 'تعذر حذف السجل.');
          try {
            handleFirestoreError(error, OperationType.DELETE, path);
          } catch {
            // Logged
          }
        }
      },
    });
  };

  // --- Official Invoices CRUD ---
  const handleIssueInvoice = async (payload: IssueInvoicePayload): Promise<void> => {
    if (!user || !user.email) return;

    const refCode = sanitizeRefCode(payload.refCode);
    const issueDate = toEnglishDigits(formatInvoiceDate());
    const clientName =
      toEnglishDigits(payload.clientName).trim().slice(0, 160) ||
      (isEn ? 'Subul Logistics Client' : 'عميل شركة سُبُل');
    const contact = toEnglishDigits(payload.contact || '').trim().slice(0, 160);
    const location =
      toEnglishDigits(payload.location || '').trim().slice(0, 200) || 'المكلا — حضرموت';
    const currency: CurrencyCode = ['USD', 'SAR', 'YER'].includes(payload.currency)
      ? payload.currency
      : 'USD';
    const totalAmount = clampNonNeg(payload.totalAmount);
    const netProfitAmount = safeFinite(payload.netProfitAmount);
    const budget =
      toEnglishDigits(payload.budget || '').trim().slice(0, 80) ||
      formatMoneyAmount(totalAmount, currency);
    const details =
      toEnglishDigits(payload.details || '').trim().slice(0, 3000) ||
      `فاتورة رسمية صادرة من لوحة إشراف شركة سُبُل — الإجمالي: ${formatMoneyAmount(totalAmount, currency)}`;
    const serviceTitles = sanitizeServiceTitles(payload.serviceTitles || []);
    const adminNote = toEnglishDigits(payload.adminNote || '').trim().slice(0, 1000);

    setIssuingInvoice(true);
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      const ref = await addDoc(collection(db, 'adminInvoices'), {
        refCode,
        issueDate,
        sourceType: payload.sourceType,
        clientName,
        contact,
        location,
        currency,
        budget,
        totalAmount,
        netProfitAmount,
        details,
        serviceTitles,
        adminNote,
        createdBy: user.email.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const savedInv: AdminInvoiceRecord = {
        id: ref.id,
        refCode,
        issueDate,
        sourceType: payload.sourceType,
        clientName,
        contact,
        location,
        currency,
        budget,
        totalAmount,
        netProfitAmount,
        details,
        serviceTitles,
        adminNote,
        createdBy: user.email,
        createdAt: null,
      };
      setInvoices((prev) => [savedInv, ...prev]);
      setFeedbackMsg(
        isEn
          ? `Issued and saved invoice ${refCode}.`
          : `تم إصدار وحفظ الفاتورة الرسمية بنجاح برقم ${refCode}.`
      );
      openInvoiceCopyFromSaved(savedInv);
    } catch (error) {
      setErrorMsg(
        isEn
          ? 'Could not issue and save the invoice. Please try again.'
          : 'تعذر إصدار وحفظ الفاتورة، يرجى المحاولة مجدداً.'
      );
      try {
        handleFirestoreError(error, OperationType.CREATE, 'adminInvoices');
      } catch {
        // Logged
      }
    } finally {
      setIssuingInvoice(false);
    }
  };

  const openAddInvoiceModal = () => {
    setEditingInvoiceId(null);
    setInvFormClient('');
    setInvFormContact('');
    setInvFormLocation('المكلا — حضرموت');
    setInvFormCurrency('USD');
    setInvFormIssueDate(toEnglishDigits(formatInvoiceDate()));
    setInvFormBudget('');
    setInvFormTotal('0');
    setInvFormNetProfit('0');
    setInvFormDetails('');
    setInvFormServices([]);
    setInvFormNote('');
    setErrorMsg('');
    setInvoiceModalOpen(true);
  };

  const openEditInvoiceModal = (inv: AdminInvoiceRecord) => {
    setEditingInvoiceId(inv.id);
    setInvFormClient(inv.clientName);
    setInvFormContact(inv.contact);
    setInvFormLocation(inv.location);
    setInvFormCurrency(inv.currency);
    setInvFormIssueDate(inv.issueDate);
    setInvFormBudget(inv.budget);
    setInvFormTotal(String(inv.totalAmount));
    setInvFormNetProfit(String(inv.netProfitAmount));
    setInvFormDetails(inv.details);
    setInvFormServices(inv.serviceTitles);
    setInvFormNote(inv.adminNote);
    setErrorMsg('');
    setInvoiceModalOpen(true);
  };

  const handleSaveInvoiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    const clientName = toEnglishDigits(invFormClient).trim().slice(0, 160);
    const contact = toEnglishDigits(invFormContact).trim().slice(0, 160);
    const location = toEnglishDigits(invFormLocation).trim().slice(0, 200);
    const issueDate = toEnglishDigits(invFormIssueDate).trim().slice(0, 20) || formatInvoiceDate();
    const totalAmount = clampNonNeg(Number(toEnglishDigits(invFormTotal)) || 0);
    const netProfitAmount = safeFinite(Number(toEnglishDigits(invFormNetProfit)) || 0);
    const budget =
      toEnglishDigits(invFormBudget).trim().slice(0, 80) ||
      formatMoneyAmount(totalAmount, invFormCurrency);
    const details = toEnglishDigits(invFormDetails).trim().slice(0, 3000);
    const serviceTitles = sanitizeServiceTitles(invFormServices);
    const adminNote = toEnglishDigits(invFormNote).trim().slice(0, 1000);

    setErrorMsg('');
    setFeedbackMsg('');

    if (!clientName || !details) {
      setErrorMsg(
        isEn
          ? 'Client name and invoice details are required.'
          : 'يرجى إدخال اسم العميل وتفاصيل الفاتورة.'
      );
      return;
    }

    setSavingInvoiceForm(true);
    try {
      if (editingInvoiceId) {
        const existing = invoices.find((x) => x.id === editingInvoiceId);
        const path = `adminInvoices/${editingInvoiceId}`;
        await updateDoc(doc(db, 'adminInvoices', editingInvoiceId), {
          issueDate,
          sourceType: existing?.sourceType ?? 'manual',
          clientName,
          contact,
          location,
          currency: invFormCurrency,
          budget,
          totalAmount,
          netProfitAmount,
          details,
          serviceTitles,
          adminNote,
          updatedAt: serverTimestamp(),
        });
        setInvoices((prev) =>
          prev.map((x) =>
            x.id === editingInvoiceId
              ? {
                  ...x,
                  issueDate,
                  clientName,
                  contact,
                  location,
                  currency: invFormCurrency,
                  budget,
                  totalAmount,
                  netProfitAmount,
                  details,
                  serviceTitles,
                  adminNote,
                }
              : x
          )
        );
        setFeedbackMsg(
          isEn
            ? `Updated invoice ${existing?.refCode ?? ''}.`
            : `تم تعديل الفاتورة ${existing?.refCode ?? ''} بنجاح.`
        );
        void path;
      } else {
        const refCode = formatInvoiceRefCode();
        const ref = await addDoc(collection(db, 'adminInvoices'), {
          refCode,
          issueDate,
          sourceType: 'manual' as InvoiceSourceType,
          clientName,
          contact,
          location,
          currency: invFormCurrency,
          budget,
          totalAmount,
          netProfitAmount,
          details,
          serviceTitles,
          adminNote,
          createdBy: user.email.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const newInv: AdminInvoiceRecord = {
          id: ref.id,
          refCode,
          issueDate,
          sourceType: 'manual',
          clientName,
          contact,
          location,
          currency: invFormCurrency,
          budget,
          totalAmount,
          netProfitAmount,
          details,
          serviceTitles,
          adminNote,
          createdBy: user.email,
          createdAt: null,
        };
        setInvoices((prev) => [newInv, ...prev]);
        setFeedbackMsg(
          isEn ? `Created invoice ${refCode}.` : `تم إنشاء وحفظ الفاتورة الجديدة برقم ${refCode}.`
        );
      }
      setInvoiceModalOpen(false);
    } catch (error) {
      setErrorMsg(
        isEn ? 'Could not save invoice.' : 'تعذر حفظ الفاتورة.'
      );
      try {
        handleFirestoreError(
          error,
          editingInvoiceId ? OperationType.UPDATE : OperationType.CREATE,
          editingInvoiceId ? `adminInvoices/${editingInvoiceId}` : 'adminInvoices'
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingInvoiceForm(false);
    }
  };

  const requestDeleteInvoice = (inv: AdminInvoiceRecord) => {
    setConfirmDialog({
      title: isEn ? 'Confirm Invoice Deletion' : 'تأكيد حذف الفاتورة',
      message: isEn
        ? `Are you sure you want to permanently delete invoice "${inv.refCode}" (${inv.clientName})?`
        : `هل أنت متأكد من حذف الفاتورة "${inv.refCode}" (${inv.clientName}) نهائياً؟ لا يمكن التراجع عن الحذف.`,
      confirmLabel: isEn ? 'Delete Invoice' : 'حذف الفاتورة',
      onConfirm: async () => {
        const path = `adminInvoices/${inv.id}`;
        try {
          await deleteDoc(doc(db, 'adminInvoices', inv.id));
          setInvoices((prev) => prev.filter((x) => x.id !== inv.id));
          setFeedbackMsg(
            isEn ? `Deleted invoice ${inv.refCode}.` : `تم حذف الفاتورة ${inv.refCode}.`
          );
        } catch (error) {
          setErrorMsg(isEn ? 'Failed to delete invoice.' : 'تعذر حذف الفاتورة.');
          try {
            handleFirestoreError(error, OperationType.DELETE, path);
          } catch {
            // Logged
          }
        }
      },
    });
  };

  // --- Admins CRUD ---
  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSuperAdmin || !user.email) return;

    const normalizedEmail = newAdminEmail.trim().toLowerCase().slice(0, 200);
    const safeLabel = toEnglishDigits(newAdminLabel).trim().slice(0, 100);
    const emailPattern = /^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/;

    setErrorMsg('');
    setFeedbackMsg('');

    if (!emailPattern.test(normalizedEmail)) {
      setErrorMsg(
        isEn
          ? 'Please enter a valid Google email address.'
          : 'يرجى إدخال بريد إلكتروني صحيح (حساب Google).'
      );
      return;
    }

    if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      setErrorMsg(
        isEn
          ? 'This email is already the primary Super Admin.'
          : 'هذا البريد هو بالفعل المالك الرئيسي للوحة التحكم.'
      );
      return;
    }

    if (adminInvites.some((a) => a.email === normalizedEmail)) {
      setErrorMsg(
        isEn
          ? 'This email already has admin access.'
          : 'هذا البريد يمتلك صلاحية الدخول مسبقاً.'
      );
      return;
    }

    setAddingAdmin(true);
    const path = `adminEmails/${normalizedEmail}`;
    try {
      await setDoc(doc(db, 'adminEmails', normalizedEmail), {
        email: normalizedEmail,
        label: safeLabel,
        addedBy: user.email.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      setAdminInvites((prev) => [
        { email: normalizedEmail, label: safeLabel, addedBy: user.email!, createdAt: null },
        ...prev,
      ]);
      setNewAdminEmail('');
      setNewAdminLabel('');
      setFeedbackMsg(
        isEn
          ? `Granted admin access to ${normalizedEmail}.`
          : `تم منح صلاحية المشرف للبريد ${normalizedEmail} بنجاح.`
      );
    } catch (error) {
      setErrorMsg(
        isEn
          ? 'Could not add admin email. Please try again.'
          : 'تعذر إضافة المشرف حالياً، يرجى إعادة المحاولة.'
      );
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch {
        // Logged
      }
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleSaveAdminLabel = async (email: string) => {
    if (!isSuperAdmin) return;
    const safeLabel = toEnglishDigits(editingAdminLabel).trim().slice(0, 100);
    setSavingAdminLabel(true);
    setErrorMsg('');
    setFeedbackMsg('');
    const path = `adminEmails/${email}`;
    try {
      await updateDoc(doc(db, 'adminEmails', email), { label: safeLabel });
      setAdminInvites((prev) =>
        prev.map((item) => (item.email === email ? { ...item, label: safeLabel } : item))
      );
      setEditingAdminEmail(null);
      setFeedbackMsg(
        isEn ? `Updated role label for ${email}.` : `تم تعديل صفة المشرف ${email}.`
      );
    } catch (error) {
      setErrorMsg(isEn ? 'Could not update label.' : 'تعذر تعديل صفة المشرف.');
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch {
        // Logged
      }
    } finally {
      setSavingAdminLabel(false);
    }
  };

  const requestRevokeAdminEmail = (email: string) => {
    if (!isSuperAdmin) return;
    setConfirmDialog({
      title: isEn ? 'Confirm Access Revocation' : 'تأكيد سحب صلاحية المشرف',
      message: isEn
        ? `Are you sure you want to revoke admin access from "${email}"?`
        : `هل أنت متأكد من سحب صلاحية الدخول من "${email}"؟`,
      confirmLabel: isEn ? 'Revoke Access' : 'سحب الصلاحية',
      onConfirm: async () => {
        setErrorMsg('');
        setFeedbackMsg('');
        const path = `adminEmails/${email}`;
        try {
          await deleteDoc(doc(db, 'adminEmails', email));
          setAdminInvites((prev) => prev.filter((item) => item.email !== email));
          setFeedbackMsg(
            isEn
              ? `Revoked admin access from ${email}.`
              : `تم سحب صلاحية الدخول من ${email}.`
          );
        } catch (error) {
          setErrorMsg(
            isEn
              ? 'Could not revoke admin access.'
              : 'تعذر سحب صلاحية المشرف حالياً.'
          );
          try {
            handleFirestoreError(error, OperationType.DELETE, path);
          } catch {
            // Logged
          }
        }
      },
    });
  };

  const adminPageShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://b-bahanshal.github.io/Subul-Logistics/admin.html';
    return `${window.location.origin}${HOME_URL}admin.html`;
  }, []);

  const handleCopyAdminUrl = async () => {
    try {
      await navigator.clipboard.writeText(adminPageShareUrl);
      setCopiedAdminLink(true);
      window.setTimeout(() => setCopiedAdminLink(false), 2000);
    } catch {
      setCopiedAdminLink(false);
    }
  };

  const metrics = useMemo(() => {
    const total = requests.length;
    const submitted = requests.filter((r) => r.status === 'submitted').length;
    const inReview = requests.filter((r) => r.status === 'in_review').length;
    const quoted = requests.filter((r) => r.status === 'quoted').length;
    const closed = requests.filter((r) => r.status === 'closed').length;
    return { total, submitted, inReview, quoted, closed };
  }, [requests]);

  const rfqCountsByUid = useMemo(() => {
    const map: Record<string, number> = {};
    requests.forEach((r) => {
      map[r.ownerId] = (map[r.ownerId] ?? 0) + 1;
    });
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const term = toEnglishDigits(rfqSearch).trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!term) return true;
      return (
        r.refCode.toLowerCase().includes(term) ||
        r.clientName.toLowerCase().includes(term) ||
        r.ownerEmail.toLowerCase().includes(term) ||
        r.contact.toLowerCase().includes(term) ||
        r.location.toLowerCase().includes(term) ||
        r.details.toLowerCase().includes(term)
      );
    });
  }, [requests, statusFilter, rfqSearch]);

  const filteredClients = useMemo(() => {
    const term = toEnglishDigits(clientSearch).trim().toLowerCase();
    if (!term) return clients;
    return clients.filter(
      (c) =>
        c.displayName.toLowerCase().includes(term) ||
        c.email.toLowerCase().includes(term) ||
        c.organization.toLowerCase().includes(term) ||
        c.phone.toLowerCase().includes(term)
    );
  }, [clients, clientSearch]);

  const filteredInvoices = useMemo(() => {
    const term = toEnglishDigits(invoiceSearch).trim().toLowerCase();
    if (!term) return invoices;
    return invoices.filter(
      (inv) =>
        inv.refCode.toLowerCase().includes(term) ||
        inv.clientName.toLowerCase().includes(term) ||
        inv.contact.toLowerCase().includes(term) ||
        inv.location.toLowerCase().includes(term) ||
        inv.details.toLowerCase().includes(term)
    );
  }, [invoices, invoiceSearch]);

  const handleExportCsv = () => {
    const headers = isEn
      ? ['Ref Code', 'Date', 'Client', 'Email', 'Contact', 'Location', 'Budget', 'Status', 'Services', 'Admin Note']
      : ['الرقم المرجعي', 'التاريخ', 'العميل / الجهة', 'البريد الإلكتروني', 'التواصل', 'الموقع', 'الميزانية/الأولوية', 'الحالة', 'الخدمات', 'ملاحظة المشرف'];
    const escape = (val: string) => `"${toEnglishDigits(val).replace(/"/g, '""')}"`;
    const rows = filteredRequests.map((r) =>
      [
        r.refCode,
        formatDate(r.createdAt),
        r.clientName,
        r.ownerEmail,
        r.contact,
        r.location,
        r.budget,
        statusLabel(r.status),
        r.serviceTitles.join(' | '),
        r.adminNote,
      ]
        .map(escape)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subul-rfq-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07131F] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {isEn ? 'Verifying session...' : 'جارٍ التحقق من الجلسة...'}
      </div>
    );
  }

  if (!user) return <AdminLoginScreen />;
  if (!isAdmin) return <AccessDeniedScreen />;

  const sectionLabel =
    section === 'overview'
      ? isEn
        ? 'Overview'
        : 'نظرة عامة'
      : section === 'requests'
        ? isEn
          ? 'RFQ Requests'
          : 'طلبات عروض الأسعار'
        : section === 'clients'
          ? isEn
            ? 'Registered Clients'
            : 'العملاء المسجلون'
          : section === 'pricing'
            ? isEn
              ? 'Pricing Desk'
              : 'قسم التسعير'
            : section === 'profit'
              ? isEn
                ? 'Net Profit Calculator'
                : 'حساب صافي الربح'
              : section === 'shipping'
                ? isEn
                  ? 'Shipping & Supply'
                  : 'حساب الشحن والتوريد'
                : section === 'invoices'
                  ? isEn
                    ? 'Issued Invoices'
                    : 'الفواتير الصادرة'
                  : isEn
                    ? 'Admins & Access'
                    : 'المشرفون والصلاحيات';

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: isEn ? 'Overview' : 'نظرة عامة', icon: LayoutDashboard },
    { id: 'requests', label: isEn ? 'RFQ Requests' : 'طلبات عروض الأسعار', icon: FileText, count: metrics.total },
    { id: 'clients', label: isEn ? 'Registered Clients' : 'العملاء المسجلون', icon: Users, count: clients.length },
    { id: 'pricing', label: isEn ? 'Pricing Desk' : 'قسم التسعير', icon: Calculator },
    { id: 'profit', label: isEn ? 'Net Profit' : 'حساب صافي الربح', icon: TrendingUp, count: savedProfitRecords.length },
    { id: 'shipping', label: isEn ? 'Shipping & Supply' : 'حساب الشحن والتوريد', icon: Ship },
    { id: 'invoices', label: isEn ? 'Issued Invoices' : 'الفواتير الصادرة', icon: Receipt, count: invoices.length },
    ...(isSuperAdmin
      ? [
          {
            id: 'admins' as AdminSection,
            label: isEn ? 'Admins & Access' : 'المشرفون والصلاحيات',
            icon: ShieldCheck,
            count: adminInvites.length + 1,
          },
        ]
      : []),
  ];

  const renderSidebar = (mobile = false) => (
    <aside
      className={`${
        mobile ? 'flex w-64 h-full' : 'hidden lg:flex w-64 shrink-0 min-h-screen sticky top-0 h-screen'
      } flex-col bg-[#0B1B2B] dark:bg-[#050E17] text-slate-200 ${
        isEn ? 'border-r' : 'border-l'
      } border-white/10`}
    >
      <div className="px-5 h-16 flex items-center justify-between gap-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 bg-white rounded-md p-1 flex items-center justify-center shrink-0">
            <img
              src={subulMarkImg}
              alt={COMPANY_INFO.nameAr}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              {isEn ? 'Subul Admin' : 'إدارة سُبُل'}
            </div>
            <div className="text-[11px] text-[#E5C890] truncate">
              {isEn ? 'Operations Console' : 'لوحة المشرف'}
            </div>
          </div>
        </div>
        {mobile && (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
            aria-label={isEn ? 'Close sidebar' : 'إغلاق القائمة'}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                navigateSection(item.id);
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="text-xs tabular-nums text-slate-400">{item.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        <div className="text-[11px] text-slate-400 truncate" dir="ltr">
          {user.email}
        </div>
        <button
          type="button"
          onClick={signOutUser}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
        </button>
        <a
          href={HOME_URL}
          className="w-full flex items-center justify-center gap-1.5 text-[11px] text-slate-400 hover:text-[#E5C890] transition-colors"
        >
          <span>{isEn ? 'Open public site' : 'فتح صفحة الموقع العامة'}</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#07131F] text-[#0F172A] dark:text-slate-100 transition-colors">
      {renderSidebar(false)}

      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#07131F]/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSidebarOpen(false);
          }}
        >
          {renderSidebar(true)}
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 border border-slate-200 dark:border-slate-700 rounded-md text-[#0B1B2B] dark:text-white cursor-pointer"
              aria-label={isEn ? 'Open sidebar' : 'فتح القائمة الجانبية'}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 whitespace-nowrap">
                {isEn ? 'Admin' : 'لوحة الإدارة'}
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-[#0B1B2B] dark:text-white truncate">{sectionLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
            >
              {isEn ? 'عربي' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              aria-label={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={loadAllData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#0B1B2B] dark:text-white bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isEn ? 'Refresh' : 'تحديث'}</span>
            </button>
            {section === 'requests' && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredRequests.length === 0}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Export CSV' : 'تصدير CSV'}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1400px] w-full mx-auto">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 text-sm font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md"
            >
              {errorMsg}
            </div>
          )}

          {feedbackMsg && (
            <div
              role="status"
              className="px-4 py-3 text-sm font-medium text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border border-[#BBF7D0] dark:border-[#1E5E3A] rounded-md"
            >
              {feedbackMsg}
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-6">
              <div
                className={`grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1E30] rounded-lg divide-y lg:divide-y-0 lg:divide-x ${
                  isEn ? '' : 'lg:divide-x-reverse'
                } divide-slate-200 dark:divide-slate-800`}
              >
                {[
                  {
                    label: isEn ? 'Total Requests' : 'إجمالي الطلبات',
                    value: metrics.total,
                    note: isEn ? 'All submitted RFQs' : 'جميع طلبات عروض الأسعار',
                  },
                  {
                    label: isEn ? 'Submitted' : 'تم الاستلام',
                    value: metrics.submitted,
                    note: isEn ? 'Awaiting review' : 'بانتظار المراجعة',
                  },
                  {
                    label: isEn ? 'In Review' : 'قيد المراجعة',
                    value: metrics.inReview,
                    note: isEn ? 'Under technical review' : 'تحت الدراسة والتسعير',
                  },
                  {
                    label: isEn ? 'Quoted' : 'تم إصدار العرض',
                    value: metrics.quoted,
                    note: isEn ? 'Quotations issued' : 'عروض سعر مرسلة',
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-5 sm:p-6">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </div>
                    <div className="mt-2 text-3xl font-bold text-[#0B1B2B] dark:text-white tabular-nums">
                      {loading ? '—' : kpi.value}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.note}</div>
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                    {isEn ? 'Request Status Distribution' : 'توزيع حالات الطلبات'}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isEn ? 'Registered Clients:' : 'إجمالي العملاء المسجلين:'} {clients.length}
                  </span>
                </div>
                <div className="h-3 w-full rounded-sm overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                  {metrics.total > 0 &&
                    (['submitted', 'in_review', 'quoted', 'closed'] as RfqStatus[]).map((st) => {
                      const count =
                        st === 'submitted'
                          ? metrics.submitted
                          : st === 'in_review'
                            ? metrics.inReview
                            : st === 'quoted'
                              ? metrics.quoted
                              : metrics.closed;
                      const pct = (count / metrics.total) * 100;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={st}
                          style={{ width: `${pct}%`, backgroundColor: STATUS_META[st].barColor }}
                          title={`${statusLabel(st)}: ${count}`}
                        />
                      );
                    })}
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>
                    {statusLabel('submitted')}: {metrics.submitted}
                  </span>
                  <span>
                    {statusLabel('in_review')}: {metrics.inReview}
                  </span>
                  <span>
                    {statusLabel('quoted')}: {metrics.quoted}
                  </span>
                  <span>
                    {statusLabel('closed')}: {metrics.closed}
                  </span>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <h2 className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                    {isEn ? 'Latest RFQ Requests' : 'أحدث طلبات عروض الأسعار'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateSection('requests')}
                    className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                  >
                    {isEn ? 'View all requests →' : 'عرض جميع الطلبات ←'}
                  </button>
                </div>

                {loading && requests.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-9 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : requests.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'No RFQ requests yet. Incoming requests will appear here.'
                      : 'لا توجد طلبات مسجلة حتى الآن. ستظهر هنا فور رفع العملاء لأول طلب عرض سعر.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                      <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-3 px-5 whitespace-nowrap">
                            {isEn ? 'Reference' : 'الرقم المرجعي'}
                          </th>
                          <th className="py-3 px-5 whitespace-nowrap">
                            {isEn ? 'Client / Org' : 'الجهة / العميل'}
                          </th>
                          <th className="py-3 px-5 whitespace-nowrap">
                            {isEn ? 'Location' : 'الموقع'}
                          </th>
                          <th className="py-3 px-5 whitespace-nowrap">
                            {isEn ? 'Status' : 'الحالة'}
                          </th>
                          <th className="py-3 px-5 whitespace-nowrap">
                            {isEn ? 'Date' : 'التاريخ'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {requests.slice(0, 6).map((req) => (
                          <tr
                            key={req.id}
                            onClick={() => {
                              navigateSection('requests');
                              openRfqDrawer(req);
                            }}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                          >
                            <td className="py-3 px-5 font-semibold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap">
                              {req.refCode}
                            </td>
                            <td className="py-3 px-5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {req.clientName}
                            </td>
                            <td className="py-3 px-5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {req.location}
                            </td>
                            <td className="py-3 px-5 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 text-xs font-semibold border rounded ${
                                  STATUS_META[req.status].className
                                }`}
                              >
                                {statusLabel(req.status)}
                              </span>
                            </td>
                            <td className="py-3 px-5 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {formatDate(req.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'requests' && (
            <div className="space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      isEn ? 'left-3' : 'right-3'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={rfqSearch}
                    onChange={(e) => setRfqSearch(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Search by reference, client, or email...'
                        : 'ابحث بالرقم المرجعي أو العميل أو البريد...'
                    }
                    className={`w-full h-10 bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B] ${
                      isEn ? 'pl-9 pr-3' : 'pr-9 pl-3'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
                    {(['all', 'submitted', 'in_review', 'quoted', 'closed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === st
                            ? 'bg-[#0B1B2B] dark:bg-[#C2410C] text-white'
                            : 'bg-white dark:bg-[#0D1E30] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {st === 'all' ? (isEn ? 'All' : 'الكل') : statusLabel(st)}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setRfqCreateOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Add RFQ' : 'إضافة طلب جديد'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {loading && requests.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : filteredRequests.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'No requests match your search or filter.'
                      : 'لا توجد طلبات مطابقة للبحث أو التصفية الحالية.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                      <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Ref' : 'المرجع'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Client' : 'الجهة / العميل'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Contact' : 'التواصل'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Services' : 'الخدمات'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Status' : 'الحالة'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Date' : 'التاريخ'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Actions' : 'إجراءات'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap">
                              {req.refCode}
                            </td>
                            <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {req.clientName}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {req.contact}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {req.serviceTitles.length} {isEn ? 'items' : 'خدمات'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 text-xs font-semibold border rounded ${
                                  STATUS_META[req.status].className
                                }`}
                              >
                                {statusLabel(req.status)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {formatDate(req.createdAt)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => openInvoiceCopyFromRfq(req)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1B2B] dark:text-slate-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Invoice' : 'الفاتورة'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openRfqDrawer(req)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Edit' : 'تعديل وإدارة'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteRfq(req)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] cursor-pointer"
                                  aria-label={isEn ? 'Delete request' : 'حذف الطلب'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'clients' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      isEn ? 'left-3' : 'right-3'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Search by name, org, or email...'
                        : 'ابحث باسم العميل أو الجهة أو البريد...'
                    }
                    className={`w-full h-10 bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B] ${
                      isEn ? 'pl-9 pr-3' : 'pr-9 pl-3'
                    }`}
                  />
                </div>
                <button
                  type="button"
                  onClick={openAddClientModal}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{isEn ? 'Add Client' : 'إضافة عميل جديد'}</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {loading && clients.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : filteredClients.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {isEn ? 'No matching client accounts.' : 'لا توجد حسابات عملاء مطابقة للبحث.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                      <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Name' : 'الاسم'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Organization' : 'الجهة / المؤسسة'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Email' : 'البريد الإلكتروني'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Phone' : 'الهاتف'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'RFQs' : 'عدد الطلبات'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Joined' : 'تاريخ التسجيل'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Actions' : 'إجراءات'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredClients.map((client) => (
                          <tr key={client.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white whitespace-nowrap">
                              {client.displayName}
                            </td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {client.organization || '—'}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap" dir="ltr">
                              {client.email}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {client.phone || '—'}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap">
                              {rfqCountsByUid[client.uid] ?? 0}
                            </td>
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {formatDate(client.createdAt)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => openEditClientModal(client)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Edit' : 'تعديل'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteClient(client)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] cursor-pointer"
                                  aria-label={isEn ? 'Delete client' : 'حذف العميل'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Delete' : 'حذف'}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          {section === 'admins' && isSuperAdmin && (
            <div className="space-y-6">
              {/* Add New Admin Form */}
              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-[#0B1B2B] dark:text-white flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true" />
                      <span>
                        {isEn ? 'Grant Admin Dashboard Access' : 'منح صلاحية الدخول إلى لوحة المشرف'}
                      </span>
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isEn
                        ? 'Enter the verified Google email address of the person you want to authorize. They will immediately gain access to manage RFQ requests and invoices.'
                        : 'أضف البريد الإلكتروني (حساب Google) للشخص المطلوب وسيحصل مباشرةً على صلاحية الدخول وإدارة طلبات عروض الأسعار والفواتير.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyAdminUrl}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#0B1B2B] dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    {copiedAdminLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true" />
                        <span>{isEn ? 'Link Copied' : 'تم نسخ الرابط'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Copy Admin URL' : 'نسخ رابط لوحة المشرف'}</span>
                      </>
                    )}
                  </button>
                </div>

                <form onSubmit={handleAddAdminEmail} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <label className="md:col-span-5 block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {isEn ? 'Google Email Address' : 'البريد الإلكتروني (حساب Google)'}{' '}
                      <span className="text-[#C2410C] dark:text-[#FB923C]">*</span>
                    </span>
                    <input
                      type="email"
                      required
                      maxLength={200}
                      dir="ltr"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full h-10 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                    />
                  </label>

                  <label className="md:col-span-4 block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {isEn ? 'Name / Role (Optional)' : 'الاسم أو الصفة (اختياري)'}
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={newAdminLabel}
                      onChange={(e) => setNewAdminLabel(e.target.value)}
                      placeholder={isEn ? 'e.g. Operations Manager' : 'مثال: مدير العمليات'}
                      className="w-full h-10 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                    />
                  </label>

                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      disabled={addingAdmin}
                      className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {addingAdmin
                          ? isEn
                            ? 'Adding...'
                            : 'جارٍ الإضافة...'
                          : isEn
                            ? 'Add Admin'
                            : 'إضافة مشرف'}
                      </span>
                    </button>
                  </div>
                </form>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn ? 'Share link: ' : 'رابط الدخول المخصص للمشرفين: '}
                  <span className="font-mono text-slate-700 dark:text-slate-300 break-all" dir="ltr">
                    {adminPageShareUrl}
                  </span>
                </div>
              </div>

              {/* Authorized Admins List */}
              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <h3 className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                    {isEn ? 'Authorized Administrators' : 'قائمة المشرفين المصرّح لهم'}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {adminInvites.length + 1}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                    <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="py-3 px-5 whitespace-nowrap">
                          {isEn ? 'Email' : 'البريد الإلكتروني'}
                        </th>
                        <th className="py-3 px-5 whitespace-nowrap">
                          {isEn ? 'Role / Note' : 'الصفة / الاسم'}
                        </th>
                        <th className="py-3 px-5 whitespace-nowrap">
                          {isEn ? 'Added' : 'تاريخ الإضافة'}
                        </th>
                        <th className="py-3 px-5 whitespace-nowrap">
                          {isEn ? 'Action' : 'إجراء'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr className="bg-[#FFF7ED]/50 dark:bg-[#271509]/40">
                        <td className="py-3 px-5 font-semibold text-[#0B1B2B] dark:text-white whitespace-nowrap" dir="ltr">
                          {BOOTSTRAPPED_ADMIN_EMAIL}
                        </td>
                        <td className="py-3 px-5 whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] bg-[#FFF7ED] dark:bg-[#271509] border border-[#FED7AA] dark:border-[#7C2D12] rounded">
                            {isEn ? 'Primary Owner' : 'المالك الرئيسي'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          —
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-400 whitespace-nowrap">
                          {isEn ? 'Protected' : 'محمي'}
                        </td>
                      </tr>

                      {adminInvites.map((invite) => (
                        <tr key={invite.email} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-5 font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap" dir="ltr">
                            {invite.email}
                          </td>
                          <td className="py-3 px-5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {editingAdminEmail === invite.email ? (
                              <div className="inline-flex items-center gap-2">
                                <input
                                  type="text"
                                  maxLength={100}
                                  value={editingAdminLabel}
                                  onChange={(e) => setEditingAdminLabel(e.target.value)}
                                  className="h-8 px-2.5 text-xs bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                                />
                                <button
                                  type="button"
                                  disabled={savingAdminLabel}
                                  onClick={() => handleSaveAdminLabel(invite.email)}
                                  className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 rounded cursor-pointer"
                                >
                                  <Save className="w-3 h-3" aria-hidden="true" />
                                  <span>{isEn ? 'Save' : 'حفظ'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingAdminEmail(null)}
                                  className="px-2 h-8 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
                                >
                                  {isEn ? 'Cancel' : 'إلغاء'}
                                </button>
                              </div>
                            ) : (
                              <span>{invite.label || (isEn ? 'Admin' : 'مشرف')}</span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatDate(invite.createdAt)}
                          </td>
                          <td className="py-3 px-5 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              {editingAdminEmail !== invite.email && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAdminEmail(invite.email);
                                    setEditingAdminLabel(invite.label);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Edit' : 'تعديل'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => requestRevokeAdminEmail(invite.email)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isEn ? 'Revoke' : 'سحب الصلاحية'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {adminInvites.length === 0 && (
                  <div className="px-6 py-6 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    {isEn
                      ? 'No additional admins added yet. Use the form above to authorize another team member.'
                      : 'لم تتم إضافة مشرفين إضافيين بعد. استخدم النموذج أعلاه لإضافة بريد أي شخص تريد منحه الصلاحية.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'invoices' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                      isEn ? 'left-3' : 'right-3'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Search by ref code, client, or details...'
                        : 'ابحث برقم الفاتورة أو اسم العميل أو التفاصيل...'
                    }
                    className={`w-full h-10 bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B] ${
                      isEn ? 'pl-9 pr-3' : 'pr-9 pl-3'
                    }`}
                  />
                </div>
                <button
                  type="button"
                  onClick={openAddInvoiceModal}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{isEn ? 'Issue New Invoice' : 'إصدار فاتورة جديدة'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'Total Saved Invoices' : 'إجمالي الفواتير المحفوظة'}
                  </div>
                  <div className="mt-1 text-2xl font-bold text-[#0B1B2B] dark:text-white tabular-nums">
                    {invoices.length}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'From Pricing Desk' : 'من قسم التسعير'}
                  </div>
                  <div className="mt-1 text-2xl font-bold text-[#0B1B2B] dark:text-white tabular-nums">
                    {invoices.filter((i) => i.sourceType === 'pricing').length}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-4 col-span-2 md:col-span-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'From Net Profit' : 'من صافي الربح'}
                  </div>
                  <div className="mt-1 text-2xl font-bold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                    {invoices.filter((i) => i.sourceType === 'profit').length}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {loading && invoices.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : filteredInvoices.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'No saved invoices yet. Issue an invoice from Pricing Desk, Net Profit, or click "Issue New Invoice".'
                      : 'لا توجد فواتير محفوظة بعد. يمكنك إصدار وحفظ فاتورة من قسم التسعير أو صافي الربح أو بالضغط على "إصدار فاتورة جديدة".'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                      <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Invoice No.' : 'رقم الفاتورة'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Source' : 'المصدر'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Client' : 'الجهة / العميل'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Total' : 'الإجمالي'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Net Profit' : 'صافي الربح'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Issue Date' : 'تاريخ الإصدار'}</th>
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Actions' : 'إجراءات'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredInvoices.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap" dir="ltr">
                              {inv.refCode}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                {invoiceSourceLabel(inv.sourceType)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {inv.clientName}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap" dir="ltr">
                              {formatMoneyAmount(inv.totalAmount, inv.currency)}
                            </td>
                            <td
                              className={`py-3 px-4 font-semibold tabular-nums whitespace-nowrap ${
                                inv.netProfitAmount >= 0
                                  ? 'text-[#15803D] dark:text-[#86EFAC]'
                                  : 'text-[#B83220] dark:text-[#F07A67]'
                              }`}
                              dir="ltr"
                            >
                              {formatMoneyAmount(inv.netProfitAmount, inv.currency)}
                            </td>
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap" dir="ltr">
                              {inv.issueDate}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => openInvoiceCopyFromSaved(inv)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1B2B] dark:text-slate-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'View / Print' : 'عرض وطباعة'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditInvoiceModal(inv)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Edit' : 'تعديل'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteInvoice(inv)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Delete' : 'حذف'}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {(section === 'pricing' || section === 'profit' || section === 'shipping') && (
            <AdminFinanceTools
              activeSection={section}
              onSwitchSection={(next) => navigateSection(next)}
              rfqOptions={requests.map((r) => ({
                id: r.id,
                refCode: r.refCode,
                clientName: r.clientName,
                location: r.location,
                serviceTitles: r.serviceTitles,
              }))}
              savedProfitRecords={savedProfitRecords}
              savingProfit={savingProfit}
              issuingInvoice={issuingInvoice}
              onSaveProfitRecord={handleSaveProfitRecord}
              onRequestDeleteProfitRecord={requestDeleteProfitRecord}
              onIssueInvoice={handleIssueInvoice}
            />
          )}
        </main>
      </div>

      {activeRfq && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#07131F]/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveRfqId(null);
          }}
        >
          <div
            className={`w-full max-w-xl bg-white dark:bg-[#0D1E30] h-full ${
              isEn ? 'border-l' : 'border-r'
            } border-slate-200 dark:border-slate-700 flex flex-col`}
          >
            <div className="px-6 py-4 bg-[#0B1B2B] dark:bg-[#07131F] text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="text-base font-bold tabular-nums">{activeRfq.refCode}</h2>
                <p className="text-xs text-slate-300 mt-0.5">{activeRfq.clientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRfqId(null)}
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-md cursor-pointer"
                aria-label={isEn ? 'Close details' : 'إغلاق التفاصيل'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <button
                type="button"
                onClick={() => openInvoiceCopyFromRfq(activeRfq)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[#C2410C] dark:text-[#FB923C] bg-[#FFF7ED] dark:bg-[#271509] border border-[#FED7AA] dark:border-[#7C2D12] hover:bg-[#FFEDD5] dark:hover:bg-[#381D0C] rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isEn ? 'View / Print Admin Invoice Copy' : 'عرض / طباعة نسخة الفاتورة للمشرف'}
                </span>
              </button>

              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Owner Email: ' : 'البريد المسجل: '}</span>
                <span className="font-medium text-slate-700 dark:text-slate-200" dir="ltr">
                  {activeRfq.ownerEmail}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Client / Organization' : 'العميل / الجهة'}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={editRfqClient}
                    onChange={(e) => setEditRfqClient(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Contact' : 'رقم التواصل'}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={editRfqContact}
                    onChange={(e) => setEditRfqContact(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Delivery Location' : 'موقع التسليم'}
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    value={editRfqLocation}
                    onChange={(e) => setEditRfqLocation(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Budget / Priority' : 'الميزانية / الأولوية'}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={editRfqBudget}
                    onChange={(e) => setEditRfqBudget(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Requested Services' : 'الخدمات المطلوبة'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 bg-slate-50 dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded-md">
                  {SERVICES.map((srv) => {
                    const checked = editRfqServices.includes(srv.title);
                    return (
                      <label
                        key={srv.id}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditRfqServices((prev) =>
                              checked ? prev.filter((t) => t !== srv.title) : [...prev, srv.title]
                            )
                          }
                          className="mt-0.5 accent-[#C2410C]"
                        />
                        <span>{srv.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Scope & Specifications' : 'تفاصيل الطلب والمواصفات'}
                </span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={editRfqDetails}
                  onChange={(e) => setEditRfqDetails(toEnglishDigits(e.target.value))}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-[#0B1B2B] dark:text-white">
                    {isEn ? 'Request Status' : 'حالة الطلب'}
                  </span>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as RfqStatus)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  >
                    <option value="submitted">{statusLabel('submitted')}</option>
                    <option value="in_review">{statusLabel('in_review')}</option>
                    <option value="quoted">{statusLabel('quoted')}</option>
                    <option value="closed">{statusLabel('closed')}</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-[#0B1B2B] dark:text-white">
                    {isEn ? 'Admin Note to Client' : 'ملاحظة المشرف للعميل'}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={editNote}
                    onChange={(e) => setEditNote(toEnglishDigits(e.target.value))}
                    placeholder={
                      isEn
                        ? 'Write an update visible in the client portal...'
                        : 'اكتب ملاحظة تظهر للعميل في بوابته (مثلاً: جارٍ مراجعة عرض المورد...)'
                    }
                    className="w-full px-3 py-2.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                  />
                </label>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveRfqUpdate}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {saving ? (isEn ? 'Saving...' : 'جارٍ الحفظ...') : isEn ? 'Save All Changes' : 'حفظ جميع التعديلات'}
                  </span>
                </button>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => requestDeleteRfq(activeRfq)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Delete Request' : 'حذف الطلب'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New RFQ Modal */}
      {rfqCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07131F]/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creatingRfq) setRfqCreateOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateRfq}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl"
          >
            <div className="px-6 py-4 bg-[#0B1B2B] dark:bg-[#07131F] text-white flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {isEn ? 'Add New RFQ Request' : 'إضافة طلب عرض سعر جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setRfqCreateOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Client / Organization *' : 'اسم العميل / الجهة *'}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={newRfqClient}
                    onChange={(e) => setNewRfqClient(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Phone / Contact *' : 'رقم التواصل *'}
                  </span>
                  <input
                    type="text"
                    required
                    minLength={5}
                    maxLength={160}
                    value={newRfqContact}
                    onChange={(e) => setNewRfqContact(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Delivery Location *' : 'موقع التسليم *'}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={newRfqLocation}
                    onChange={(e) => setNewRfqLocation(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Budget / Priority' : 'الميزانية / الأولوية'}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={newRfqBudget}
                    onChange={(e) => setNewRfqBudget(toEnglishDigits(e.target.value))}
                    placeholder={isEn ? 'e.g. $5,000' : 'مثال: 5000 USD'}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Services' : 'الخدمات المطلوبة'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 bg-slate-50 dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded-md">
                  {SERVICES.map((srv) => {
                    const checked = newRfqServices.includes(srv.title);
                    return (
                      <label key={srv.id} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewRfqServices((prev) =>
                              checked ? prev.filter((t) => t !== srv.title) : [...prev, srv.title]
                            )
                          }
                          className="mt-0.5 accent-[#C2410C]"
                        />
                        <span>{srv.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Request Details *' : 'تفاصيل الطلب والمواصفات *'}
                </span>
                <textarea
                  required
                  rows={3}
                  maxLength={3000}
                  value={newRfqDetails}
                  onChange={(e) => setNewRfqDetails(toEnglishDigits(e.target.value))}
                  className="w-full px-3 py-2 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Status' : 'الحالة'}
                  </span>
                  <select
                    value={newRfqStatus}
                    onChange={(e) => setNewRfqStatus(e.target.value as RfqStatus)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  >
                    <option value="submitted">{statusLabel('submitted')}</option>
                    <option value="in_review">{statusLabel('in_review')}</option>
                    <option value="quoted">{statusLabel('quoted')}</option>
                    <option value="closed">{statusLabel('closed')}</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Admin Note' : 'ملاحظة المشرف'}
                  </span>
                  <input
                    type="text"
                    maxLength={1000}
                    value={newRfqNote}
                    onChange={(e) => setNewRfqNote(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  />
                </label>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setRfqCreateOpen(false)}
                  className="px-4 h-10 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-md cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  disabled={creatingRfq}
                  className="inline-flex items-center gap-1.5 px-5 h-10 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{creatingRfq ? (isEn ? 'Adding...' : 'جارٍ الإضافة...') : isEn ? 'Add Request' : 'حفظ الطلب'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Client Modal */}
      {clientModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07131F]/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingClient) setClientModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveClient}
            className="w-full max-w-md bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#0B1B2B] dark:bg-[#07131F] text-white flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {editingClientUid
                  ? isEn
                    ? 'Edit Client Record'
                    : 'تعديل بيانات العميل'
                  : isEn
                    ? 'Add New Client'
                    : 'إضافة عميل جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setClientModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Full Name *' : 'الاسم الكامل *'}
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={clientFormName}
                  onChange={(e) => setClientFormName(e.target.value)}
                  className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Email Address *' : 'البريد الإلكتروني *'}
                </span>
                <input
                  type="email"
                  required
                  maxLength={200}
                  dir="ltr"
                  value={clientFormEmail}
                  onChange={(e) => setClientFormEmail(e.target.value)}
                  className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Organization' : 'الجهة / المؤسسة'}
                </span>
                <input
                  type="text"
                  maxLength={150}
                  value={clientFormOrg}
                  onChange={(e) => setClientFormOrg(e.target.value)}
                  className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Phone Number' : 'رقم الهاتف'}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  dir="ltr"
                  value={clientFormPhone}
                  onChange={(e) => setClientFormPhone(toEnglishDigits(e.target.value))}
                  className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setClientModalOpen(false)}
                  className="px-4 h-10 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-md cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  disabled={savingClient}
                  className="inline-flex items-center gap-1.5 px-5 h-10 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 rounded-md cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingClient ? (isEn ? 'Saving...' : 'جارٍ الحفظ...') : isEn ? 'Save' : 'حفظ'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Invoice Modal */}
      {invoiceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07131F]/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingInvoiceForm) setInvoiceModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveInvoiceForm}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl"
          >
            <div className="px-6 py-4 bg-[#0B1B2B] dark:bg-[#07131F] text-white flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {editingInvoiceId
                  ? isEn
                    ? 'Edit Saved Invoice'
                    : 'تعديل الفاتورة المحفوظة'
                  : isEn
                    ? 'Issue New Official Invoice'
                    : 'إصدار وحفظ فاتورة رسمية جديدة'}
              </h2>
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Client / Organization *' : 'العميل / الجهة *'}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={invFormClient}
                    onChange={(e) => setInvFormClient(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Contact' : 'رقم التواصل'}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={invFormContact}
                    onChange={(e) => setInvFormContact(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Location' : 'الموقع'}
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    value={invFormLocation}
                    onChange={(e) => setInvFormLocation(e.target.value)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Issue Date' : 'تاريخ الإصدار'}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    dir="ltr"
                    value={invFormIssueDate}
                    onChange={(e) => setInvFormIssueDate(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Currency' : 'العملة'}
                  </span>
                  <select
                    value={invFormCurrency}
                    onChange={(e) => setInvFormCurrency(e.target.value as CurrencyCode)}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                  >
                    <option value="USD">USD</option>
                    <option value="SAR">SAR</option>
                    <option value="YER">YER</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Total Amount' : 'المبلغ الإجمالي'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    dir="ltr"
                    value={invFormTotal}
                    onChange={(e) => setInvFormTotal(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Net Profit Amount' : 'صافي الربح المرتبط'}
                  </span>
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={invFormNetProfit}
                    onChange={(e) => setInvFormNetProfit(toEnglishDigits(e.target.value))}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Display Budget Label' : 'صيغة الإجمالي بالفاتورة'}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={invFormBudget}
                    onChange={(e) => setInvFormBudget(toEnglishDigits(e.target.value))}
                    placeholder={isEn ? 'Auto from total if empty' : 'تلقائي من الإجمالي إن تُرك فارغاً'}
                    className="w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Services' : 'الخدمات / البنود'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-3 bg-slate-50 dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded-md">
                  {SERVICES.map((srv) => {
                    const checked = invFormServices.includes(srv.title);
                    return (
                      <label key={srv.id} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setInvFormServices((prev) =>
                              checked ? prev.filter((t) => t !== srv.title) : [...prev, srv.title]
                            )
                          }
                          className="mt-0.5 accent-[#C2410C]"
                        />
                        <span>{srv.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Invoice Details *' : 'التفاصيل والمواصفات *'}
                </span>
                <textarea
                  required
                  rows={3}
                  maxLength={3000}
                  value={invFormDetails}
                  onChange={(e) => setInvFormDetails(toEnglishDigits(e.target.value))}
                  className="w-full px-3 py-2 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Admin Note' : 'ملاحظة الإدارة على الفاتورة'}
                </span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={invFormNote}
                  onChange={(e) => setInvFormNote(toEnglishDigits(e.target.value))}
                  className="w-full px-3 py-2 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                  className="px-4 h-10 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-md cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  disabled={savingInvoiceForm}
                  className="inline-flex items-center gap-1.5 px-5 h-10 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 rounded-md cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {savingInvoiceForm
                      ? isEn
                        ? 'Saving...'
                        : 'جارٍ الحفظ...'
                      : isEn
                        ? 'Save Invoice'
                        : 'حفظ الفاتورة'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Unified Delete Confirmation Dialog */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#07131F]/70 backdrop-blur-sm p-4"
          role="alertdialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingAction) setConfirmDialog(null);
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xl overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#B83220] dark:text-[#F07A67]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-base font-bold text-[#0B1B2B] dark:text-white">
                    {confirmDialog.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {confirmDialog.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingAction}
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 h-9 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="button"
                  disabled={deletingAction}
                  onClick={executeConfirmDialog}
                  className="px-4 h-9 text-xs font-semibold text-white bg-[#B83220] hover:bg-[#992618] disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {deletingAction
                    ? isEn
                      ? 'Deleting...'
                      : 'جارٍ الحذف...'
                    : confirmDialog.confirmLabel || (isEn ? 'Confirm Delete' : 'تأكيد الحذف')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <OfficialInvoiceModal
        invoice={activeInvoice}
        copyType="admin"
        onClose={() => setActiveInvoice(null)}
      />
    </div>
  );
}

export default function AdminApp() {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <AdminDashboardShell />
      </AuthProvider>
    </PreferencesProvider>
  );
}
