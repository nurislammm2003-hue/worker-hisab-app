import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateAuthProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  APP_VERSION,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreUnavailableError,
  OperationType,
} from '../firebase';
import {
  AdminNotification,
  AiChatMessage,
  AppConfig,
  BookPost,
  BookRoom,
  BookRoomColor,
  CustomFeature,
  CustomFeaturePlacement,
  CustomFeatureToolMode,
  ExpenseEntry,
  Language,
  LoanEntry,
  LocalUserBundle,
  NoteEntry,
  NoticeItem,
  SalaryConfig,
  ShopDueEntry,
  SubPageId,
  SupportMessage,
  SupportThread,
  TabId,
  ThemeMode,
  TrackedUser,
  UserProfile,
  WorkLog,
} from '../types';
import { roundMoney } from '../i18n';
import {
  detectDeviceName,
  getOrCreatePersistentDeviceId,
  legacyDeviceIdForUid,
  resolvePersistentDeviceId,
  setPersistentDeviceId,
} from '../utils/deviceDetector';
import {
  calculateLoanTotals,
  calculateMonthExpenses,
  calculateMonthlySummary,
  calculateOutstandingDues,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/salaryCalc';
import { groupTrackedUsersByPerson } from '../utils/userDedupe';

const GUEST_STORAGE_KEY = 'wh_guest_bundle_v1';
const LANG_KEY = 'wh_lang_v1';
const THEME_KEY = 'wh_theme_v1';
const READ_NOTICES_KEY = 'wh_read_notices_v1';
const BOOK_ROOMS_CACHE_KEY = 'wh_book_rooms_v1';
const BOOK_POSTS_CACHE_KEY = 'wh_book_posts_v1';
const BOOK_LIKES_CACHE_KEY = 'wh_liked_books_v1';
const CUSTOM_FEATURES_CACHE_KEY = 'wh_custom_features_v1';
const TRACKED_USER_CODE_KEY = 'wh_tracked_user_code_v1';
const SYS_INFO_PIN_KEY = 'wh_admin_pin_3525_v3';
const DEFAULT_SYS_INFO_PIN = '3525';

function isDeviceTargetId(id: string | null | undefined): id is string {
  return Boolean(id && id.startsWith('dev_'));
}

function getUserCodeNum(code: string | undefined): number {
  return parseInt((code || '').replace(/[^0-9]/g, ''), 10) || 999999;
}

export const DEFAULT_BOOK_ROOMS: BookRoom[] = [
  {
    id: 'islamic_story',
    name: 'ইসলামিক গল্প',
    nameEn: 'Islamic Stories',
    emoji: '📖',
    colorKey: 'emerald',
    order: 1,
    isActive: true,
    isDefault: true,
  },
  {
    id: 'islamic_history',
    name: 'ইসলামিক কাহিনী',
    nameEn: 'Islamic Tales',
    emoji: '🕋',
    colorKey: 'teal',
    order: 2,
    isActive: true,
    isDefault: true,
  },
  {
    id: 'gojol',
    name: 'গজল',
    nameEn: 'Gojol',
    emoji: '🎵',
    colorKey: 'blue',
    order: 3,
    isActive: true,
    isDefault: true,
  },
  {
    id: 'song',
    name: 'গান',
    nameEn: 'Songs',
    emoji: '🎶',
    colorKey: 'pink',
    order: 4,
    isActive: true,
    isDefault: true,
  },
  {
    id: 'poem',
    name: 'কবিতা',
    nameEn: 'Poems',
    emoji: '✍️',
    colorKey: 'purple',
    order: 5,
    isActive: true,
    isDefault: true,
  },
  {
    id: 'puzzle',
    name: 'ধাঁধা',
    nameEn: 'Riddles & Puzzles',
    emoji: '🧩',
    colorKey: 'amber',
    order: 6,
    isActive: true,
    isDefault: true,
  },
];

function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultProfile(uid = 'guest', email = '', name = 'গার্মেন্টস কর্মী'): UserProfile {
  return {
    uid,
    email,
    name,
    bio: '',
    phone: '',
    companyName: '',
    designation: '',
    grade: '',
    workerId: '',
    joiningDate: '',
    photoDataUrl: '',
    role: 'user',
    isBlocked: false,
  };
}

function createDefaultConfig(ownerId = 'guest'): SalaryConfig {
  return {
    ownerId,
    basicSalary: 12500,
    otRatePerHour: 65,
    nightBillAmount: 100,
    tiffinBillAmount: 40,
    attendanceBonus: 800,
    productionBonus: 500,
    otherBonuses: [],
    incomeTarget: 30000,
    expenseTarget: 20000,
  };
}

function createEmptyBundle(uid = 'guest', email = '', name = 'গার্মেন্টস কর্মী'): LocalUserBundle {
  return {
    profile: createDefaultProfile(uid, email, name),
    config: createDefaultConfig(uid),
    workLogs: [],
    expenses: [],
    shopDues: [],
    loans: [],
    notes: [],
  };
}

function loadBundleFromStorage(key: string): LocalUserBundle | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as LocalUserBundle;
  } catch {
    return null;
  }
}

function saveBundleToStorage(key: string, bundle: LocalUserBundle) {
  try {
    localStorage.setItem(key, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota warnings
  }
}

const DEFAULT_NOTICES: NoticeItem[] = [
  {
    id: 'welcome_notice',
    title: 'Worker Hisab অ্যাপে স্বাগতম!',
    body: 'প্রতিদিনের ওভারটাইম, নাইট বিল, টিফিন বিল ও খরচ সহজে হিসাব রাখুন। অফলাইনেও সব হিসাব সেভ থাকবে এবং জিমেইল যুক্ত করলে ক্লাউডে নিরাপদ ব্যাকআপ থাকবে।',
    category: 'notice',
    versionTag: `v${APP_VERSION}`,
    authorId: 'system',
  },
];

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  activeTab: TabId;
  setActiveTab: (t: TabId) => void;
  subPage: SubPageId;
  setSubPage: (p: SubPageId) => void;
  calculatorOpen: boolean;
  setCalculatorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedMonth: string;
  setSelectedMonth: (m: string) => void;

  authReady: boolean;
  authUser: User | null;
  isVerifiedUser: boolean;
  isAdmin: boolean;
  adminExists: boolean;
  adminRegistryLoaded: boolean;
  claimSingleAdmin: () => Promise<{
    ok: boolean;
    needsVerification?: boolean;
    alreadyClaimed?: boolean;
  }>;
  impersonatedUserId: string | null;
  enterSupportMode: (targetUid: string) => void;
  exitSupportMode: () => void;

  bundle: LocalUserBundle;
  notices: NoticeItem[];
  appConfig: AppConfig | null;
  unreadNoticesCount: number;
  markAllNoticesRead: () => void;
  updateAvailable: boolean;
  applyAppUpdate: () => void;

  // Support chat
  supportMessages: SupportMessage[];
  supportThread: SupportThread | null;
  sendSupportMessage: (threadUserId: string, text: string, asAdmin: boolean) => Promise<void>;
  loadSupportMessagesForAdmin: (threadUserId: string) => () => void;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<{ needsVerification: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<{ needsVerification: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  signOutAccount: () => Promise<void>;

  // CRUD actions
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updateSalaryConfig: (patch: Partial<SalaryConfig>) => Promise<void>;
  saveWorkLog: (
    data: Omit<WorkLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteWorkLog: (id: string) => Promise<void>;
  saveExpense: (
    data: Omit<ExpenseEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'whereSpent'> & {
      whereSpent?: string;
    },
    existingId?: string
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  saveShopDue: (
    data: Omit<ShopDueEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteShopDue: (id: string) => Promise<void>;
  saveLoan: (
    data: Omit<LoanEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  saveNote: (
    data: Omit<NoteEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  // Backup / Restore JSON & Reset
  exportLocalBackupJson: () => string;
  importLocalBackupJson: (jsonText: string) => Promise<void>;
  resetUserData: () => Promise<void>;

  // Admin actions
  adminUsers: UserProfile[];
  loadAdminUsers: () => Promise<void>;
  trackedUsers: TrackedUser[];
  adminNotifications: AdminNotification[];
  myDeviceId: string;
  myDeviceCode: string;
  refreshTrackedUsers: () => Promise<void>;
  toggleBlockUser: (targetId: string, blocked: boolean, linkedDeviceId?: string) => Promise<void>;
  publishNotice: (
    title: string,
    body: string,
    category: 'notice' | 'update' | 'urgent',
    versionTag: string
  ) => Promise<void>;
  deleteNotice: (noticeId: string) => Promise<void>;
  adminThreads: SupportThread[];
  loadAdminThreads: () => Promise<void>;

  // Books feature
  bookRooms: BookRoom[];
  bookPosts: BookPost[];
  likedBookPostIds: string[];
  saveBookRoom: (data: {
    name: string;
    nameEn?: string;
    emoji: string;
    colorKey: BookRoomColor;
  }) => Promise<string | undefined>;
  deleteBookRoom: (roomId: string) => Promise<void>;
  saveBookPost: (
    data: {
      roomId: string;
      title: string;
      content: string;
      authorName: string;
      imageDataUrl?: string;
    },
    existingId?: string
  ) => Promise<void>;
  deleteBookPost: (postId: string) => Promise<void>;
  toggleLikeBookPost: (postId: string) => Promise<void>;
  syncPostLikeStatus: (postId: string) => Promise<void>;

  // Dynamic Custom Features & Version Update Push
  customFeatures: CustomFeature[];
  activeCustomFeatures: CustomFeature[];
  selectedCustomFeature: CustomFeature | null;
  setSelectedCustomFeature: (feature: CustomFeature | null) => void;
  saveCustomFeature: (
    data: {
      name: string;
      emoji: string;
      description: string;
      content?: string;
      placement: CustomFeaturePlacement;
      toolMode?: CustomFeatureToolMode;
      isActive: boolean;
    },
    existingId?: string
  ) => Promise<void>;
  toggleCustomFeatureActive: (featureId: string, isActive: boolean) => Promise<void>;
  deleteCustomFeature: (featureId: string) => Promise<void>;
  pushVersionUpdate: (version: string, title: string, notes: string) => Promise<void>;

  // AI Assistant Chat
  aiMessages: AiChatMessage[];
  aiSending: boolean;
  aiGeneratingImage: boolean;
  aiError: string;
  canRetryAi: boolean;
  sendAiMessage: (
    text: string,
    attachment?: {
      mimeType: string;
      data: string;
      name: string;
      kind: 'image' | 'pdf' | 'file';
      previewUrl?: string;
    },
    options?: { forceImage?: boolean }
  ) => Promise<void>;
  retryLastAiRequest: () => Promise<void>;
  regenerateAiImage: (prompt: string) => Promise<void>;
  clearAiChat: () => Promise<void>;

  // Hidden System Info PIN Gate (user sets own 4-digit PIN on first tap)
  hasSystemPin: boolean;
  systemUnlocked: boolean;
  adminSessionVerified: boolean;
  markAdminSessionVerified: () => void;
  setupSystemPin: (newPin: string) => boolean;
  verifySystemPin: (attempt: string) => boolean;
  updateSystemPin: (newPin: string) => boolean;
  lockSystemInfo: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'en' ? 'en' : 'bn';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [subPageState, setSubPageState] = useState<SubPageId>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());

  const [systemPin, setSystemPin] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SYS_INFO_PIN_KEY);
      return saved && /^\d{4}$/.test(saved) ? saved : DEFAULT_SYS_INFO_PIN;
    } catch {
      return DEFAULT_SYS_INFO_PIN;
    }
  });
  const [systemUnlocked, setSystemUnlocked] = useState(false);
  const [adminSessionVerified, setAdminSessionVerified] = useState(false);

  const setSubPage = useCallback((next: SubPageId) => {
    setSubPageState(next);
    if (next !== 'admin' && next !== 'admin_login') {
      setSystemUnlocked(false);
      setAdminSessionVerified(false);
    }
  }, []);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authTick, setAuthTick] = useState(0);
  const [adminSingletonUid, setAdminSingletonUid] = useState<string | null>(null);
  const [adminRegistryLoaded, setAdminRegistryLoaded] = useState(false);
  const [impersonatedUserId, setImpersonatedUserId] = useState<string | null>(null);

  const [bundle, setBundle] = useState<LocalUserBundle>(() => {
    return loadBundleFromStorage(GUEST_STORAGE_KEY) || createEmptyBundle();
  });

  const [notices, setNotices] = useState<NoticeItem[]>(DEFAULT_NOTICES);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [readNoticeIds, setReadNoticeIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(READ_NOTICES_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [supportThread, setSupportThread] = useState<SupportThread | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [trackedUsers, setTrackedUsers] = useState<TrackedUser[]>([]);
  const [trackedUsersLoaded, setTrackedUsersLoaded] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [myDeviceId, setMyDeviceId] = useState<string>(() => getOrCreatePersistentDeviceId());
  const [myDeviceCode, setMyDeviceCode] = useState<string>(() => {
    try {
      return localStorage.getItem(TRACKED_USER_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [deviceTrackingReady, setDeviceTrackingReady] = useState(false);
  const [isDeviceBlocked, setIsDeviceBlocked] = useState(false);
  const lastTrackedSyncSigRef = useRef<string>('');
  const backfillingUidsRef = useRef<Set<string>>(new Set());
  const mergedDuplicatesDoneRef = useRef(false);
  const deviceSyncInFlightRef = useRef(false);
  const signingUpInFlightRef = useRef(false);
  const bundleRef = useRef<LocalUserBundle>(bundle);
  bundleRef.current = bundle;
  const [adminThreads, setAdminThreads] = useState<SupportThread[]>([]);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [swUpdateFn, setSwUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('wh_pin_code_v1');
    } catch {
      // Ignore storage cleanup errors
    }
  }, []);

  const [customBookRooms, setCustomBookRooms] = useState<BookRoom[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOK_ROOMS_CACHE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [bookPosts, setBookPosts] = useState<BookPost[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOK_POSTS_CACHE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [likedBookPostIds, setLikedBookPostIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOK_LIKES_CACHE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [customFeatures, setCustomFeatures] = useState<CustomFeature[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CUSTOM_FEATURES_CACHE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [selectedCustomFeature, setSelectedCustomFeature] = useState<CustomFeature | null>(null);

  const activeCustomFeatures = useMemo(
    () => customFeatures.filter((f) => f.isActive),
    [customFeatures]
  );

  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([]);
  const [aiSending, setAiSending] = useState(false);
  const [aiGeneratingImage, setAiGeneratingImage] = useState(false);
  const [aiError, setAiError] = useState('');
  const [canRetryAi, setCanRetryAi] = useState(false);
  const lastFailedAiRef = useRef<
    | {
        kind: 'chat';
        history: AiChatMessage[];
        attachment?: {
          mimeType: string;
          data: string;
          name: string;
          kind: 'image' | 'pdf' | 'file';
          previewUrl?: string;
        };
      }
    | { kind: 'image'; prompt: string }
    | null
  >(null);

  const bookRooms = useMemo(() => {
    const merged = [...DEFAULT_BOOK_ROOMS];
    for (const r of customBookRooms) {
      if (!merged.some((d) => d.id === r.id)) {
        merged.push(r);
      }
    }
    return merged.sort((a, b) => (a.order || 99) - (b.order || 99));
  }, [customBookRooms]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    localStorage.setItem(LANG_KEY, next);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Listen for updates on the Service Worker registered in index.html (/sw.js)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let active = true;
    navigator.serviceWorker
      .getRegistration('/')
      .then((reg) => {
        if (!active || !reg) return;
        if (reg.waiting) {
          setUpdateAvailable(true);
          setSwUpdateFn(() => async () => {
            reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
            window.location.reload();
          });
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
              setSwUpdateFn(() => async () => {
                installing.postMessage({ type: 'SKIP_WAITING' });
                window.location.reload();
              });
            }
          });
        });
      })
      .catch(() => {
        // Ignore unsupported service worker environments
      });
    return () => {
      active = false;
    };
  }, []);

  const applyAppUpdate = useCallback(() => {
    if (swUpdateFn) {
      swUpdateFn().catch(() => window.location.reload());
    } else {
      window.location.reload();
    }
  }, [swUpdateFn]);

  // Derived auth flags (reacts to authTick after reload)
  const isVerifiedUser = Boolean(authTick >= 0 && authUser && authUser.emailVerified);
  const adminExists = Boolean(adminSingletonUid);
  const isAdmin = Boolean(
    isVerifiedUser && adminSingletonUid && authUser?.uid === adminSingletonUid
  );
  const activeTargetUid =
    isAdmin && impersonatedUserId
      ? impersonatedUserId
      : authUser?.uid || myDeviceId || null;
  const isDeviceTarget = isDeviceTargetId(activeTargetUid);

  const currentStorageKey =
    isAdmin && impersonatedUserId
      ? `wh_user_bundle_${impersonatedUserId}`
      : authUser?.uid
        ? `wh_user_bundle_${authUser.uid}`
        : GUEST_STORAGE_KEY;

  // Persist current bundle to localStorage automatically
  useEffect(() => {
    saveBundleToStorage(currentStorageKey, bundle);
  }, [bundle, currentStorageKey]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      setAuthTick((t) => t + 1);
      if (!user) {
        setImpersonatedUserId(null);
        setAdminSingletonUid(null);
        setAdminRegistryLoaded(false);
        setBundle(loadBundleFromStorage(GUEST_STORAGE_KEY) || createEmptyBundle());
      } else {
        const cached = loadBundleFromStorage(`wh_user_bundle_${user.uid}`);
        if (cached) {
          setBundle({
            ...cached,
            profile: {
              ...cached.profile,
              uid: user.uid,
              email: user.email || cached.profile.email || '',
              name: cached.profile.name || user.displayName || 'গার্মেন্টস কর্মী',
            },
          });
        } else {
          setBundle(
            createEmptyBundle(
              user.uid,
              user.email || '',
              user.displayName || 'গার্মেন্টস কর্মী'
            )
          );
        }
      }
    });
    return unsub;
  }, []);

  // Load Single Admin Registry lock whenever signed in
  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    const loadRegistry = async () => {
      try {
        const snap = await getDoc(doc(db, 'admin_registry', 'singleton'));
        if (cancelled) return;
        if (snap.exists()) {
          setAdminSingletonUid((snap.data()?.adminUid as string) || null);
        } else {
          setAdminSingletonUid(null);
        }
      } catch {
        // Ignore offline error
      } finally {
        if (!cancelled) setAdminRegistryLoaded(true);
      }
    };
    loadRegistry();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, authTick]);

  // Ensure user document & migrate guest offline data once on new account creation
  useEffect(() => {
    if (!authReady || !authUser || signingUpInFlightRef.current) return;
    let cancelled = false;

    const bootstrapUserDoc = async () => {
      const uid = authUser.uid;
      const userRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userRef);
        if (cancelled || signingUpInFlightRef.current) return;

        if (!snap.exists()) {
          const guest = loadBundleFromStorage(GUEST_STORAGE_KEY);
          const safeName = (authUser.displayName || guest?.profile?.name || 'গার্মেন্টস কর্মী')
            .trim()
            .slice(0, 100) || 'গার্মেন্টস কর্মী';
          const starterProfile: UserProfile = {
            uid,
            email: (authUser.email || '').trim().slice(0, 200),
            name: safeName,
            bio: (guest?.profile?.bio || '').slice(0, 250),
            phone: (guest?.profile?.phone || '').slice(0, 30),
            companyName: (guest?.profile?.companyName || '').slice(0, 120),
            designation: (guest?.profile?.designation || '').slice(0, 80),
            grade: (guest?.profile?.grade || '').slice(0, 40),
            workerId: (guest?.profile?.workerId || '').slice(0, 60),
            joiningDate: (guest?.profile?.joiningDate || '').slice(0, 30),
            photoDataUrl: (guest?.profile?.photoDataUrl || '').slice(0, 150000),
            role: 'user',
            isBlocked: false,
          };

          await setDoc(userRef, {
            ...starterProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const gCfg = guest?.config;
          const starterConfig: SalaryConfig = {
            ownerId: uid,
            basicSalary: Number(gCfg?.basicSalary) >= 0 ? Number(gCfg?.basicSalary) : 12500,
            otRatePerHour: Number(gCfg?.otRatePerHour) >= 0 ? Number(gCfg?.otRatePerHour) : 65,
            nightBillAmount: Number(gCfg?.nightBillAmount) >= 0 ? Number(gCfg?.nightBillAmount) : 100,
            tiffinBillAmount: Number(gCfg?.tiffinBillAmount) >= 0 ? Number(gCfg?.tiffinBillAmount) : 40,
            attendanceBonus: Number(gCfg?.attendanceBonus) >= 0 ? Number(gCfg?.attendanceBonus) : 800,
            productionBonus: Number(gCfg?.productionBonus) >= 0 ? Number(gCfg?.productionBonus) : 500,
            otherBonuses: Array.isArray(gCfg?.otherBonuses) ? gCfg.otherBonuses.slice(0, 20) : [],
            incomeTarget: Number(gCfg?.incomeTarget) >= 0 ? Number(gCfg?.incomeTarget) : 30000,
            expenseTarget: Number(gCfg?.expenseTarget) >= 0 ? Number(gCfg?.expenseTarget) : 20000,
          };
          await setDoc(doc(db, 'users', uid, 'config', 'main'), {
            ...starterConfig,
            updatedAt: serverTimestamp(),
          });

          // Migrate offline guest entries if present, then clear guest slot to avoid leaking across accounts
          if (guest) {
            const batch = writeBatch(db);
            let ops = 0;
            const addBatchItem = (colName: string, id: string, payload: Record<string, unknown>) => {
              if (ops >= 400) return;
              batch.set(doc(db, 'users', uid, colName, id), {
                ...payload,
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              ops++;
            };
            (guest.workLogs || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('work_logs', id || makeId('wl'), rest);
            });
            (guest.expenses || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('expenses', id || makeId('ex'), {
                ...rest,
                whereSpent: typeof rest.whereSpent === 'string' ? rest.whereSpent.slice(0, 120) : '',
              });
            });
            (guest.shopDues || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('shop_dues', id || makeId('sd'), rest);
            });
            (guest.loans || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('loans', id || makeId('ln'), rest);
            });
            (guest.notes || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('notes', id || makeId('nt'), rest);
            });
            if (ops > 0) await batch.commit();
            try {
              localStorage.removeItem(GUEST_STORAGE_KEY);
            } catch {
              // Ignore storage cleanup warnings
            }
          }
        }
      } catch (err) {
        console.warn('User bootstrap queued/deferred:', err);
      }
    };

    bootstrapUserDoc();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser]);

  // Attach Firestore real-time listeners (supports both Gmail users/* AND Device-only tracked_users/*)
  useEffect(() => {
    if (!authReady || !activeTargetUid) return;

    const targetId = activeTargetUid;
    const deviceTarget = isDeviceTargetId(targetId);

    // If targeting a Gmail user (`users/{uid}`), require signed-in auth
    if (!deviceTarget && !authUser) return;
    // If guest on own device (not Admin support mode), wait until tracking doc exists
    if (deviceTarget && !(isAdmin && impersonatedUserId === targetId) && !deviceTrackingReady) return;

    const rootCol = deviceTarget ? 'tracked_users' : 'users';
    const unsubs: (() => void)[] = [];

    const onListenerError = (op: OperationType, path: string) => (error: unknown) => {
      if (isFirestoreUnavailableError(error)) {
        console.warn(`Firestore offline cache active for ${path}`);
        return;
      }
      if (!deviceTarget) {
        handleFirestoreError(error, op, path);
      } else {
        console.warn(`Device workspace listener (${path}):`, error);
      }
    };

    if (deviceTarget) {
      // Seed initial device bundle up to Firestore once if guest has local entries and cloud config/profile doesn't exist yet
      if (!(isAdmin && impersonatedUserId === targetId)) {
        const seedDeviceWorkspaceIfNeeded = async () => {
          try {
            const cfgSnap = await getDoc(doc(db, 'tracked_users', targetId, 'config', 'main'));
            const profSnap = await getDoc(doc(db, 'tracked_users', targetId, 'profile', 'main'));
            if (!cfgSnap.exists() || !profSnap.exists()) {
              const current = bundleRef.current;
              const batch = writeBatch(db);
              if (!profSnap.exists()) {
                batch.set(doc(db, 'tracked_users', targetId, 'profile', 'main'), {
                  ...current.profile,
                  uid: targetId,
                  email: current.profile.email || '',
                  name: (current.profile.name || 'গার্মেন্টস কর্মী').slice(0, 100),
                  role: 'user',
                  isBlocked: false,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              if (!cfgSnap.exists()) {
                const { updatedAt: _u, ...restCfg } = current.config;
                batch.set(doc(db, 'tracked_users', targetId, 'config', 'main'), {
                  ...restCfg,
                  ownerId: targetId,
                  updatedAt: serverTimestamp(),
                });
              }
              let ops = 2;
              const seedItems = (col: string, items: { id: string }[]) => {
                items.forEach((item) => {
                  if (ops >= 400 || !item.id) return;
                  const { id, createdAt: _c, updatedAt: _u, ...rest } = item as Record<string, unknown> & {
                    id: string;
                    createdAt?: unknown;
                    updatedAt?: unknown;
                  };
                  batch.set(doc(db, 'tracked_users', targetId, col, id), {
                    ...rest,
                    ownerId: targetId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  ops++;
                });
              };
              seedItems('work_logs', current.workLogs);
              seedItems('expenses', current.expenses);
              seedItems('shop_dues', current.shopDues);
              seedItems('loans', current.loans);
              seedItems('notes', current.notes);
              await batch.commit();
            }
          } catch {
            // Ignore offline/deferred initial sync
          }
        };
        void seedDeviceWorkspaceIfNeeded();
      }

      // Listen to tracked_users/{deviceId} for block state & fallback profileName
      unsubs.push(
        onSnapshot(
          doc(db, 'tracked_users', targetId),
          (snap) => {
            if (snap.exists()) {
              const trackedData = snap.data({ serverTimestamps: 'estimate' }) as TrackedUser;
              const blocked = Boolean(trackedData.isBlocked);
              if (!(isAdmin && impersonatedUserId === targetId)) {
                setIsDeviceBlocked(blocked);
              }
              setBundle((prev) => ({
                ...prev,
                profile: {
                  ...prev.profile,
                  uid: targetId,
                  name: prev.profile.name && prev.profile.name !== 'গার্মেন্টস কর্মী'
                    ? prev.profile.name
                    : trackedData.profileName || prev.profile.name,
                  email: trackedData.email || prev.profile.email || '',
                  isBlocked: blocked,
                },
              }));
            }
          },
          onListenerError(OperationType.GET, `tracked_users/${targetId}`)
        )
      );

      // Listen to tracked_users/{deviceId}/profile/main
      unsubs.push(
        onSnapshot(
          doc(db, 'tracked_users', targetId, 'profile', 'main'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data({ serverTimestamps: 'estimate' }) as UserProfile;
              setBundle((prev) => ({
                ...prev,
                profile: {
                  ...data,
                  isBlocked: prev.profile.isBlocked,
                },
              }));
            }
          },
          onListenerError(OperationType.GET, `tracked_users/${targetId}/profile/main`)
        )
      );
    } else {
      // 1. Signed-in User Profile
      unsubs.push(
        onSnapshot(
          doc(db, 'users', targetId),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data({ serverTimestamps: 'estimate' }) as UserProfile;
              setBundle((prev) => ({ ...prev, profile: data }));
            }
          },
          onListenerError(OperationType.GET, `users/${targetId}`)
        )
      );
    }

    // 2. Salary Config
    unsubs.push(
      onSnapshot(
        doc(db, rootCol, targetId, 'config', 'main'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data({ serverTimestamps: 'estimate' }) as SalaryConfig;
            setBundle((prev) => ({ ...prev, config: data }));
          }
        },
        onListenerError(OperationType.GET, `${rootCol}/${targetId}/config/main`)
      )
    );

    // 3. Work Logs
    unsubs.push(
      onSnapshot(
        query(collection(db, rootCol, targetId, 'work_logs'), orderBy('date', 'desc'), limit(500)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<WorkLog, 'id'>),
            id: d.id,
          }));
          if (!deviceTarget || !snap.empty || (isAdmin && impersonatedUserId === targetId)) {
            setBundle((prev) => ({ ...prev, workLogs: items }));
          }
        },
        onListenerError(OperationType.LIST, `${rootCol}/${targetId}/work_logs`)
      )
    );

    // 4. Expenses
    unsubs.push(
      onSnapshot(
        query(collection(db, rootCol, targetId, 'expenses'), orderBy('date', 'desc'), limit(600)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<ExpenseEntry, 'id'>),
            id: d.id,
          }));
          if (!deviceTarget || !snap.empty || (isAdmin && impersonatedUserId === targetId)) {
            setBundle((prev) => ({ ...prev, expenses: items }));
          }
        },
        onListenerError(OperationType.LIST, `${rootCol}/${targetId}/expenses`)
      )
    );

    // 5. Shop Dues
    unsubs.push(
      onSnapshot(
        query(collection(db, rootCol, targetId, 'shop_dues'), orderBy('date', 'desc'), limit(400)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<ShopDueEntry, 'id'>),
            id: d.id,
          }));
          if (!deviceTarget || !snap.empty || (isAdmin && impersonatedUserId === targetId)) {
            setBundle((prev) => ({ ...prev, shopDues: items }));
          }
        },
        onListenerError(OperationType.LIST, `${rootCol}/${targetId}/shop_dues`)
      )
    );

    // 6. Loans
    unsubs.push(
      onSnapshot(
        query(collection(db, rootCol, targetId, 'loans'), orderBy('date', 'desc'), limit(400)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<LoanEntry, 'id'>),
            id: d.id,
          }));
          if (!deviceTarget || !snap.empty || (isAdmin && impersonatedUserId === targetId)) {
            setBundle((prev) => ({ ...prev, loans: items }));
          }
        },
        onListenerError(OperationType.LIST, `${rootCol}/${targetId}/loans`)
      )
    );

    // 7. Notes
    unsubs.push(
      onSnapshot(
        query(collection(db, rootCol, targetId, 'notes'), orderBy('date', 'desc'), limit(150)),
        (snap) => {
          const items = snap.docs.map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<NoteEntry, 'id'>),
            id: d.id,
          }));
          if (!deviceTarget || !snap.empty || (isAdmin && impersonatedUserId === targetId)) {
            setBundle((prev) => ({ ...prev, notes: items }));
          }
        },
        onListenerError(OperationType.LIST, `${rootCol}/${targetId}/notes`)
      )
    );

    // 8-10: Signed-in user globals (notices, app_config, own support_thread)
    if (authUser) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(30)),
          (snap) => {
            if (!snap.empty) {
              const items = snap.docs.map((d) => ({
                ...(d.data({ serverTimestamps: 'estimate' }) as Omit<NoticeItem, 'id'>),
                id: d.id,
              }));
              setNotices(items);
            }
          },
          onListenerError(OperationType.LIST, 'notices')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'app_config', 'latest'),
          (snap) => {
            if (snap.exists()) {
              const cfg = snap.data({ serverTimestamps: 'estimate' }) as AppConfig;
              setAppConfig(cfg);
              if (cfg.version && cfg.version !== APP_VERSION) {
                setUpdateAvailable(true);
              }
            }
          },
          onListenerError(OperationType.GET, 'app_config/latest')
        )
      );

      const ownUid = authUser.uid;
      unsubs.push(
        onSnapshot(
          doc(db, 'support_threads', ownUid),
          (snap) => {
            if (snap.exists()) {
              setSupportThread({
                ...(snap.data({ serverTimestamps: 'estimate' }) as Omit<SupportThread, 'id'>),
                id: snap.id,
              });
            } else {
              setSupportThread(null);
            }
          },
          onListenerError(OperationType.GET, `support_threads/${ownUid}`)
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, authUser, activeTargetUid, isAdmin, impersonatedUserId, deviceTrackingReady]);

  // Listen to own support thread messages only once the parent thread document exists
  const hasSupportThread = Boolean(supportThread);
  useEffect(() => {
    if (!authReady || !authUser || !hasSupportThread) {
      setSupportMessages([]);
      return;
    }
    const ownUid = authUser.uid;
    const unsub = onSnapshot(
      query(
        collection(db, 'support_threads', ownUid, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(100)
      ),
      (snap) => {
        const msgs = snap.docs.map((d) => ({
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<SupportMessage, 'id'>),
          id: d.id,
        }));
        setSupportMessages(msgs);
      },
      (error) => {
        if (isFirestoreUnavailableError(error)) {
          console.warn(`Firestore offline cache active for support_threads/${ownUid}/messages`);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, `support_threads/${ownUid}/messages`);
      }
    );
    return unsub;
  }, [authReady, authUser, hasSupportThread]);

  // Listen to published Books rooms & writings globally (real-time for all users + offline cache)
  useEffect(() => {
    if (!authReady) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'book_rooms'), where('isActive', '==', true), limit(50)),
        (snap) => {
          const rooms = snap.docs
            .map((d) => ({
              ...(d.data({ serverTimestamps: 'estimate' }) as Omit<BookRoom, 'id'>),
              id: d.id,
            }))
            .sort((a, b) => (a.order || 99) - (b.order || 99));
          setCustomBookRooms(rooms);
          try {
            localStorage.setItem(BOOK_ROOMS_CACHE_KEY, JSON.stringify(rooms));
          } catch {
            // Ignore cache quota warnings
          }
        },
        (err) => {
          if (isFirestoreUnavailableError(err)) {
            console.warn('Firestore offline cache active for book_rooms');
            return;
          }
          console.warn('book_rooms listener warning:', err);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'book_posts'), where('isPublished', '==', true), limit(250)),
        (snap) => {
          const getMs = (ts: unknown, fallbackDate: string): number => {
            if (ts && typeof ts === 'object') {
              const maybeTs = ts as { toMillis?: () => number; seconds?: number };
              if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
              if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
            }
            if (fallbackDate) {
              const parsed = Date.parse(fallbackDate);
              if (!Number.isNaN(parsed)) return parsed;
            }
            return 0;
          };

          const posts = snap.docs
            .map((d) => ({
              ...(d.data({ serverTimestamps: 'estimate' }) as Omit<BookPost, 'id'>),
              id: d.id,
            }))
            .sort((a, b) => getMs(b.createdAt, b.publishedAt) - getMs(a.createdAt, a.publishedAt));

          setBookPosts(posts);
          try {
            localStorage.setItem(BOOK_POSTS_CACHE_KEY, JSON.stringify(posts));
          } catch {
            // Ignore cache quota warnings
          }
        },
        (err) => {
          if (isFirestoreUnavailableError(err)) {
            console.warn('Firestore offline cache active for book_posts');
            return;
          }
          console.warn('book_posts listener warning:', err);
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady]);

  // Listen to Dynamic Custom Features globally (Admin reads all; users read active ones)
  useEffect(() => {
    if (!authReady) return;
    const featuresQuery = isAdmin
      ? query(collection(db, 'custom_features'), limit(60))
      : query(collection(db, 'custom_features'), where('isActive', '==', true), limit(60));

    const unsub = onSnapshot(
      featuresQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            ...(d.data({ serverTimestamps: 'estimate' }) as Omit<CustomFeature, 'id'>),
            id: d.id,
          }))
          .sort((a, b) => (a.order || 0) - (b.order || 0));
        setCustomFeatures(list);
        try {
          localStorage.setItem(CUSTOM_FEATURES_CACHE_KEY, JSON.stringify(list));
        } catch {
          // Ignore cache quota warnings
        }
      },
      (err) => {
        if (isFirestoreUnavailableError(err)) {
          console.warn('Firestore offline cache active for custom_features');
          return;
        }
        console.warn('custom_features listener warning:', err);
      }
    );

    return () => unsub();
  }, [authReady, isAdmin]);

  // Load & sync AI chat messages per user (localStorage instant + Firestore sync when verified)
  const aiChatStorageKey = `wh_ai_chat_v1_${activeTargetUid || 'guest'}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(aiChatStorageKey);
      if (saved) {
        setAiMessages(JSON.parse(saved) as AiChatMessage[]);
      } else {
        setAiMessages([]);
      }
    } catch {
      setAiMessages([]);
    }
  }, [aiChatStorageKey]);

  useEffect(() => {
    if (!authReady || !authUser || !activeTargetUid || isDeviceTargetId(activeTargetUid)) return;
    const uid = activeTargetUid;
    const unsub = onSnapshot(
      query(collection(db, 'users', uid, 'ai_messages'), orderBy('createdAt', 'asc'), limit(60)),
      (snap) => {
        if (!snap.empty) {
          let cachedMap = new Map<string, AiChatMessage>();
          try {
            const rawCached = localStorage.getItem(`wh_ai_chat_v1_${uid}`);
            if (rawCached) {
              const parsed = JSON.parse(rawCached) as AiChatMessage[];
              cachedMap = new Map(parsed.map((m) => [m.id, m]));
            }
          } catch {
            // Ignore cache read error
          }
          const items = snap.docs.map((d) => {
            const base = {
              ...(d.data({ serverTimestamps: 'estimate' }) as Omit<AiChatMessage, 'id'>),
              id: d.id,
            };
            const cached = cachedMap.get(d.id);
            return cached
              ? {
                  ...base,
                  attachmentName: cached.attachmentName,
                  attachmentKind: cached.attachmentKind,
                  attachmentPreview: cached.attachmentPreview,
                  generatedImageUrl: cached.generatedImageUrl,
                  imagePrompt: cached.imagePrompt,
                }
              : base;
          });
          setAiMessages(items);
          try {
            localStorage.setItem(`wh_ai_chat_v1_${uid}`, JSON.stringify(items));
          } catch {
            // Ignore quota warnings
          }
        }
      },
      (err) => {
        if (isFirestoreUnavailableError(err)) {
          console.warn(`Firestore offline cache active for users/${uid}/ai_messages`);
          return;
        }
        console.warn('ai_messages listener warning:', err);
      }
    );
    return () => unsub();
  }, [authReady, authUser, activeTargetUid]);

  // Automatic zero-duplicate device & Gmail user tracking (1 Gmail = 1 User, 1 Device = 1 User, upgrades Guest -> Gmail in place)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const registerOrUpdateDevice = async () => {
      if (deviceSyncInFlightRef.current) return;
      deviceSyncInFlightRef.current = true;
      try {
        let deviceId = await resolvePersistentDeviceId();
        if (!cancelled) setMyDeviceId(deviceId);

        const deviceName = (await detectDeviceName()).trim().slice(0, 120) || 'Web Device';
        const currentBundle = bundleRef.current;
        const profileName =
          (authUser?.displayName || currentBundle.profile.name || 'গার্মেন্টস কর্মী')
            .trim()
            .slice(0, 100) || 'গার্মেন্টস কর্মী';
        const email = (authUser?.email || currentBundle.profile.email || '').trim().slice(0, 200);
        const uid = (authUser?.uid || '').trim().slice(0, 128);
        const isVerified = Boolean(authUser);

        const counterRef = doc(db, 'app_stats', 'user_counter');

        // 1. If verified signed-in user, check if they ALREADY have a tracked_users record anywhere (prevent duplicate USER-xxx across browsers)
        if (uid && isVerified) {
          try {
            const q = query(collection(db, 'tracked_users'), where('uid', '==', uid), limit(10));
            const snap = await getDocs(q);
            const activeDocs = snap.docs
              .map((d) => ({
                ...(d.data({ serverTimestamps: 'estimate' }) as Omit<TrackedUser, 'id'>),
                id: d.id,
              }))
              .filter((d) => !d.mergedInto)
              .sort((a, b) => getUserCodeNum(a.userCode) - getUserCodeNum(b.userCode));

            if (activeDocs.length > 0) {
              const primary = activeDocs[0];
              const canonicalId = primary.deviceId || primary.id;
              const canonicalCode = primary.userCode || 'USER-001';

              // If current browser had a separate temporary guest doc, link/merge it into canonicalId (don't create duplicate)
              if (deviceId !== canonicalId) {
                try {
                  const localSnap = await getDoc(doc(db, 'tracked_users', deviceId));
                  if (localSnap.exists()) {
                    const localData = localSnap.data() as Partial<TrackedUser>;
                    if (!localData.uid && !localData.mergedInto) {
                      await updateDoc(doc(db, 'tracked_users', deviceId), {
                        profileName: localData.profileName || profileName,
                        deviceName: localData.deviceName || deviceName,
                        email,
                        uid,
                        mergedInto: canonicalId,
                        lastSeenAt: serverTimestamp(),
                      });
                    }
                  }
                } catch {
                  // Ignore non-critical local guest merge error
                }
                setPersistentDeviceId(canonicalId);
                deviceId = canonicalId;
                if (!cancelled) setMyDeviceId(canonicalId);
              }

              await updateDoc(doc(db, 'tracked_users', canonicalId), {
                profileName,
                deviceName,
                email,
                uid,
                lastSeenAt: serverTimestamp(),
              });
              localStorage.setItem(TRACKED_USER_CODE_KEY, canonicalCode);
              lastTrackedSyncSigRef.current = `${profileName}|${email}|${uid}`;
              if (!cancelled) {
                setMyDeviceCode(canonicalCode);
                setDeviceTrackingReady(true);
              }
              return;
            }
          } catch {
            // Fall through to legacy/device lookup
          }

          // Also check legacy UID-derived doc id
          const legacyId = legacyDeviceIdForUid(uid);
          try {
            const legacySnap = await getDoc(doc(db, 'tracked_users', legacyId));
            if (legacySnap.exists()) {
              const legacyData = legacySnap.data() as Partial<TrackedUser>;
              const canonicalId = legacyData.mergedInto || legacyId;
              const canonicalRef = doc(db, 'tracked_users', canonicalId);
              const canonicalSnap =
                canonicalId === legacyId ? legacySnap : await getDoc(canonicalRef);
              if (canonicalSnap.exists()) {
                const canonicalData = canonicalSnap.data() as Partial<TrackedUser>;
                const legacyCode = canonicalData.userCode || 'USER-001';
                setPersistentDeviceId(canonicalId);
                deviceId = canonicalId;
                if (!cancelled) setMyDeviceId(canonicalId);
                await updateDoc(canonicalRef, {
                  profileName,
                  deviceName,
                  email,
                  uid,
                  lastSeenAt: serverTimestamp(),
                });
                localStorage.setItem(TRACKED_USER_CODE_KEY, legacyCode);
                lastTrackedSyncSigRef.current = `${profileName}|${email}|${uid}`;
                if (!cancelled) {
                  setMyDeviceCode(legacyCode);
                  setDeviceTrackingReady(true);
                }
                return;
              }
            }
          } catch {
            // Proceed to local device check
          }
        }

        // 2. Check current persistent deviceId in Firestore (also handles Guest -> Gmail upgrade on same device!)
        try {
          const directRef = doc(db, 'tracked_users', deviceId);
          const directSnap = await getDoc(directRef);
          if (directSnap.exists()) {
            const directData = directSnap.data() as Partial<TrackedUser>;
            const targetId = directData.mergedInto || deviceId;
            const targetRef = doc(db, 'tracked_users', targetId);
            const targetSnap = targetId === deviceId ? directSnap : await getDoc(targetRef);

            if (targetSnap.exists()) {
              const targetData = targetSnap.data() as Partial<TrackedUser>;
              const resolvedCode = targetData.userCode || 'USER-001';
              if (targetId !== deviceId) {
                setPersistentDeviceId(targetId);
                deviceId = targetId;
                if (!cancelled) setMyDeviceId(targetId);
              }
              await updateDoc(targetRef, {
                profileName,
                deviceName,
                email: email || targetData.email || '',
                uid: uid || targetData.uid || '',
                lastSeenAt: serverTimestamp(),
              });
              localStorage.setItem(TRACKED_USER_CODE_KEY, resolvedCode);
              lastTrackedSyncSigRef.current = `${profileName}|${email}|${uid}`;
              if (!cancelled) {
                setMyDeviceCode(resolvedCode);
                setIsDeviceBlocked(Boolean(targetData.isBlocked));
                setDeviceTrackingReady(true);
              }
              return;
            }
          }
        } catch {
          // Proceed to atomic transaction check
        }

        // 3. Truly first-time user on this device & account -> atomic register (creates exactly ONE USER-xxx)
        try {
          const trackedRef = doc(db, 'tracked_users', deviceId);
          const assignedCode = await runTransaction(db, async (tx) => {
            const existingSnap = await tx.get(trackedRef);
            if (existingSnap.exists()) {
              const existingData = existingSnap.data() as Partial<TrackedUser>;
              const existingCode = existingData.userCode || 'USER-001';
              tx.update(trackedRef, {
                profileName,
                deviceName,
                email: email || existingData.email || '',
                uid: uid || existingData.uid || '',
                lastSeenAt: serverTimestamp(),
              });
              return existingCode;
            }

            const counterSnap = await tx.get(counterRef);
            const currentCount = counterSnap.exists()
              ? Math.max(0, Number(counterSnap.data()?.count) || 0)
              : 0;
            const nextCount = currentCount + 1;
            const newCode = `USER-${String(nextCount).padStart(3, '0')}`;
            const notifId = makeId('unotif');

            if (counterSnap.exists()) {
              tx.update(counterRef, {
                count: nextCount,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.set(counterRef, {
                count: 1,
                updatedAt: serverTimestamp(),
              });
            }

            tx.set(trackedRef, {
              deviceId,
              userCode: newCode,
              profileName,
              deviceName,
              email,
              uid,
              isBlocked: false,
              joinedDateIso: getTodayISO(),
              joinedAt: serverTimestamp(),
              lastSeenAt: serverTimestamp(),
            });

            tx.set(doc(db, 'admin_notifications', notifId), {
              type: 'new_user',
              title: 'নতুন ব্যবহারকারী যুক্ত হয়েছে',
              message: `নতুন একজন যুক্ত হইছে - ${profileName} (${newCode})`.slice(0, 240),
              userCode: newCode,
              profileName,
              deviceId,
              isRead: false,
              createdAt: serverTimestamp(),
            });

            return newCode;
          });

          if (assignedCode) {
            localStorage.setItem(TRACKED_USER_CODE_KEY, assignedCode);
            lastTrackedSyncSigRef.current = `${profileName}|${email}|${uid}`;
            if (!cancelled) {
              setMyDeviceCode(assignedCode);
              setDeviceTrackingReady(true);
            }
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            console.warn('Device tracking deferred:', err);
          }
        }
      } finally {
        deviceSyncInFlightRef.current = false;
      }
    };

    void registerOrUpdateDevice();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser?.uid, authUser?.email, authUser?.displayName]);

  // Keep tracked user's profileName / Gmail in sync whenever they update profile or sign in
  useEffect(() => {
    if (!authReady || !myDeviceCode || (isAdmin && impersonatedUserId)) return;
    const profileName =
      (bundle.profile.name || 'গার্মেন্টস কর্মী').trim().slice(0, 100) || 'গার্মেন্টস কর্মী';
    const email = (authUser?.email || bundle.profile.email || '').trim().slice(0, 200);
    const uid = (authUser?.uid || '').trim().slice(0, 128);
    const sig = `${profileName}|${email}|${uid}`;
    if (!lastTrackedSyncSigRef.current || lastTrackedSyncSigRef.current === sig) {
      lastTrackedSyncSigRef.current = sig;
      return;
    }

    const syncProfileFields = async () => {
      try {
        const deviceId = myDeviceId || getOrCreatePersistentDeviceId();
        const deviceName = (await detectDeviceName()).trim().slice(0, 120) || 'Web Device';
        await updateDoc(doc(db, 'tracked_users', deviceId), {
          profileName,
          deviceName,
          email,
          uid,
          lastSeenAt: serverTimestamp(),
        });
        lastTrackedSyncSigRef.current = sig;
      } catch {
        // Ignore offline/deferred sync errors
      }
    };

    void syncProfileFields();
  }, [authReady, myDeviceCode, myDeviceId, isAdmin, impersonatedUserId, bundle.profile.name, bundle.profile.email, authUser?.email, authUser?.uid]);

  // Real-time tracked users & new-user bell notifications for Admin
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setTrackedUsers([]);
      setTrackedUsersLoaded(false);
      setAdminNotifications([]);
      return;
    }

    const unsubTracked = onSnapshot(
      query(collection(db, 'tracked_users'), orderBy('joinedAt', 'desc'), limit(500)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<TrackedUser, 'id'>),
          id: d.id,
        }));
        setTrackedUsers(list);
        setTrackedUsersLoaded(true);
      },
      (err) => {
        if (!isFirestoreUnavailableError(err)) {
          console.warn('tracked_users listener warning:', err);
        }
      }
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'admin_notifications'), orderBy('createdAt', 'desc'), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<AdminNotification, 'id'>),
          id: d.id,
        }));
        setAdminNotifications(list);
      },
      (err) => {
        if (!isFirestoreUnavailableError(err)) {
          console.warn('admin_notifications listener warning:', err);
        }
      }
    );

    return () => {
      unsubTracked();
      unsubNotifs();
    };
  }, [authReady, isAdmin]);

  // Automatically merge old duplicate tracked_users records (USER-003/004/005, same UID/Email, or same guest device/name) without deleting user data
  useEffect(() => {
    if (!authReady || !isAdmin || !trackedUsersLoaded || trackedUsers.length < 2 || mergedDuplicatesDoneRef.current) {
      return;
    }
    mergedDuplicatesDoneRef.current = true;

    const runMerge = async () => {
      const personGroups = groupTrackedUsersByPerson(trackedUsers);

      for (const members of personGroups) {
        if (members.length <= 1) continue;
        members.sort((a, b) => getUserCodeNum(a.userCode) - getUserCodeNum(b.userCode));
        const primary = members[0];
        const primaryId = primary.deviceId || primary.id;

        const bestEmail = members.map((m) => m.email).find((e) => Boolean(e && e.trim())) || '';
        const bestUid = members.map((m) => m.uid).find((u) => Boolean(u && u.trim())) || '';
        const bestProfileName =
          members
            .map((m) => m.profileName)
            .find(
              (n) =>
                n &&
                n.trim() &&
                n.trim() !== 'গার্মেন্টস কর্মী' &&
                n.trim() !== 'অতিথি ব্যবহারকারী'
            ) ||
          primary.profileName ||
          'গার্মেন্টস কর্মী';
        const bestDeviceName =
          members
            .map((m) => m.deviceName)
            .find(
              (d) =>
                d &&
                d.trim() &&
                d !== 'Linux PC' &&
                d !== 'অ্যাকাউন্ট প্রোফাইল' &&
                d !== 'Web Device'
            ) ||
          primary.deviceName ||
          'Web Device';
        const combinedBlocked = members.some((m) => Boolean(m.isBlocked));

        for (const dup of members.slice(1)) {
          const dupId = dup.deviceId || dup.id;
          if (!dupId || dupId === primaryId) continue;

          // Copy any workspace items from duplicate device into primary device before linking
          const subCols = ['work_logs', 'expenses', 'shop_dues', 'loans', 'notes'] as const;
          for (const subCol of subCols) {
            try {
              const dupSnap = await getDocs(query(collection(db, 'tracked_users', dupId, subCol), limit(200)));
              if (!dupSnap.empty) {
                const batch = writeBatch(db);
                let count = 0;
                dupSnap.docs.forEach((docSnap) => {
                  if (count >= 200) return;
                  const data = docSnap.data();
                  batch.set(
                    doc(db, 'tracked_users', primaryId, subCol, docSnap.id),
                    { ...data, ownerId: primaryId, updatedAt: serverTimestamp() },
                    { merge: true }
                  );
                  count++;
                });
                if (count > 0) await batch.commit();
              }
            } catch {
              // Ignore copy failure on empty/unavailable subcollection
            }
          }

          try {
            await updateDoc(doc(db, 'tracked_users', dupId), {
              mergedInto: primaryId,
              lastSeenAt: serverTimestamp(),
            });
          } catch {
            // Ignore deferred merge mark
          }
        }

        try {
          await updateDoc(doc(db, 'tracked_users', primaryId), {
            profileName: bestProfileName.slice(0, 100),
            deviceName: bestDeviceName.slice(0, 120),
            email: bestEmail.slice(0, 200),
            uid: bestUid.slice(0, 128),
            isBlocked: combinedBlocked,
            lastSeenAt: serverTimestamp(),
          });
        } catch {
          // Ignore deferred primary update
        }
      }
    };

    void runMerge();
  }, [authReady, isAdmin, trackedUsersLoaded, trackedUsers]);

  // Automatically backfill any signed-in users from `users` collection that don't yet have a tracked_users ID
  useEffect(() => {
    if (!authReady || !isAdmin || !trackedUsersLoaded || adminUsers.length === 0) return;

    const activeTracked = trackedUsers.filter((t) => !t.mergedInto);
    const trackedUids = new Set<string>();
    const trackedEmails = new Set<string>();
    const trackedDeviceIds = new Set<string>();
    activeTracked.forEach((t) => {
      if (t.uid) trackedUids.add(t.uid);
      if (t.email) trackedEmails.add(t.email.toLowerCase());
      if (t.deviceId) trackedDeviceIds.add(t.deviceId);
    });

    const missing = adminUsers.filter((u) => {
      if (!u.uid || backfillingUidsRef.current.has(u.uid)) return false;
      const legacyId = legacyDeviceIdForUid(u.uid);
      if (trackedUids.has(u.uid) || trackedDeviceIds.has(legacyId)) return false;
      if (u.email && trackedEmails.has(u.email.toLowerCase())) return false;
      return true;
    });

    if (missing.length === 0) return;

    let cancelled = false;
    const runBackfill = async () => {
      for (const u of missing) {
        if (cancelled) break;
        backfillingUidsRef.current.add(u.uid);

        // Double check in Firestore directly so we never create a duplicate
        try {
          const existingQuery = await getDocs(
            query(collection(db, 'tracked_users'), where('uid', '==', u.uid), limit(1))
          );
          if (!existingQuery.empty) continue;
        } catch {
          // Continue with transaction check
        }

        const legacyId = legacyDeviceIdForUid(u.uid);
        const trackedRef = doc(db, 'tracked_users', legacyId);
        const counterRef = doc(db, 'app_stats', 'user_counter');

        const profileName =
          (u.name || u.email?.split('@')[0] || 'গার্মেন্টস কর্মী').trim().slice(0, 100) ||
          'গার্মেন্টস কর্মী';
        const email = (u.email || '').trim().slice(0, 200);

        let joinedDateIso = getTodayISO();
        const created = u.createdAt as { toDate?: () => Date; seconds?: number } | string | undefined;
        if (created && typeof created === 'object' && typeof created.toDate === 'function') {
          const d = created.toDate();
          if (!Number.isNaN(d.getTime())) joinedDateIso = d.toISOString().slice(0, 10);
        } else if (created && typeof created === 'object' && typeof created.seconds === 'number') {
          const d = new Date(created.seconds * 1000);
          if (!Number.isNaN(d.getTime())) joinedDateIso = d.toISOString().slice(0, 10);
        } else if (typeof created === 'string' && created.length >= 10) {
          joinedDateIso = created.slice(0, 10);
        }

        try {
          await runTransaction(db, async (tx) => {
            const existingSnap = await tx.get(trackedRef);
            if (existingSnap.exists()) return;

            const counterSnap = await tx.get(counterRef);
            const currentCount = counterSnap.exists()
              ? Math.max(0, Number(counterSnap.data()?.count) || 0)
              : 0;
            const nextCount = currentCount + 1;
            const newCode = `USER-${String(nextCount).padStart(3, '0')}`;

            if (counterSnap.exists()) {
              tx.update(counterRef, {
                count: nextCount,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.set(counterRef, {
                count: 1,
                updatedAt: serverTimestamp(),
              });
            }

            tx.set(trackedRef, {
              deviceId: legacyId,
              userCode: newCode,
              profileName,
              deviceName: 'অ্যাকাউন্ট প্রোফাইল',
              email,
              uid: u.uid.trim().slice(0, 128),
              isBlocked: Boolean(u.isBlocked),
              joinedDateIso,
              joinedAt: serverTimestamp(),
              lastSeenAt: serverTimestamp(),
            });
          });
        } catch (err) {
          backfillingUidsRef.current.delete(u.uid);
          if (!isFirestoreUnavailableError(err)) {
            console.warn('Backfill tracked user deferred:', err);
          }
        }
      }
    };

    void runBackfill();
    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin, trackedUsersLoaded, trackedUsers, adminUsers]);

  const unreadNoticesCount = useMemo(() => {
    const noticeUnread = notices.filter((n) => !readNoticeIds.includes(n.id)).length;
    const adminUnread = isAdmin ? adminNotifications.filter((n) => !n.isRead).length : 0;
    return noticeUnread + adminUnread;
  }, [notices, readNoticeIds, isAdmin, adminNotifications]);

  const markAllNoticesRead = useCallback(() => {
    const allIds = notices.map((n) => n.id);
    setReadNoticeIds(allIds);
    localStorage.setItem(READ_NOTICES_KEY, JSON.stringify(allIds));

    if (isAdmin) {
      const unreadAdminNotifs = adminNotifications.filter((n) => !n.isRead);
      if (unreadAdminNotifs.length > 0) {
        const batch = writeBatch(db);
        unreadAdminNotifs.slice(0, 50).forEach((n) => {
          batch.update(doc(db, 'admin_notifications', n.id), { isRead: true });
        });
        batch.commit().catch(() => {});
      }
    }
  }, [notices, isAdmin, adminNotifications]);

  // Auth methods
  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, name: string) => {
    const cleanEmail = email.trim();
    const cleanName = (name.trim() || 'গার্মেন্টস কর্মী').slice(0, 100);
    signingUpInFlightRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateAuthProfile(cred.user, { displayName: cleanName });

      const uid = cred.user.uid;
      const guest = loadBundleFromStorage(GUEST_STORAGE_KEY);
      const userRef = doc(db, 'users', uid);
      const existingSnap = await getDoc(userRef).catch(() => null);

      const profileDoc: UserProfile = {
        uid,
        email: cleanEmail.slice(0, 200),
        name: cleanName,
        bio: (guest?.profile?.bio || '').slice(0, 250),
        phone: (guest?.profile?.phone || '').slice(0, 30),
        companyName: (guest?.profile?.companyName || '').slice(0, 120),
        designation: (guest?.profile?.designation || '').slice(0, 80),
        grade: (guest?.profile?.grade || '').slice(0, 40),
        workerId: (guest?.profile?.workerId || '').slice(0, 60),
        joiningDate: (guest?.profile?.joiningDate || '').slice(0, 30),
        photoDataUrl: (guest?.profile?.photoDataUrl || '').slice(0, 150000),
        role: 'user',
        isBlocked: false,
      };

      const gCfg = guest?.config;
      const starterConfig: SalaryConfig = {
        ownerId: uid,
        basicSalary: Number(gCfg?.basicSalary) >= 0 ? Number(gCfg?.basicSalary) : 12500,
        otRatePerHour: Number(gCfg?.otRatePerHour) >= 0 ? Number(gCfg?.otRatePerHour) : 65,
        nightBillAmount: Number(gCfg?.nightBillAmount) >= 0 ? Number(gCfg?.nightBillAmount) : 100,
        tiffinBillAmount: Number(gCfg?.tiffinBillAmount) >= 0 ? Number(gCfg?.tiffinBillAmount) : 40,
        attendanceBonus: Number(gCfg?.attendanceBonus) >= 0 ? Number(gCfg?.attendanceBonus) : 800,
        productionBonus: Number(gCfg?.productionBonus) >= 0 ? Number(gCfg?.productionBonus) : 500,
        otherBonuses: Array.isArray(gCfg?.otherBonuses) ? gCfg.otherBonuses.slice(0, 20) : [],
        incomeTarget: Number(gCfg?.incomeTarget) >= 0 ? Number(gCfg?.incomeTarget) : 30000,
        expenseTarget: Number(gCfg?.expenseTarget) >= 0 ? Number(gCfg?.expenseTarget) : 20000,
      };

      if (!existingSnap || !existingSnap.exists()) {
        try {
          await setDoc(userRef, {
            ...profileDoc,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', uid, 'config', 'main'), {
            ...starterConfig,
            updatedAt: serverTimestamp(),
          });
          if (guest) {
            const batch = writeBatch(db);
            let ops = 0;
            const addBatchItem = (colName: string, id: string, payload: Record<string, unknown>) => {
              if (ops >= 400) return;
              batch.set(doc(db, 'users', uid, colName, id), {
                ...payload,
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              ops++;
            };
            (guest.workLogs || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('work_logs', id || makeId('wl'), rest);
            });
            (guest.expenses || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('expenses', id || makeId('ex'), {
                ...rest,
                whereSpent: typeof rest.whereSpent === 'string' ? rest.whereSpent.slice(0, 120) : '',
              });
            });
            (guest.shopDues || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('shop_dues', id || makeId('sd'), rest);
            });
            (guest.loans || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('loans', id || makeId('ln'), rest);
            });
            (guest.notes || []).forEach((item) => {
              const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
              addBatchItem('notes', id || makeId('nt'), rest);
            });
            if (ops > 0) await batch.commit();
            try {
              localStorage.removeItem(GUEST_STORAGE_KEY);
            } catch {
              // Ignore storage cleanup warnings
            }
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            console.warn('Initial account profile write deferred:', err);
          }
        }
      }

      const nextBundle: LocalUserBundle = {
        profile: profileDoc,
        config: starterConfig,
        workLogs: guest?.workLogs || [],
        expenses: guest?.expenses || [],
        shopDues: guest?.shopDues || [],
        loans: guest?.loans || [],
        notes: guest?.notes || [],
      };
      setBundle(nextBundle);
      saveBundleToStorage(`wh_user_bundle_${uid}`, nextBundle);
      setAuthUser(cred.user);
      setAuthTick((t) => t + 1);
      return { needsVerification: false };
    } finally {
      signingUpInFlightRef.current = false;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    setAuthUser(cred.user);
    setAuthTick((t) => t + 1);
    return { needsVerification: !cred.user.emailVerified };
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    setImpersonatedUserId(null);
    lastTrackedSyncSigRef.current = '';
    await signOut(auth);
  }, []);

  const claimSingleAdmin = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return { ok: false };
    await current.reload().catch(() => {});
    setAuthUser(auth.currentUser);
    setAuthTick((t) => t + 1);
    if (!auth.currentUser?.emailVerified) {
      return { ok: false, needsVerification: true };
    }
    const regRef = doc(db, 'admin_registry', 'singleton');
    const snap = await getDoc(regRef);
    if (snap.exists()) {
      const existingUid = snap.data()?.adminUid as string;
      setAdminSingletonUid(existingUid);
      setAdminRegistryLoaded(true);
      if (existingUid === auth.currentUser.uid) {
        return { ok: true };
      }
      return { ok: false, alreadyClaimed: true };
    }
    try {
      await setDoc(regRef, {
        adminUid: auth.currentUser.uid,
        initialized: true,
        createdAt: serverTimestamp(),
      });
      setAdminSingletonUid(auth.currentUser.uid);
      setAdminRegistryLoaded(true);
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'admin_registry/singleton');
    }
  }, []);

  const canWriteCloud = Boolean(
    activeTargetUid &&
      ((authUser && (!bundle.profile.isBlocked || isAdmin)) ||
        (!authUser && isDeviceTarget && !isDeviceBlocked && deviceTrackingReady))
  );

  // CRUD implementations (instant local state + Firestore sync for both Gmail users/* and Device tracked_users/*)
  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const sanitized: Partial<UserProfile> = {};
      if (patch.name !== undefined) sanitized.name = (patch.name || 'Worker').trim().slice(0, 100);
      if (patch.bio !== undefined) sanitized.bio = patch.bio.slice(0, 250);
      if (patch.phone !== undefined) sanitized.phone = patch.phone.slice(0, 30);
      if (patch.companyName !== undefined) sanitized.companyName = patch.companyName.slice(0, 120);
      if (patch.designation !== undefined) sanitized.designation = patch.designation.slice(0, 80);
      if (patch.grade !== undefined) sanitized.grade = patch.grade.slice(0, 40);
      if (patch.workerId !== undefined) sanitized.workerId = patch.workerId.slice(0, 60);
      if (patch.joiningDate !== undefined) sanitized.joiningDate = patch.joiningDate.slice(0, 30);
      if (patch.photoDataUrl !== undefined) sanitized.photoDataUrl = patch.photoDataUrl.slice(0, 150000);

      setBundle((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...sanitized },
      }));

      if (canWriteCloud && activeTargetUid) {
        const deviceTarget = isDeviceTargetId(activeTargetUid);
        const path = deviceTarget
          ? `tracked_users/${activeTargetUid}/profile/main`
          : `users/${activeTargetUid}`;
        const profileRef = deviceTarget
          ? doc(db, 'tracked_users', activeTargetUid, 'profile', 'main')
          : doc(db, 'users', activeTargetUid);
        try {
          await updateDoc(profileRef, {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
          if (deviceTarget && sanitized.name) {
            await updateDoc(doc(db, 'tracked_users', activeTargetUid), {
              profileName: sanitized.name,
              lastSeenAt: serverTimestamp(),
            }).catch(() => {});
          }
        } catch (err) {
          const errCode = (err as { code?: string } | null)?.code;
          if (deviceTarget && errCode === 'not-found') {
            try {
              const current = bundleRef.current.profile;
              await setDoc(profileRef, {
                ...createDefaultProfile(activeTargetUid, current.email, sanitized.name || current.name),
                ...current,
                ...sanitized,
                uid: activeTargetUid,
                role: 'user',
                isBlocked: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              if (sanitized.name) {
                await updateDoc(doc(db, 'tracked_users', activeTargetUid), {
                  profileName: sanitized.name,
                  lastSeenAt: serverTimestamp(),
                }).catch(() => {});
              }
            } catch (setErr) {
              if (!isFirestoreUnavailableError(setErr)) {
                handleFirestoreError(setErr, OperationType.WRITE, path);
              }
            }
          } else if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const updateSalaryConfig = useCallback(
    async (patch: Partial<SalaryConfig>) => {
      const merged: SalaryConfig = {
        ...bundle.config,
        ...patch,
        ownerId: activeTargetUid || 'guest',
        basicSalary: roundMoney(Math.max(0, Math.min(10000000, Number(patch.basicSalary ?? bundle.config.basicSalary) || 0))),
        otRatePerHour: roundMoney(Math.max(0, Math.min(100000, Number(patch.otRatePerHour ?? bundle.config.otRatePerHour) || 0))),
        nightBillAmount: roundMoney(Math.max(0, Math.min(100000, Number(patch.nightBillAmount ?? bundle.config.nightBillAmount) || 0))),
        tiffinBillAmount: roundMoney(Math.max(0, Math.min(100000, Number(patch.tiffinBillAmount ?? bundle.config.tiffinBillAmount) || 0))),
        attendanceBonus: roundMoney(Math.max(0, Math.min(1000000, Number(patch.attendanceBonus ?? bundle.config.attendanceBonus) || 0))),
        productionBonus: roundMoney(Math.max(0, Math.min(1000000, Number(patch.productionBonus ?? bundle.config.productionBonus) || 0))),
        otherBonuses: (patch.otherBonuses ?? bundle.config.otherBonuses).slice(0, 20).map((b) => ({
          ...b,
          amount: roundMoney(Math.max(0, Number(b.amount) || 0)),
        })),
        incomeTarget: roundMoney(Math.max(0, Math.min(100000000, Number(patch.incomeTarget ?? bundle.config.incomeTarget) || 0))),
        expenseTarget: roundMoney(Math.max(0, Math.min(100000000, Number(patch.expenseTarget ?? bundle.config.expenseTarget) || 0))),
      };

      setBundle((prev) => ({ ...prev, config: merged }));

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/config/main`;
        try {
          const { updatedAt: _u, ...clean } = merged;
          await setDoc(doc(db, rootCol, activeTargetUid, 'config', 'main'), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.WRITE, path);
          }
        }
      }
    },
    [bundle.config, canWriteCloud, activeTargetUid]
  );

  const saveWorkLog = useCallback(
    async (data: Omit<WorkLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const id = existingId || makeId('wl');
      const ownerId = activeTargetUid || 'guest';
      const clean = {
        ownerId,
        date: (data.date || getTodayISO()).slice(0, 20),
        status: data.status,
        otHours: roundMoney(Math.max(0, Math.min(24, Number(data.otHours) || 0))),
        nightBill: Boolean(data.nightBill),
        tiffinBill: Boolean(data.tiffinBill),
        extraIncome: roundMoney(Math.max(0, Math.min(10000000, Number(data.extraIncome) || 0))),
        note: (data.note || '').slice(0, 300),
      };

      setBundle((prev) => {
        const nextList = existingId
          ? prev.workLogs.map((w) => (w.id === existingId ? { ...w, ...clean } : w))
          : [{ ...clean, id }, ...prev.workLogs];
        nextList.sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, workLogs: nextList };
      });

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/work_logs/${id}`;
        try {
          if (existingId) {
            const { ownerId: _o, ...updateFields } = clean;
            await updateDoc(doc(db, rootCol, activeTargetUid, 'work_logs', id), {
              ...updateFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, rootCol, activeTargetUid, 'work_logs', id), {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const deleteWorkLog = useCallback(
    async (id: string) => {
      setBundle((prev) => ({
        ...prev,
        workLogs: prev.workLogs.filter((w) => w.id !== id),
      }));
      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/work_logs/${id}`;
        try {
          await deleteDoc(doc(db, rootCol, activeTargetUid, 'work_logs', id));
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const saveExpense = useCallback(
    async (
      data: Omit<ExpenseEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'whereSpent'> & {
        whereSpent?: string;
      },
      existingId?: string
    ) => {
      const id = existingId || makeId('ex');
      const ownerId = activeTargetUid || 'guest';
      const clean = {
        ownerId,
        date: (data.date || getTodayISO()).slice(0, 20),
        category: (data.category || 'সাধারণ').slice(0, 60),
        whereSpent: (data.whereSpent || '').slice(0, 120),
        description: (data.description || '').slice(0, 250),
        amount: roundMoney(Math.max(0, Math.min(10000000, Number(data.amount) || 0))),
      };

      setBundle((prev) => {
        const nextList = existingId
          ? prev.expenses.map((e) => (e.id === existingId ? { ...e, ...clean } : e))
          : [{ ...clean, id }, ...prev.expenses];
        nextList.sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, expenses: nextList };
      });

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/expenses/${id}`;
        try {
          if (existingId) {
            const { ownerId: _o, ...updateFields } = clean;
            await updateDoc(doc(db, rootCol, activeTargetUid, 'expenses', id), {
              ...updateFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, rootCol, activeTargetUid, 'expenses', id), {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      setBundle((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/expenses/${id}`;
        try {
          await deleteDoc(doc(db, rootCol, activeTargetUid, 'expenses', id));
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const saveShopDue = useCallback(
    async (data: Omit<ShopDueEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const id = existingId || makeId('sd');
      const ownerId = activeTargetUid || 'guest';
      const clean = {
        ownerId,
        shopName: (data.shopName || 'দোকান').trim().slice(0, 120),
        shopPhone: (data.shopPhone || '').slice(0, 30),
        items: (data.items || '').slice(0, 250),
        amount: roundMoney(Math.max(0, Math.min(10000000, Number(data.amount) || 0))),
        paidAmount: roundMoney(Math.max(0, Math.min(10000000, Number(data.paidAmount) || 0))),
        date: (data.date || getTodayISO()).slice(0, 20),
        isSettled: Boolean(data.isSettled),
      };

      setBundle((prev) => {
        const nextList = existingId
          ? prev.shopDues.map((d) => (d.id === existingId ? { ...d, ...clean } : d))
          : [{ ...clean, id }, ...prev.shopDues];
        return { ...prev, shopDues: nextList };
      });

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/shop_dues/${id}`;
        try {
          if (existingId) {
            const { ownerId: _o, ...updateFields } = clean;
            await updateDoc(doc(db, rootCol, activeTargetUid, 'shop_dues', id), {
              ...updateFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, rootCol, activeTargetUid, 'shop_dues', id), {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const deleteShopDue = useCallback(
    async (id: string) => {
      setBundle((prev) => ({
        ...prev,
        shopDues: prev.shopDues.filter((d) => d.id !== id),
      }));
      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/shop_dues/${id}`;
        try {
          await deleteDoc(doc(db, rootCol, activeTargetUid, 'shop_dues', id));
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const saveLoan = useCallback(
    async (data: Omit<LoanEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const id = existingId || makeId('ln');
      const ownerId = activeTargetUid || 'guest';
      const clean = {
        ownerId,
        type: data.type,
        personName: (data.personName || 'নাম').trim().slice(0, 120),
        personPhone: (data.personPhone || '').slice(0, 30),
        amount: roundMoney(Math.max(0, Math.min(10000000, Number(data.amount) || 0))),
        date: (data.date || getTodayISO()).slice(0, 20),
        note: (data.note || '').slice(0, 250),
        isSettled: Boolean(data.isSettled),
      };

      setBundle((prev) => {
        const nextList = existingId
          ? prev.loans.map((l) => (l.id === existingId ? { ...l, ...clean } : l))
          : [{ ...clean, id }, ...prev.loans];
        return { ...prev, loans: nextList };
      });

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/loans/${id}`;
        try {
          if (existingId) {
            const { ownerId: _o, ...updateFields } = clean;
            await updateDoc(doc(db, rootCol, activeTargetUid, 'loans', id), {
              ...updateFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, rootCol, activeTargetUid, 'loans', id), {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      setBundle((prev) => ({
        ...prev,
        loans: prev.loans.filter((l) => l.id !== id),
      }));
      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/loans/${id}`;
        try {
          await deleteDoc(doc(db, rootCol, activeTargetUid, 'loans', id));
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const saveNote = useCallback(
    async (data: Omit<NoteEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const id = existingId || makeId('nt');
      const ownerId = activeTargetUid || 'guest';
      const clean = {
        ownerId,
        title: (data.title || 'নোট').trim().slice(0, 150),
        content: (data.content || '').slice(0, 5000),
        isPinned: Boolean(data.isPinned),
        date: (data.date || getTodayISO()).slice(0, 20),
      };

      setBundle((prev) => {
        const nextList = existingId
          ? prev.notes.map((n) => (n.id === existingId ? { ...n, ...clean } : n))
          : [{ ...clean, id }, ...prev.notes];
        return { ...prev, notes: nextList };
      });

      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/notes/${id}`;
        try {
          if (existingId) {
            const { ownerId: _o, ...updateFields } = clean;
            await updateDoc(doc(db, rootCol, activeTargetUid, 'notes', id), {
              ...updateFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, rootCol, activeTargetUid, 'notes', id), {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      setBundle((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      if (canWriteCloud && activeTargetUid) {
        const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
        const path = `${rootCol}/${activeTargetUid}/notes/${id}`;
        try {
          await deleteDoc(doc(db, rootCol, activeTargetUid, 'notes', id));
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
      }
    },
    [canWriteCloud, activeTargetUid]
  );

  // Support Messaging
  const sendSupportMessage = useCallback(
    async (threadUserId: string, text: string, asAdmin: boolean) => {
      if (!authUser) return;
      const trimmed = text.trim().slice(0, 1000);
      if (!trimmed) return;

      const msgId = makeId('msg');
      const threadRef = doc(db, 'support_threads', threadUserId);
      const msgRef = doc(db, 'support_threads', threadUserId, 'messages', msgId);

      try {
        const batch = writeBatch(db);
        const existingThreadSnap = await getDoc(threadRef);
        const senderName = asAdmin
          ? (existingThreadSnap.data()?.userName || 'Worker')
          : (bundle.profile.name || authUser.displayName || 'Worker');
        const senderPhone = asAdmin
          ? (existingThreadSnap.data()?.userPhone || '')
          : (bundle.profile.phone || '');

        batch.set(
          threadRef,
          {
            userId: threadUserId,
            userName: String(senderName).slice(0, 100),
            userPhone: String(senderPhone).slice(0, 30),
            lastMessage: trimmed.slice(0, 300),
            unreadByAdmin: !asAdmin,
            unreadByUser: asAdmin,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        batch.set(msgRef, {
          senderId: authUser.uid,
          senderRole: asAdmin ? 'admin' : 'user',
          text: trimmed,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `support_threads/${threadUserId}`);
      }
    },
    [authUser, bundle.profile.name, bundle.profile.phone]
  );

  const loadSupportMessagesForAdmin = useCallback((threadUserId: string) => {
    const q = query(
      collection(db, 'support_threads', threadUserId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const msgs = snap.docs.map((d) => ({
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<SupportMessage, 'id'>),
          id: d.id,
        }));
        setSupportMessages(msgs);
      },
      (err) => {
        if (isFirestoreUnavailableError(err)) {
          console.warn(`Firestore offline cache active for support_threads/${threadUserId}/messages`);
          return;
        }
        handleFirestoreError(err, OperationType.LIST, `support_threads/${threadUserId}/messages`);
      }
    );
  }, []);

  // Admin Methods
  const loadAdminUsers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(200)));
      const list = snap.docs.map((d) => d.data({ serverTimestamps: 'estimate' }) as UserProfile);
      setAdminUsers(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }, [isAdmin]);

  const refreshTrackedUsers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'tracked_users'), orderBy('joinedAt', 'desc'), limit(500))
      );
      const list = snap.docs.map((d) => ({
        ...(d.data({ serverTimestamps: 'estimate' }) as Omit<TrackedUser, 'id'>),
        id: d.id,
      }));
      setTrackedUsers(list);
    } catch (err) {
      if (!isFirestoreUnavailableError(err)) {
        handleFirestoreError(err, OperationType.LIST, 'tracked_users');
      }
    }
  }, [isAdmin]);

  const toggleBlockUser = useCallback(
    async (targetId: string, blocked: boolean, linkedDeviceId?: string) => {
      if (!isAdmin || !targetId) return;
      const isDevTarget = isDeviceTargetId(targetId);

      // Update users/{uid} when targetId is a Firebase UID
      if (!isDevTarget) {
        try {
          await updateDoc(doc(db, 'users', targetId), {
            isBlocked: blocked,
            updatedAt: serverTimestamp(),
          });
          setAdminUsers((prev) =>
            prev.map((u) => (u.uid === targetId ? { ...u, isBlocked: blocked } : u))
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${targetId}`);
        }
      }

      // Also update tracked_users/{deviceId} for device-only users or linked tracking docs
      const deviceIdsToUpdate = new Set<string>();
      if (isDevTarget) deviceIdsToUpdate.add(targetId);
      if (linkedDeviceId && isDeviceTargetId(linkedDeviceId)) deviceIdsToUpdate.add(linkedDeviceId);
      if (!isDevTarget) {
        trackedUsers.forEach((tu) => {
          if (tu.uid === targetId && (tu.deviceId || tu.id)) {
            deviceIdsToUpdate.add(tu.deviceId || tu.id);
          }
        });
      }

      for (const devId of deviceIdsToUpdate) {
        try {
          await updateDoc(doc(db, 'tracked_users', devId), {
            isBlocked: blocked,
            lastSeenAt: serverTimestamp(),
          });
          setTrackedUsers((prev) =>
            prev.map((t) =>
              t.deviceId === devId || t.id === devId ? { ...t, isBlocked: blocked } : t
            )
          );
        } catch (err) {
          if (isDevTarget) {
            handleFirestoreError(err, OperationType.UPDATE, `tracked_users/${devId}`);
          }
        }
      }
    },
    [isAdmin, trackedUsers]
  );

  const enterSupportMode = useCallback(
    (targetId: string) => {
      if (!isAdmin || !targetId) return;
      if (isDeviceTargetId(targetId)) {
        const tu = trackedUsers.find((t) => t.deviceId === targetId || t.id === targetId);
        const seed = createEmptyBundle(
          targetId,
          tu?.email || '',
          tu?.profileName || 'গার্মেন্টস কর্মী'
        );
        seed.profile.isBlocked = Boolean(tu?.isBlocked);
        setBundle(seed);
      } else {
        const u = adminUsers.find((a) => a.uid === targetId);
        const seed = createEmptyBundle(
          targetId,
          u?.email || '',
          u?.name || 'গার্মেন্টস কর্মী'
        );
        if (u) seed.profile = u;
        setBundle(seed);
      }
      setImpersonatedUserId(targetId);
      setActiveTab('home');
      setSubPage(null);
    },
    [isAdmin, trackedUsers, adminUsers]
  );

  const exitSupportMode = useCallback(() => {
    setImpersonatedUserId(null);
    if (authUser) {
      const cached = loadBundleFromStorage(`wh_user_bundle_${authUser.uid}`);
      if (cached) setBundle(cached);
    }
  }, [authUser]);

  const publishNotice = useCallback(
    async (
      title: string,
      body: string,
      category: 'notice' | 'update' | 'urgent',
      versionTag: string
    ) => {
      if (!isAdmin || !authUser) return;
      const id = makeId('ntc');
      try {
        await setDoc(doc(db, 'notices', id), {
          title: title.trim().slice(0, 160),
          body: body.trim().slice(0, 2000),
          category,
          versionTag: (versionTag || APP_VERSION).trim().slice(0, 30),
          authorId: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (category === 'update') {
          await setDoc(doc(db, 'app_config', 'latest'), {
            version: (versionTag || APP_VERSION).trim().slice(0, 30),
            updateTitle: title.trim().slice(0, 150),
            updateNotes: body.trim().slice(0, 1000),
            updatedBy: authUser.uid,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `notices/${id}`);
      }
    },
    [isAdmin, authUser]
  );

  const deleteNotice = useCallback(
    async (noticeId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'notices', noticeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `notices/${noticeId}`);
      }
    },
    [isAdmin]
  );

  const loadAdminThreads = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'support_threads'), orderBy('updatedAt', 'desc'), limit(100))
      );
      const list = snap.docs.map((d) => ({
        ...(d.data({ serverTimestamps: 'estimate' }) as Omit<SupportThread, 'id'>),
        id: d.id,
      }));
      setAdminThreads(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'support_threads');
    }
  }, [isAdmin]);

  // Books CRUD & Likes
  const saveBookRoom = useCallback(
    async (data: {
      name: string;
      nameEn?: string;
      emoji: string;
      colorKey: BookRoomColor;
    }): Promise<string | undefined> => {
      if (!isAdmin || !authUser) return undefined;
      const id = makeId('room');
      const nextOrder =
        bookRooms.reduce((max, r) => Math.max(max, Number(r.order) || 0), 6) + 1;
      try {
        await setDoc(doc(db, 'book_rooms', id), {
          name: data.name.trim().slice(0, 80),
          nameEn: (data.nameEn || data.name).trim().slice(0, 80),
          emoji: (data.emoji || '📚').trim().slice(0, 16),
          colorKey: data.colorKey || 'emerald',
          order: nextOrder,
          isActive: true,
          authorId: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `book_rooms/${id}`);
      }
      return undefined;
    },
    [isAdmin, authUser, bookRooms]
  );

  const deleteBookRoom = useCallback(
    async (roomId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'book_rooms', roomId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `book_rooms/${roomId}`);
      }
    },
    [isAdmin]
  );

  const saveBookPost = useCallback(
    async (
      data: {
        roomId: string;
        title: string;
        content: string;
        authorName: string;
        imageDataUrl?: string;
      },
      existingId?: string
    ) => {
      if (!isAdmin || !authUser) return;
      const id = existingId || makeId('bk');
      const cleanImage = (data.imageDataUrl || '').slice(0, 220000);
      try {
        if (existingId) {
          await updateDoc(doc(db, 'book_posts', id), {
            roomId: data.roomId,
            title: data.title.trim().slice(0, 200),
            content: data.content.trim().slice(0, 20000),
            authorName: (data.authorName || bundle.profile.name || 'Admin').trim().slice(0, 100),
            imageDataUrl: cleanImage,
            isPublished: true,
            publishedAt: getTodayISO(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'book_posts', id), {
            roomId: data.roomId,
            title: data.title.trim().slice(0, 200),
            content: data.content.trim().slice(0, 20000),
            authorName: (data.authorName || bundle.profile.name || 'Admin').trim().slice(0, 100),
            authorId: authUser.uid,
            imageDataUrl: cleanImage,
            likesCount: 0,
            isPublished: true,
            publishedAt: getTodayISO(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `book_posts/${id}`
        );
      }
    },
    [isAdmin, authUser, bundle.profile.name]
  );

  const deleteBookPost = useCallback(
    async (postId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'book_posts', postId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `book_posts/${postId}`);
      }
    },
    [isAdmin]
  );

  const syncPostLikeStatus = useCallback(
    async (postId: string) => {
      if (!authUser) return;
      try {
        const snap = await getDoc(doc(db, 'book_posts', postId, 'likes', authUser.uid));
        setLikedBookPostIds((prev) => {
          const has = prev.includes(postId);
          if (snap.exists() && !has) {
            const next = [...prev, postId];
            localStorage.setItem(BOOK_LIKES_CACHE_KEY, JSON.stringify(next));
            return next;
          }
          if (!snap.exists() && has) {
            const next = prev.filter((id) => id !== postId);
            localStorage.setItem(BOOK_LIKES_CACHE_KEY, JSON.stringify(next));
            return next;
          }
          return prev;
        });
      } catch {
        // Ignore offline/non-critical like sync errors
      }
    },
    [authUser]
  );

  const toggleLikeBookPost = useCallback(
    async (postId: string) => {
      const currentlyLiked = likedBookPostIds.includes(postId);
      const nextLiked = currentlyLiked
        ? likedBookPostIds.filter((id) => id !== postId)
        : [...likedBookPostIds, postId];

      setLikedBookPostIds(nextLiked);
      try {
        localStorage.setItem(BOOK_LIKES_CACHE_KEY, JSON.stringify(nextLiked));
      } catch {
        // Ignore storage warnings
      }

      if (authUser) {
        const postRef = doc(db, 'book_posts', postId);
        const likeRef = doc(db, 'book_posts', postId, 'likes', authUser.uid);
        try {
          const existingSnap = await getDoc(likeRef);
          const batch = writeBatch(db);
          if (currentlyLiked && existingSnap.exists()) {
            batch.delete(likeRef);
            batch.update(postRef, { likesCount: increment(-1) });
            await batch.commit();
          } else if (!currentlyLiked && !existingSnap.exists()) {
            batch.set(likeRef, {
              userId: authUser.uid,
              createdAt: serverTimestamp(),
            });
            batch.update(postRef, { likesCount: increment(1) });
            await batch.commit();
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            console.warn('Like toggle failed:', err);
          }
        }
      } else {
        setBookPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  likesCount: Math.max(0, (Number(p.likesCount) || 0) + (currentlyLiked ? -1 : 1)),
                }
              : p
          )
        );
      }
    },
    [authUser, likedBookPostIds]
  );

  // Admin Custom Features CRUD & Version Update Push
  const saveCustomFeature = useCallback(
    async (
      data: {
        name: string;
        emoji: string;
        description: string;
        content?: string;
        placement: CustomFeaturePlacement;
        toolMode?: CustomFeatureToolMode;
        isActive: boolean;
      },
      existingId?: string
    ) => {
      if (!isAdmin || !authUser) return;
      const id = existingId || makeId('cf');
      const nextOrder =
        customFeatures.reduce((max, f) => Math.max(max, Number(f.order) || 0), 0) + 1;
      try {
        if (existingId) {
          await updateDoc(doc(db, 'custom_features', id), {
            name: data.name.trim().slice(0, 80),
            emoji: (data.emoji || '✨').trim().slice(0, 16),
            description: (data.description || '').trim().slice(0, 400),
            content: (data.content || '').trim().slice(0, 4000),
            placement: data.placement,
            toolMode: data.toolMode || 'info',
            isActive: Boolean(data.isActive),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'custom_features', id), {
            name: data.name.trim().slice(0, 80),
            emoji: (data.emoji || '✨').trim().slice(0, 16),
            description: (data.description || '').trim().slice(0, 400),
            content: (data.content || '').trim().slice(0, 4000),
            placement: data.placement,
            toolMode: data.toolMode || 'info',
            isActive: Boolean(data.isActive),
            order: nextOrder,
            authorId: authUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `custom_features/${id}`
        );
      }
    },
    [isAdmin, authUser, customFeatures]
  );

  const toggleCustomFeatureActive = useCallback(
    async (featureId: string, isActive: boolean) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'custom_features', featureId), {
          isActive: Boolean(isActive),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `custom_features/${featureId}`);
      }
    },
    [isAdmin]
  );

  const deleteCustomFeature = useCallback(
    async (featureId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'custom_features', featureId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `custom_features/${featureId}`);
      }
    },
    [isAdmin]
  );

  const pushVersionUpdate = useCallback(
    async (version: string, title: string, notes: string) => {
      if (!isAdmin || !authUser) return;
      const cleanVersion = (version || APP_VERSION).trim().slice(0, 30);
      const cleanTitle = (title || 'নতুন আপডেট আসছে!').trim().slice(0, 150);
      const cleanNotes = (notes || '').trim().slice(0, 1000);
      const noticeId = makeId('upd');
      try {
        await setDoc(doc(db, 'notices', noticeId), {
          title: cleanTitle.slice(0, 160),
          body: (cleanNotes || cleanTitle).slice(0, 2000),
          category: 'update',
          versionTag: cleanVersion,
          authorId: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'app_config', 'latest'), {
          version: cleanVersion,
          updateTitle: cleanTitle,
          updateNotes: cleanNotes,
          updatedBy: authUser.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'app_config/latest');
      }
    },
    [isAdmin, authUser]
  );

  // AI Chat Send (Multimodal + Image Creation) & Clear
  const detectImageCreationIntent = (text: string): boolean => {
    const lower = text.toLowerCase();
    const bnPatterns = [
      'ছবি বানা',
      'ছবি তৈরি',
      'ছবি আঁক',
      'ছবি এঁকে',
      'ছবি বানিয়ে',
      'ছবি বানাও',
      'ছবি দাও',
      'পিক বানা',
      'পিক তৈরি',
    ];
    const enPatterns = [
      'generate image',
      'create image',
      'make image',
      'draw image',
      'generate a picture',
      'create a picture',
      'draw a ',
      'illustration of',
    ];
    return bnPatterns.some((p) => lower.includes(p)) || enPatterns.some((p) => lower.includes(p));
  };

  const formatFriendlyAiError = useCallback(
    (_err?: unknown): string => {
      return lang === 'en'
        ? 'Sorry, I am a little busy right now. Please try again in 1 minute 😊'
        : 'দুঃখিত, এখন একটু ব্যস্ত আছি। ১ মিনিট পরে আবার চেষ্টা করো 😊';
    },
    [lang]
  );

  const runImageGeneration = useCallback(
    async (prompt: string, skipUserMessage = false) => {
      const cleanPrompt = prompt.trim().slice(0, 600);
      if (!cleanPrompt || aiSending) return;

      setAiError('');
      setCanRetryAi(false);
      lastFailedAiRef.current = null;
      if (!skipUserMessage) {
        const userMsgId = makeId('aim');
        const userMsg: AiChatMessage = {
          id: userMsgId,
          ownerId: activeTargetUid || 'guest',
          role: 'user',
          text: cleanPrompt,
        };
        setAiMessages((prev) => {
          const next = [...prev, userMsg];
          try {
            localStorage.setItem(aiChatStorageKey, JSON.stringify(next));
          } catch {
            // Ignore quota warnings
          }
          return next;
        });
        if (canWriteCloud && activeTargetUid && !isDeviceTargetId(activeTargetUid)) {
          try {
            await setDoc(doc(db, 'users', activeTargetUid, 'ai_messages', userMsgId), {
              ownerId: activeTargetUid,
              role: 'user',
              text: cleanPrompt,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            if (!isFirestoreUnavailableError(err)) {
              console.warn('AI image user prompt sync warning:', err);
            }
          }
        }
      }

      setAiSending(true);
      setAiGeneratingImage(true);
      try {
        const res = await fetch('/api/ai/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleanPrompt, lang, variation: Date.now() }),
        });
        const payload = (await res.json()) as {
          imageDataUrl?: string;
          caption?: string;
          error?: string;
        };
        if (!res.ok || !payload.imageDataUrl) {
          throw new Error(payload.error || 'Image generation busy');
        }

        const aiMsgId = makeId('air');
        const aiMsg: AiChatMessage = {
          id: aiMsgId,
          ownerId: activeTargetUid || 'guest',
          role: 'model',
          text: (payload.caption || cleanPrompt).slice(0, 12000),
          generatedImageUrl: payload.imageDataUrl,
          imagePrompt: cleanPrompt,
        };

        setAiMessages((prev) => {
          const next = [...prev, aiMsg];
          try {
            localStorage.setItem(aiChatStorageKey, JSON.stringify(next));
          } catch {
            // Ignore quota warnings
          }
          return next;
        });

        if (canWriteCloud && activeTargetUid && !isDeviceTargetId(activeTargetUid)) {
          try {
            await setDoc(doc(db, 'users', activeTargetUid, 'ai_messages', aiMsgId), {
              ownerId: activeTargetUid,
              role: 'model',
              text: aiMsg.text,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            if (!isFirestoreUnavailableError(err)) {
              console.warn('AI image reply sync warning:', err);
            }
          }
        }
      } catch (err) {
        lastFailedAiRef.current = { kind: 'image', prompt: cleanPrompt };
        setCanRetryAi(true);
        setAiError(formatFriendlyAiError(err));
      } finally {
        setAiSending(false);
        setAiGeneratingImage(false);
      }
    },
    [aiSending, activeTargetUid, aiChatStorageKey, canWriteCloud, lang, formatFriendlyAiError]
  );

  const regenerateAiImage = useCallback(
    async (prompt: string) => {
      await runImageGeneration(prompt, true);
    },
    [runImageGeneration]
  );

  const executeChatCompletion = useCallback(
    async (
      historyWithUser: AiChatMessage[],
      attachment?: {
        mimeType: string;
        data: string;
        name: string;
        kind: 'image' | 'pdf' | 'file';
        previewUrl?: string;
      }
    ) => {
      setAiError('');
      setCanRetryAi(false);
      lastFailedAiRef.current = null;
      setAiSending(true);
      setAiGeneratingImage(false);
      try {
        const summary = calculateMonthlySummary(bundle.workLogs, bundle.config, selectedMonth);
        const totalExpenses = calculateMonthExpenses(bundle.expenses, selectedMonth);
        const totalShopDues = calculateOutstandingDues(bundle.shopDues);
        const loanTotals = calculateLoanTotals(bundle.loans);

        const workerContext = {
          name: bundle.profile.name,
          designation: bundle.profile.designation,
          selectedMonth,
          basicSalary: summary.basicSalary,
          otRatePerHour: bundle.config.otRatePerHour,
          nightBillAmount: bundle.config.nightBillAmount,
          tiffinBillAmount: bundle.config.tiffinBillAmount,
          attendanceBonus: summary.attendanceBonus,
          productionBonus: summary.productionBonus,
          otherBonusesTotal: summary.otherBonusesTotal,
          presentDays: summary.presentDays,
          totalOtHours: summary.totalOtHours,
          totalOtPay: summary.totalOtPay,
          totalNightBill: summary.totalNightBill,
          totalTiffinBill: summary.totalTiffinBill,
          grandTotalIncome: summary.grandTotalIncome,
          totalExpenses,
          netBalance: roundMoney(summary.grandTotalIncome - totalExpenses),
          totalShopDues,
          loansGiven: loanTotals.givenActive,
          loansTaken: loanTotals.takenActive,
          incomeTarget: bundle.config.incomeTarget,
          expenseTarget: bundle.config.expenseTarget,
        };

        const apiMessages = historyWithUser.slice(-16).map((m, idx, arr) => {
          const isLast = idx === arr.length - 1;
          return {
            role: m.role,
            text: m.text,
            ...(isLast && attachment
              ? {
                  attachment: {
                    mimeType: attachment.mimeType,
                    data: attachment.data,
                    name: attachment.name,
                  },
                }
              : {}),
          };
        });

        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: apiMessages,
            workerContext,
            lang,
          }),
        });

        const payload = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !payload.reply) {
          throw new Error(payload.error || 'AI service busy');
        }

        const aiMsgId = makeId('air');
        const aiMsg: AiChatMessage = {
          id: aiMsgId,
          ownerId: activeTargetUid || 'guest',
          role: 'model',
          text: payload.reply.slice(0, 12000),
        };

        setAiMessages((prev) => {
          const next = [...prev, aiMsg];
          try {
            localStorage.setItem(aiChatStorageKey, JSON.stringify(next));
          } catch {
            // Ignore quota warnings
          }
          return next;
        });

        if (canWriteCloud && activeTargetUid && !isDeviceTargetId(activeTargetUid)) {
          try {
            await setDoc(doc(db, 'users', activeTargetUid, 'ai_messages', aiMsgId), {
              ownerId: activeTargetUid,
              role: 'model',
              text: aiMsg.text,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            if (!isFirestoreUnavailableError(err)) {
              console.warn('AI reply cloud sync warning:', err);
            }
          }
        }
      } catch (err) {
        lastFailedAiRef.current = { kind: 'chat', history: historyWithUser, attachment };
        setCanRetryAi(true);
        setAiError(formatFriendlyAiError(err));
      } finally {
        setAiSending(false);
        setAiGeneratingImage(false);
      }
    },
    [
      activeTargetUid,
      aiChatStorageKey,
      canWriteCloud,
      bundle,
      selectedMonth,
      lang,
      formatFriendlyAiError,
    ]
  );

  const sendAiMessage = useCallback(
    async (
      rawText: string,
      attachment?: {
        mimeType: string;
        data: string;
        name: string;
        kind: 'image' | 'pdf' | 'file';
        previewUrl?: string;
      },
      options?: { forceImage?: boolean }
    ) => {
      const trimmed = rawText.trim().slice(0, 4000);
      if ((!trimmed && !attachment) || aiSending) return;

      if (!attachment && (options?.forceImage || detectImageCreationIntent(trimmed))) {
        await runImageGeneration(trimmed, false);
        return;
      }

      const displayText =
        trimmed ||
        (attachment?.kind === 'image'
          ? '📷 এই ছবিটা দেখে বাংলায় বিস্তারিত বুঝিয়ে দাও।'
          : `📄 ${attachment?.name || 'ফাইল'} পড়ে বাংলায় মূল সারাংশ বুঝিয়ে দাও।`);

      const userMsgId = makeId('aim');
      const userMsg: AiChatMessage = {
        id: userMsgId,
        ownerId: activeTargetUid || 'guest',
        role: 'user',
        text: displayText,
        attachmentName: attachment?.name,
        attachmentKind: attachment?.kind,
        attachmentPreview: attachment?.previewUrl,
      };

      const historyWithUser = [...aiMessages, userMsg];
      setAiMessages(historyWithUser);
      try {
        localStorage.setItem(aiChatStorageKey, JSON.stringify(historyWithUser));
      } catch {
        // Ignore quota warnings
      }

      if (canWriteCloud && activeTargetUid && !isDeviceTargetId(activeTargetUid)) {
        try {
          await setDoc(doc(db, 'users', activeTargetUid, 'ai_messages', userMsgId), {
            ownerId: activeTargetUid,
            role: 'user',
            text: displayText,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            console.warn('AI user message cloud sync warning:', err);
          }
        }
      }

      await executeChatCompletion(historyWithUser, attachment);
    },
    [
      aiSending,
      aiMessages,
      activeTargetUid,
      aiChatStorageKey,
      canWriteCloud,
      runImageGeneration,
      executeChatCompletion,
    ]
  );

  const retryLastAiRequest = useCallback(async () => {
    if (aiSending || !lastFailedAiRef.current) return;
    const failed = lastFailedAiRef.current;
    if (failed.kind === 'image') {
      await runImageGeneration(failed.prompt, true);
    } else {
      await executeChatCompletion(failed.history, failed.attachment);
    }
  }, [aiSending, runImageGeneration, executeChatCompletion]);

  const clearAiChat = useCallback(async () => {
    setAiMessages([]);
    setAiError('');
    setCanRetryAi(false);
    lastFailedAiRef.current = null;
    try {
      localStorage.removeItem(aiChatStorageKey);
    } catch {
      // Ignore storage error
    }
    if (canWriteCloud && activeTargetUid && !isDeviceTargetId(activeTargetUid)) {
      try {
        const snap = await getDocs(
          query(collection(db, 'users', activeTargetUid, 'ai_messages'), limit(100))
        );
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      } catch (err) {
        if (!isFirestoreUnavailableError(err)) {
          console.warn('AI chat clear cloud warning:', err);
        }
      }
    }
  }, [aiChatStorageKey, canWriteCloud, activeTargetUid]);

  // JSON Backup Export / Import
  const exportLocalBackupJson = useCallback(() => {
    return JSON.stringify(bundle, null, 2);
  }, [bundle]);

  const importLocalBackupJson = useCallback(
    async (jsonText: string) => {
      const parsed = JSON.parse(jsonText) as LocalUserBundle;
      if (!parsed || !parsed.config || !Array.isArray(parsed.workLogs)) {
        throw new Error('Invalid backup file');
      }
      setBundle(parsed);
      saveBundleToStorage(currentStorageKey, parsed);
    },
    [currentStorageKey]
  );

  const resetUserData = useCallback(async () => {
    const uid = activeTargetUid || 'guest';
    const fresh = createEmptyBundle(
      uid,
      bundle.profile.email || '',
      bundle.profile.name || 'গার্মেন্টস কর্মী'
    );
    fresh.profile = { ...bundle.profile };
    setBundle(fresh);
    saveBundleToStorage(currentStorageKey, fresh);

    if (canWriteCloud && activeTargetUid) {
      const rootCol = isDeviceTargetId(activeTargetUid) ? 'tracked_users' : 'users';
      const cols = ['work_logs', 'expenses', 'shop_dues', 'loans', 'notes'] as const;
      for (const colName of cols) {
        try {
          const snap = await getDocs(query(collection(db, rootCol, activeTargetUid, colName), limit(500)));
          if (!snap.empty) {
            const batch = writeBatch(db);
            snap.docs.forEach((d) => batch.delete(d.ref));
            await batch.commit();
          }
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) {
            console.warn(`Reset ${colName} cloud warning:`, err);
          }
        }
      }
      try {
        await setDoc(doc(db, rootCol, activeTargetUid, 'config', 'main'), {
          ...fresh.config,
          ownerId: activeTargetUid,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline deferred config reset
      }
    }
  }, [activeTargetUid, bundle.profile, canWriteCloud, currentStorageKey]);

  // PIN Lock
  const markAdminSessionVerified = useCallback(() => {
    setAdminSessionVerified(true);
  }, []);

  const setupSystemPin = useCallback((newPin: string) => {
    if (!/^\d{4}$/.test(newPin)) return false;
    try {
      localStorage.setItem(SYS_INFO_PIN_KEY, newPin);
    } catch {
      // Ignore storage warnings
    }
    setSystemPin(newPin);
    setSystemUnlocked(true);
    return true;
  }, []);

  const verifySystemPin = useCallback(
    (attempt: string) => {
      if (systemPin && attempt === systemPin) {
        setSystemUnlocked(true);
        return true;
      }
      return false;
    },
    [systemPin]
  );

  const updateSystemPin = useCallback((newPin: string) => {
    if (!/^\d{4}$/.test(newPin)) return false;
    try {
      localStorage.setItem(SYS_INFO_PIN_KEY, newPin);
    } catch {
      // Ignore storage warnings
    }
    setSystemPin(newPin);
    return true;
  }, []);

  const lockSystemInfo = useCallback(() => {
    setSystemUnlocked(false);
    setAdminSessionVerified(false);
  }, []);

  const value: AppContextValue = {
    lang,
    setLang,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    subPage: subPageState,
    setSubPage,
    calculatorOpen,
    setCalculatorOpen,
    selectedMonth,
    setSelectedMonth,
    authReady,
    authUser,
    isVerifiedUser,
    isAdmin,
    adminExists,
    adminRegistryLoaded,
    claimSingleAdmin,
    impersonatedUserId,
    enterSupportMode,
    exitSupportMode,
    bundle,
    notices,
    appConfig,
    unreadNoticesCount,
    markAllNoticesRead,
    updateAvailable,
    applyAppUpdate,
    supportMessages,
    supportThread,
    sendSupportMessage,
    loadSupportMessagesForAdmin,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    sendPasswordReset,
    resendVerification,
    signOutAccount,
    updateProfile,
    updateSalaryConfig,
    saveWorkLog,
    deleteWorkLog,
    saveExpense,
    deleteExpense,
    saveShopDue,
    deleteShopDue,
    saveLoan,
    deleteLoan,
    saveNote,
    deleteNote,
    exportLocalBackupJson,
    importLocalBackupJson,
    resetUserData,
    adminUsers,
    loadAdminUsers,
    trackedUsers,
    adminNotifications,
    myDeviceId,
    myDeviceCode,
    refreshTrackedUsers,
    toggleBlockUser,
    publishNotice,
    deleteNotice,
    adminThreads,
    loadAdminThreads,
    bookRooms,
    bookPosts,
    likedBookPostIds,
    saveBookRoom,
    deleteBookRoom,
    saveBookPost,
    deleteBookPost,
    toggleLikeBookPost,
    syncPostLikeStatus,
    customFeatures,
    activeCustomFeatures,
    selectedCustomFeature,
    setSelectedCustomFeature,
    saveCustomFeature,
    toggleCustomFeatureActive,
    deleteCustomFeature,
    pushVersionUpdate,
    aiMessages,
    aiSending,
    aiGeneratingImage,
    aiError,
    canRetryAi,
    sendAiMessage,
    retryLastAiRequest,
    regenerateAiImage,
    clearAiChat,
    hasSystemPin: Boolean(systemPin),
    systemUnlocked,
    adminSessionVerified,
    markAdminSessionVerified,
    setupSystemPin,
    verifySystemPin,
    updateSystemPin,
    lockSystemInfo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
