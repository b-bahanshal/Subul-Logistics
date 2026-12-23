import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'b.a.o.a.2000.b.a.o.a@gmail.com';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  organization: string;
  phone: string;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfileRecord | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  signingIn: boolean;
  authError: string;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  updateUserProfile: (fields: {
    displayName: string;
    organization: string;
    phone: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const ensureProfile = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified || !firebaseUser.email) {
      setProfile(null);
      return;
    }

    const profilePath = `userProfiles/${firebaseUser.uid}`;
    const ref = doc(db, 'userProfiles', firebaseUser.uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          uid: firebaseUser.uid,
          displayName: String(data.displayName ?? firebaseUser.displayName ?? 'عميل سُبُل'),
          email: String(data.email ?? firebaseUser.email),
          organization: String(data.organization ?? ''),
          phone: String(data.phone ?? ''),
        });
      } else {
        const safeName = (firebaseUser.displayName?.trim() || firebaseUser.email.split('@')[0] || 'عميل سُبُل').slice(0, 100);
        await setDoc(ref, {
          uid: firebaseUser.uid,
          displayName: safeName,
          email: firebaseUser.email.slice(0, 200),
          organization: '',
          phone: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile({
          uid: firebaseUser.uid,
          displayName: safeName,
          email: firebaseUser.email,
          organization: '',
          phone: '',
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  }, []);

  const checkAdminRole = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified || !firebaseUser.email) {
      setIsAdmin(false);
      setIsSuperAdmin(false);
      return;
    }
    const normalizedEmail = firebaseUser.email.toLowerCase();
    if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      setIsAdmin(true);
      setIsSuperAdmin(true);
      return;
    }
    setIsSuperAdmin(false);
    try {
      const [uidSnap, emailSnap] = await Promise.all([
        getDoc(doc(db, 'admins', firebaseUser.uid)),
        getDoc(doc(db, 'adminEmails', normalizedEmail)),
      ]);
      setIsAdmin(uidSnap.exists() || emailSnap.exists());
    } catch {
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await Promise.all([ensureProfile(firebaseUser), checkAdminRole(firebaseUser)]);
        } catch {
          // Structured error already logged inside handleFirestoreError
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureProfile, checkAdminRole]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('تم إلغاء نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('قام المتصفح بحظر نافذة تسجيل الدخول، يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.');
      } else {
        setAuthError('تعذر إتمام تسجيل الدخول حالياً، يرجى المحاولة مرة أخرى.');
      }
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
    setIsSuperAdmin(false);
    setAuthError('');
  }, []);

  const updateUserProfile = useCallback(
    async (fields: { displayName: string; organization: string; phone: string }) => {
      if (!user) return;
      const safeName = fields.displayName.trim().slice(0, 100);
      const safeOrg = fields.organization.trim().slice(0, 150);
      const safePhone = fields.phone.trim().slice(0, 40);
      if (!safeName) return;

      const profilePath = `userProfiles/${user.uid}`;
      try {
        await updateDoc(doc(db, 'userProfiles', user.uid), {
          displayName: safeName,
          organization: safeOrg,
          phone: safePhone,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: safeName,
                organization: safeOrg,
                phone: safePhone,
              }
            : prev
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, profilePath);
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        isSuperAdmin,
        signingIn,
        authError,
        clearAuthError: () => setAuthError(''),
        signInWithGoogle,
        signOutUser,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
