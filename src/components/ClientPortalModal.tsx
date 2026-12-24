import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { FileText, LogOut, RefreshCw, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import OfficialInvoiceModal, {
  formatInvoiceDate,
  type InvoiceData,
} from './OfficialInvoiceModal';

export type RfqStatus = 'submitted' | 'in_review' | 'quoted' | 'closed';

interface RfqRecord {
  id: string;
  refCode: string;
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

const STATUS_META: Record<
  RfqStatus,
  { ar: string; en: string; className: string }
> = {
  submitted: {
    ar: 'تم الاستلام',
    en: 'Submitted',
    className:
      'text-[#0B1B2B] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
  },
  in_review: {
    ar: 'قيد المراجعة',
    en: 'In Review',
    className:
      'text-[#8F6B2E] dark:text-[#E5C890] bg-[#FCF7EC] dark:bg-[#2A2212] border-[#E8D6AE] dark:border-[#6B5427]',
  },
  quoted: {
    ar: 'تم إصدار العرض',
    en: 'Quoted',
    className:
      'text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border-[#BBF7D0] dark:border-[#1E5E3A]',
  },
  closed: {
    ar: 'مغلق',
    en: 'Closed',
    className:
      'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',
  },
};

interface ClientPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  refreshToken: number;
}

export default function ClientPortalModal({
  isOpen,
  onClose,
  refreshToken,
}: ClientPortalModalProps) {
  const { user, profile, signOutUser, updateUserProfile } = useAuth();
  const { isEn } = usePreferences();
  const [activeTab, setActiveTab] = useState<'requests' | 'profile'>('requests');
  const [requests, setRequests] = useState<RfqRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<InvoiceData | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setOrganization(profile.organization);
      setPhone(profile.phone);
    }
  }, [profile]);

  const loadRequests = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    setLoading(true);
    setLoadError('');
    const path = 'rfqRequests';
    try {
      const q = query(collection(db, path), where('ownerId', '==', user.uid), limit(50));
      const snap = await getDocs(q);
      const list: RfqRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          refCode: String(data.refCode ?? ''),
          clientName: String(data.clientName ?? ''),
          contact: String(data.contact ?? ''),
          location: String(data.location ?? ''),
          budget: String(data.budget ?? ''),
          details: String(data.details ?? ''),
          serviceTitles: Array.isArray(data.serviceTitles)
            ? data.serviceTitles.map((item) => String(item))
            : [],
          status: (['submitted', 'in_review', 'quoted', 'closed'].includes(data.status)
            ? data.status
            : 'submitted') as RfqStatus,
          adminNote: String(data.adminNote ?? ''),
          createdAt: data.createdAt ?? null,
        };
      });

      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setRequests(list);
    } catch (error) {
      setLoadError(
        isEn
          ? 'Could not load your requests right now. Please try again.'
          : 'تعذر تحميل الطلبات حالياً، يرجى إعادة المحاولة.'
      );
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    } finally {
      setLoading(false);
    }
  }, [user, isEn]);

  useEffect(() => {
    if (isOpen && user) {
      void loadRequests();
    }
  }, [isOpen, user, refreshToken, loadRequests]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activeInvoice) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeInvoice, onClose]);

  if (!isOpen || !user) return null;

  const handleDeleteRequest = async (record: RfqRecord) => {
    if (record.status !== 'submitted') return;
    const path = `rfqRequests/${record.id}`;
    try {
      await deleteDoc(doc(db, 'rfqRequests', record.id));
      setRequests((prev) => prev.filter((r) => r.id !== record.id));
      setFeedback(
        isEn ? `Deleted request ${record.refCode}.` : `تم حذف الطلب ${record.refCode}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setProfileSaving(true);
    setProfileSaved(false);
    try {
      await updateUserProfile({ displayName, organization, phone });
      setProfileSaved(true);
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-[#07131F]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0D1E30] rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xl flex flex-col">
        <div className="bg-[#0B1B2B] dark:bg-[#07131F] px-6 py-4 flex items-center justify-between gap-4 border-b border-[#C9A66B]/30 shrink-0">
          <div className="min-w-0">
            <h2 id="portal-modal-title" className="text-base sm:text-lg font-bold text-white truncate">
              {isEn ? 'Client & Partner Portal' : 'بوابة العملاء والشركاء'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate" dir="ltr">
              {user.email}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white border border-white/20 hover:bg-white/10 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              aria-label={isEn ? 'Close portal' : 'إغلاق البوابة'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1B2B] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-1 py-2">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'requests'
                  ? 'bg-[#0B1B2B] dark:bg-[#C2410C] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1B2B] dark:hover:text-white'
              }`}
            >
              {isEn ? 'My Requests' : 'طلباتي'} ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'bg-[#0B1B2B] dark:bg-[#C2410C] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1B2B] dark:hover:text-white'
              }`}
            >
              {isEn ? 'Account Profile' : 'بيانات الحساب'}
            </button>
          </div>

          {activeTab === 'requests' && (
            <button
              type="button"
              onClick={loadRequests}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B1B2B] dark:hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'تحديث'}</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'requests' && (
            <>
              {feedback && (
                <div className="px-4 py-2.5 text-xs font-medium text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border border-[#BBF7D0] dark:border-[#1E5E3A] rounded-md">
                  {feedback}
                </div>
              )}

              {loadError && (
                <div className="px-4 py-3 text-xs font-medium text-[#992618] dark:text-[#FCA5A5] bg-[#FDF3F1] dark:bg-[#2F1513] border border-[#EBC0B8] dark:border-[#7F1D1D] rounded-md">
                  {loadError}
                </div>
              )}

              {loading && requests.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  {isEn ? 'Loading your requests...' : 'جارٍ تحميل طلباتك...'}
                </div>
              ) : requests.length === 0 ? (
                <div className="py-12 px-4 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-md space-y-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'No saved requests yet' : 'لا توجد طلبات محفوظة حالياً'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Requests submitted via the RFQ form will automatically appear here for tracking.'
                      : 'عند إرسال طلب عرض سعر من نموذج (RFQ) سيتم حفظه هنا تلقائياً لمتابعة حالته.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {requests.map((req) => {
                    const statusMeta = STATUS_META[req.status];
                    const dateStr = req.createdAt?.toDate
                      ? req.createdAt.toDate().toISOString().slice(0, 10)
                      : '—';
                    return (
                      <article
                        key={req.id}
                        className="border border-slate-200 dark:border-slate-700 rounded-lg p-5 bg-white dark:bg-[#07131F] space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-bold text-[#0B1B2B] dark:text-white tabular-nums">
                                {req.refCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{dateStr}</span>
                            </div>
                            <h3 className="text-base font-bold text-[#0B1B2B] dark:text-white">
                              {req.clientName}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2.5 py-1 text-xs font-semibold border rounded ${statusMeta.className}`}
                            >
                              {isEn ? statusMeta.en : statusMeta.ar}
                            </span>
                            {req.status === 'submitted' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteRequest(req)}
                                className="p-1.5 text-slate-400 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                                aria-label={
                                  isEn ? `Delete ${req.refCode}` : `حذف الطلب ${req.refCode}`
                                }
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {req.serviceTitles.length > 0 && (
                          <div className="text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                              {isEn ? 'Services: ' : 'الخدمات: '}
                            </span>
                            {req.serviceTitles.join(' · ')}
                          </div>
                        )}

                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-[#0D1E30] border border-slate-100 dark:border-slate-800 rounded-md p-3.5">
                          {req.details}
                        </p>

                        {req.adminNote && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-semibold text-[#C2410C] dark:text-[#FB923C]">
                              {isEn ? 'Subul Response: ' : 'رد شركة سُبُل: '}
                            </span>
                            <span>{req.adminNote}</span>
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveInvoice({
                                refCode: req.refCode,
                                issueDate: formatInvoiceDate(
                                  req.createdAt?.toDate ? req.createdAt.toDate() : null
                                ),
                                clientName: req.clientName,
                                contact: req.contact,
                                location: req.location,
                                budget: req.budget,
                                details: req.details,
                                serviceTitles: req.serviceTitles,
                                adminNote: req.adminNote,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] border border-[#C2410C]/30 dark:border-[#FB923C]/40 hover:bg-[#FFF7ED] dark:hover:bg-[#271509] rounded-md transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isEn ? 'View Official Invoice' : 'عرض / طباعة الفاتورة'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-lg space-y-5">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Full Name' : 'الاسم الكامل'}
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Organization / Company' : 'الجهة / الشركة / المنظمة'}
                </span>
                <input
                  type="text"
                  maxLength={150}
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder={isEn ? 'e.g. Hadhramaut Foundation' : 'مثال: مؤسسة حضرموت للتنمية'}
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Phone Number' : 'رقم التواصل'}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+967 77XXXXXXX"
                  className="w-full h-11 px-3.5 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#0B1B2B] dark:focus:border-[#C9A66B]"
                />
              </label>

              {profileSaved && (
                <p className="text-xs font-medium text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border border-[#BBF7D0] dark:border-[#1E5E3A] px-3.5 py-2.5 rounded-md">
                  {isEn ? 'Profile updated successfully.' : 'تم حفظ بيانات الحساب بنجاح.'}
                </p>
              )}

              <button
                type="submit"
                disabled={profileSaving}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0B1B2B] dark:bg-[#C2410C] hover:bg-[#13293F] dark:hover:bg-[#9A3412] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
              >
                {profileSaving
                  ? isEn
                    ? 'Saving...'
                    : 'جارٍ الحفظ...'
                  : isEn
                    ? 'Save Changes'
                    : 'حفظ التعديلات'}
              </button>
            </form>
          )}
        </div>
      </div>

      <OfficialInvoiceModal
        invoice={activeInvoice}
        copyType="client"
        onClose={() => setActiveInvoice(null)}
      />
    </div>
  );
}
