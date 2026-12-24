import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  RefreshCw,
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
import { COMPANY_INFO } from '../data/subulData';
import { localizeCompany } from '../data/translations';
import subulMarkImg from '../assets/images/subul_mark.png';
import OfficialInvoiceModal, {
  formatInvoiceDate,
  type InvoiceData,
} from '../components/OfficialInvoiceModal';
import AdminFinanceTools, { type FinanceSection } from './AdminFinanceTools';

const HOME_URL = import.meta.env.BASE_URL || '/';

type RfqStatus = 'submitted' | 'in_review' | 'quoted' | 'closed';
type AdminSection = 'overview' | 'requests' | 'clients' | FinanceSection | 'admins';

const ADMIN_SECTIONS: AdminSection[] = [
  'overview',
  'requests',
  'clients',
  'pricing',
  'profit',
  'shipping',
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
  return ts.toDate().toISOString().slice(0, 10);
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
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);

  const [rfqSearch, setRfqSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RfqStatus>('all');
  const [clientSearch, setClientSearch] = useState('');

  const [activeRfqId, setActiveRfqId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<RfqStatus>('submitted');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<InvoiceData | null>(null);

  const statusLabel = (st: RfqStatus) => (isEn ? STATUS_META[st].en : STATUS_META[st].ar);

  const loadAllData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [rfqSnap, clientsSnap, invitesSnap] = await Promise.all([
        getDocs(query(collection(db, 'rfqRequests'), limit(100))),
        getDocs(query(collection(db, 'userProfiles'), limit(100))),
        isSuperAdmin
          ? getDocs(query(collection(db, 'adminEmails'), limit(50)))
          : Promise.resolve(null),
      ]);

      const loadedRfqs: AdminRfqRecord[] = rfqSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          refCode: String(data.refCode ?? ''),
          ownerId: String(data.ownerId ?? ''),
          ownerEmail: String(data.ownerEmail ?? ''),
          clientName: String(data.clientName ?? ''),
          contact: String(data.contact ?? ''),
          location: String(data.location ?? ''),
          budget: String(data.budget ?? ''),
          details: String(data.details ?? ''),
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
          phone: String(data.phone ?? ''),
          createdAt: data.createdAt ?? null,
        };
      });
      loadedClients.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setClients(loadedClients);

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
        loadedInvites.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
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
    setEditStatus(record.status);
    setEditNote(record.adminNote);
    setConfirmDeleteId(null);
    setFeedbackMsg('');
  };

  const openInvoiceCopy = (record: AdminRfqRecord) => {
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

  const handleSaveRfqUpdate = async () => {
    if (!activeRfq) return;
    setSaving(true);
    setFeedbackMsg('');
    const safeNote = editNote.trim().slice(0, 1000);
    const path = `rfqRequests/${activeRfq.id}`;
    try {
      await updateDoc(doc(db, 'rfqRequests', activeRfq.id), {
        status: editStatus,
        adminNote: safeNote,
        updatedAt: serverTimestamp(),
      });
      setRequests((prev) =>
        prev.map((r) =>
          r.id === activeRfq.id ? { ...r, status: editStatus, adminNote: safeNote } : r
        )
      );
      setFeedbackMsg(
        isEn
          ? `Saved updates for ${activeRfq.refCode}.`
          : `تم حفظ التحديثات على الطلب ${activeRfq.refCode}.`
      );
    } catch (error) {
      setErrorMsg(isEn ? 'Failed to save updates.' : 'تعذر حفظ تحديثات الطلب.');
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch {
        // Logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRfq = async (record: AdminRfqRecord) => {
    const path = `rfqRequests/${record.id}`;
    try {
      await deleteDoc(doc(db, 'rfqRequests', record.id));
      setRequests((prev) => prev.filter((r) => r.id !== record.id));
      if (activeRfqId === record.id) setActiveRfqId(null);
      setConfirmDeleteId(null);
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
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSuperAdmin || !user.email) return;

    const normalizedEmail = newAdminEmail.trim().toLowerCase().slice(0, 200);
    const safeLabel = newAdminLabel.trim().slice(0, 100);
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

  const handleRevokeAdminEmail = async (email: string) => {
    if (!isSuperAdmin) return;
    setErrorMsg('');
    setFeedbackMsg('');
    const path = `adminEmails/${email}`;
    try {
      await deleteDoc(doc(db, 'adminEmails', email));
      setAdminInvites((prev) => prev.filter((item) => item.email !== email));
      setConfirmRevokeEmail(null);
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
    const term = rfqSearch.trim().toLowerCase();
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
    const term = clientSearch.trim().toLowerCase();
    if (!term) return clients;
    return clients.filter(
      (c) =>
        c.displayName.toLowerCase().includes(term) ||
        c.email.toLowerCase().includes(term) ||
        c.organization.toLowerCase().includes(term) ||
        c.phone.toLowerCase().includes(term)
    );
  }, [clients, clientSearch]);

  const handleExportCsv = () => {
    const headers = isEn
      ? ['Ref Code', 'Date', 'Client', 'Email', 'Contact', 'Location', 'Budget', 'Status', 'Services', 'Admin Note']
      : ['الرقم المرجعي', 'التاريخ', 'العميل / الجهة', 'البريد الإلكتروني', 'التواصل', 'الموقع', 'الميزانية/الأولوية', 'الحالة', 'الخدمات', 'ملاحظة المشرف'];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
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
                : isEn
                  ? 'Admins & Access'
                  : 'المشرفون والصلاحيات';

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: isEn ? 'Overview' : 'نظرة عامة', icon: LayoutDashboard },
    { id: 'requests', label: isEn ? 'RFQ Requests' : 'طلبات عروض الأسعار', icon: FileText, count: metrics.total },
    { id: 'clients', label: isEn ? 'Registered Clients' : 'العملاء المسجلون', icon: Users, count: clients.length },
    { id: 'pricing', label: isEn ? 'Pricing Desk' : 'قسم التسعير', icon: Calculator },
    { id: 'profit', label: isEn ? 'Net Profit' : 'حساب صافي الربح', icon: TrendingUp },
    { id: 'shipping', label: isEn ? 'Shipping & Supply' : 'حساب الشحن والتوريد', icon: Ship },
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
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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
                          <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Action' : 'إجراء'}</th>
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
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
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
                                  onClick={() => openInvoiceCopy(req)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1B2B] dark:text-slate-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Invoice' : 'الفاتورة'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openRfqDrawer(req)}
                                  className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
                                >
                                  {isEn ? 'Manage' : 'إدارة ومتابعة'}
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
              <div className="relative max-w-md">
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
                            {invite.label || (isEn ? 'Admin' : 'مشرف')}
                          </td>
                          <td className="py-3 px-5 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatDate(invite.createdAt)}
                          </td>
                          <td className="py-3 px-5 whitespace-nowrap">
                            {confirmRevokeEmail === invite.email ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRevokeAdminEmail(invite.email)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#B83220] rounded cursor-pointer"
                                >
                                  {isEn ? 'Confirm' : 'تأكيد'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRevokeEmail(null)}
                                  className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  {isEn ? 'Cancel' : 'إلغاء'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeEmail(invite.email)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isEn ? 'Revoke' : 'سحب الصلاحية'}</span>
                              </button>
                            )}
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
            className={`w-full max-w-lg bg-white dark:bg-[#0D1E30] h-full ${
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
                onClick={() => openInvoiceCopy(activeRfq)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[#C2410C] dark:text-[#FB923C] bg-[#FFF7ED] dark:bg-[#271509] border border-[#FED7AA] dark:border-[#7C2D12] hover:bg-[#FFEDD5] dark:hover:bg-[#381D0C] rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isEn ? 'View / Print Admin Invoice Copy' : 'عرض / طباعة نسخة الفاتورة للمشرف'}
                </span>
              </button>

              <dl className="grid grid-cols-2 gap-4 text-xs border-b border-slate-100 dark:border-slate-800 pb-5">
                <div>
                  <dt className="text-slate-400">{isEn ? 'Email' : 'البريد الإلكتروني'}</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200 break-all" dir="ltr">
                    {activeRfq.ownerEmail}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{isEn ? 'Contact' : 'رقم التواصل'}</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                    {activeRfq.contact}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{isEn ? 'Location' : 'موقع التسليم'}</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                    {activeRfq.location}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{isEn ? 'Budget / Priority' : 'الميزانية / الأولوية'}</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                    {activeRfq.budget || '—'}
                  </dd>
                </div>
              </dl>

              {activeRfq.serviceTitles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isEn ? 'Requested Services' : 'الخدمات المطلوبة'}
                  </div>
                  <ul className="space-y-1 text-sm text-slate-800 dark:text-slate-200">
                    {activeRfq.serviceTitles.map((t, idx) => (
                      <li key={idx}>• {t}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isEn ? 'Scope & Specifications' : 'تفاصيل الطلب والمواصفات'}
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded-md p-4">
                  {activeRfq.details}
                </div>
              </div>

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
                    onChange={(e) => setEditNote(e.target.value)}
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
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                >
                  {saving ? (isEn ? 'Saving...' : 'جارٍ الحفظ...') : isEn ? 'Save Updates' : 'حفظ التحديثات'}
                </button>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  {confirmDeleteId === activeRfq.id ? (
                    <div className="flex items-center justify-between gap-3 bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md px-3.5 py-2.5">
                      <span className="text-xs font-medium text-[#992618] dark:text-[#FCA5A5]">
                        {isEn ? 'Permanently delete this request?' : 'تأكيد حذف الطلب نهائياً؟'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteRfq(activeRfq)}
                          className="px-3 py-1 text-xs font-semibold text-white bg-[#B83220] rounded cursor-pointer"
                        >
                          {isEn ? 'Delete' : 'حذف'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          {isEn ? 'Cancel' : 'إلغاء'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeRfq.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#B83220] dark:hover:text-[#F07A67] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Delete Request' : 'حذف الطلب'}</span>
                    </button>
                  )}
                </div>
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
