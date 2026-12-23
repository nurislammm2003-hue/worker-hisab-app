import {
  ArrowLeft,
  Ban,
  BellPlus,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FolderPlus,
  Heart,
  ImagePlus,
  KeyRound,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Smartphone,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { APP_VERSION } from '../firebase';
import { TEXT } from '../i18n';
import {
  BookPost,
  BookRoomColor,
  CustomFeature,
  CustomFeaturePlacement,
  CustomFeatureToolMode,
} from '../types';
import { getTodayISO } from '../utils/salaryCalc';
import { buildUnifiedUsers } from '../utils/userDedupe';
import { getRoomCircleClasses } from './BooksView';

type AdminTab = 'users' | 'books' | 'features' | 'notices' | 'messages';

const FEATURE_EMOJI_OPTIONS = [
  '🧮',
  '🕌',
  '🌦️',
  '⏰',
  '📅',
  '🚌',
  '🩺',
  '📞',
  '🎁',
  '📢',
  '🛠️',
  '✨',
];

const ROOM_EMOJI_OPTIONS = ['📖', '🕋', '🎵', '🎶', '✍️', '🧩', '📚', '🌟', '📜', '💡', '🌿', '🎤'];
const ROOM_COLOR_OPTIONS: { key: BookRoomColor; labelBn: string; labelEn: string }[] = [
  { key: 'emerald', labelBn: 'সবুজ', labelEn: 'Green' },
  { key: 'teal', labelBn: 'ফিরোজা', labelEn: 'Teal' },
  { key: 'blue', labelBn: 'নীল', labelEn: 'Blue' },
  { key: 'purple', labelBn: 'বেগুনি', labelEn: 'Purple' },
  { key: 'pink', labelBn: 'গোলাপি', labelEn: 'Pink' },
  { key: 'amber', labelBn: 'কমলা', labelEn: 'Amber' },
  { key: 'rose', labelBn: 'লাল', labelEn: 'Rose' },
  { key: 'indigo', labelBn: 'গাঢ় নীল', labelEn: 'Indigo' },
];

function compressBookImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 680;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result).slice(0, 210000));
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 200000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function formatDeviceTimestamp(ts: unknown, lang: 'bn' | 'en'): string {
  if (!ts) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  let date: Date | null = null;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    date = new Date(Number((ts as { seconds: number }).seconds) * 1000);
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) {
    return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  }
  return date.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPanelView() {
  const {
    lang,
    bundle,
    isAdmin,
    adminUsers,
    loadAdminUsers,
    trackedUsers,
    refreshTrackedUsers,
    toggleBlockUser,
    enterSupportMode,
    notices,
    publishNotice,
    deleteNotice,
    adminThreads,
    loadAdminThreads,
    loadSupportMessagesForAdmin,
    supportMessages,
    sendSupportMessage,
    bookRooms,
    bookPosts,
    saveBookRoom,
    deleteBookRoom,
    saveBookPost,
    deleteBookPost,
    customFeatures,
    saveCustomFeature,
    toggleCustomFeatureActive,
    deleteCustomFeature,
    pushVersionUpdate,
    setSubPage,
    adminNotifications,
    updateSystemPin,
  } = useApp();
  const t = TEXT[lang];

  const [tab, setTab] = useState<AdminTab>('users');
  const [userSearch, setUserSearch] = useState('');

  // Publish Notice / Auto-update state
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<'notice' | 'update' | 'urgent'>('notice');
  const [versionTag, setVersionTag] = useState(APP_VERSION);
  const [noticeSuccess, setNoticeSuccess] = useState('');

  // Support thread reply state
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Book management state
  const [bookRoomFilter, setBookRoomFilter] = useState<string>('all');
  const [bookSearch, setBookSearch] = useState('');
  const [lekhaModalOpen, setLekhaModalOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postRoomId, setPostRoomId] = useState('islamic_story');
  const [postTitle, setPostTitle] = useState('');
  const [postAuthorName, setPostAuthorName] = useState(bundle.profile.name || 'নূর ইসলাম');
  const [postContent, setPostContent] = useState('');
  const [postImageDataUrl, setPostImageDataUrl] = useState('');
  const [bookBusy, setBookBusy] = useState(false);
  const [bookNotice, setBookNotice] = useState('');

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomEmoji, setNewRoomEmoji] = useState('📚');
  const [newRoomColor, setNewRoomColor] = useState<BookRoomColor>('emerald');

  // Dynamic Custom Feature Builder state
  const [editingFeatureId, setEditingFeatureId] = useState<string | null>(null);
  const [featureName, setFeatureName] = useState('');
  const [featureEmoji, setFeatureEmoji] = useState('🧮');
  const [featureDesc, setFeatureDesc] = useState('');
  const [featureContent, setFeatureContent] = useState('');
  const [featurePlacement, setFeaturePlacement] = useState<CustomFeaturePlacement>('home');
  const [featureToolMode, setFeatureToolMode] = useState<CustomFeatureToolMode>('info');
  const [featureActive, setFeatureActive] = useState(true);
  const [featureBusy, setFeatureBusy] = useState(false);
  const [featureMsg, setFeatureMsg] = useState('');

  // Version Update Push state
  const [updateVersion, setUpdateVersion] = useState(APP_VERSION);
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateNotes, setUpdateNotes] = useState('');
  const [updateMsg, setUpdateMsg] = useState('');

  // System Info PIN change modal state
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newSysPin, setNewSysPin] = useState('');
  const [sysPinMsg, setSysPinMsg] = useState('');
  const [sysPinErr, setSysPinErr] = useState('');

  useEffect(() => {
    if (isAdmin) {
      loadAdminUsers();
      refreshTrackedUsers();
      loadAdminThreads();
    }
  }, [isAdmin, loadAdminUsers, refreshTrackedUsers, loadAdminThreads]);

  useEffect(() => {
    if (!isAdmin || !selectedThreadId) return;
    const unsub = loadSupportMessagesForAdmin(selectedThreadId);
    return () => unsub();
  }, [isAdmin, selectedThreadId, loadSupportMessagesForAdmin]);

  const todayIso = getTodayISO();

  const unifiedUsers = useMemo(
    () => buildUnifiedUsers(trackedUsers, adminUsers, lang),
    [trackedUsers, adminUsers, lang]
  );

  const todayNewUsersCount = useMemo(
    () => unifiedUsers.filter((u) => u.joinedDateIso === todayIso).length,
    [unifiedUsers, todayIso]
  );

  const filteredUnifiedUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return unifiedUsers.filter(
      (u) =>
        !q ||
        u.profileName.toLowerCase().includes(q) ||
        u.userCode.toLowerCase().includes(q) ||
        u.deviceName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.linkedAccount?.phone || '').toLowerCase().includes(q) ||
        (u.linkedAccount?.workerId || '').toLowerCase().includes(q)
    );
  }, [unifiedUsers, userSearch]);

  const filteredBookPosts = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return bookPosts.filter(
      (p) =>
        (bookRoomFilter === 'all' || p.roomId === bookRoomFilter) &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q))
    );
  }, [bookPosts, bookRoomFilter, bookSearch]);

  if (!isAdmin) {
    return (
      <div className="p-8 text-center">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'অ্যাক্সেস অনুমোদিত নয়' : 'Admin Access Required'}
        </h3>
      </div>
    );
  }

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    await publishNotice(noticeTitle, noticeBody, noticeCategory, versionTag);
    setNoticeTitle('');
    setNoticeBody('');
    setNoticeSuccess(
      lang === 'bn'
        ? 'সফলভাবে প্রকাশিত হয়েছে! সব ব্যবহারকারীর কাছে অটো পৌঁছে গেছে।'
        : 'Published! Delivered automatically to all users.'
    );
    setTimeout(() => setNoticeSuccess(''), 3500);
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !replyText.trim()) return;
    await sendSupportMessage(selectedThreadId, replyText, true);
    setReplyText('');
    await loadAdminThreads();
  };

  const openNewLekhaModal = () => {
    setEditingPostId(null);
    setPostRoomId(bookRoomFilter !== 'all' ? bookRoomFilter : bookRooms[0]?.id || 'islamic_story');
    setPostTitle('');
    setPostAuthorName(bundle.profile.name || 'নূর ইসলাম');
    setPostContent('');
    setPostImageDataUrl('');
    setLekhaModalOpen(true);
  };

  const openEditLekhaModal = (post: BookPost) => {
    setEditingPostId(post.id);
    setPostRoomId(post.roomId);
    setPostTitle(post.title);
    setPostAuthorName(post.authorName || bundle.profile.name || 'নূর ইসলাম');
    setPostContent(post.content);
    setPostImageDataUrl(post.imageDataUrl || '');
    setLekhaModalOpen(true);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressBookImageToDataUrl(file);
    setPostImageDataUrl(compressed);
    e.target.value = '';
  };

  const handlePublishLekha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postContent.trim() || !postRoomId) return;
    setBookBusy(true);
    try {
      await saveBookPost(
        {
          roomId: postRoomId,
          title: postTitle,
          content: postContent,
          authorName: postAuthorName.trim() || bundle.profile.name || 'নূর ইসলাম',
          imageDataUrl: postImageDataUrl,
        },
        editingPostId || undefined
      );
      setLekhaModalOpen(false);
      setBookNotice(
        editingPostId
          ? lang === 'bn'
            ? 'লেখা আপডেট ও প্রকাশিত হয়েছে!'
            : 'Writing updated & published!'
          : lang === 'bn'
            ? 'প্রকাশিত হয়েছে! সব ব্যবহারকারীর বই পেজে পৌঁছে গেছে।'
            : 'Published! Now live for all users.'
      );
      setTimeout(() => setBookNotice(''), 3500);
    } finally {
      setBookBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    setBookBusy(true);
    try {
      const createdId = await saveBookRoom({
        name: newRoomName,
        emoji: newRoomEmoji || '📚',
        colorKey: newRoomColor,
      });
      setRoomModalOpen(false);
      setNewRoomName('');
      if (createdId) setBookRoomFilter(createdId);
      setBookNotice(
        lang === 'bn' ? 'নতুন ঘর যোগ করা হয়েছে!' : 'New room added!'
      );
      setTimeout(() => setBookNotice(''), 3000);
    } finally {
      setBookBusy(false);
    }
  };

  const resetFeatureForm = () => {
    setEditingFeatureId(null);
    setFeatureName('');
    setFeatureEmoji('🧮');
    setFeatureDesc('');
    setFeatureContent('');
    setFeaturePlacement('home');
    setFeatureToolMode('info');
    setFeatureActive(true);
  };

  const handleEditFeature = (f: CustomFeature) => {
    setEditingFeatureId(f.id);
    setFeatureName(f.name);
    setFeatureEmoji(f.emoji);
    setFeatureDesc(f.description);
    setFeatureContent(f.content || '');
    setFeaturePlacement(f.placement);
    setFeatureToolMode(f.toolMode || 'info');
    setFeatureActive(f.isActive);
  };

  const handleSaveFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!featureName.trim()) return;
    setFeatureBusy(true);
    try {
      await saveCustomFeature(
        {
          name: featureName,
          emoji: featureEmoji || '✨',
          description: featureDesc,
          content: featureContent,
          placement: featurePlacement,
          toolMode: featureToolMode,
          isActive: featureActive,
        },
        editingFeatureId || undefined
      );
      setFeatureMsg(
        editingFeatureId
          ? lang === 'bn'
            ? 'ফিচার আপডেট করা হয়েছে! সব ব্যবহারকারীর অ্যাপে লাইভ দেখা যাচ্ছে।'
            : 'Feature updated live for all users!'
          : lang === 'bn'
            ? 'নতুন ফিচার যোগ হয়েছে! সব ব্যবহারকারীর অ্যাপে সাথে সাথে চালু হয়েছে।'
            : 'New feature published live!'
      );
      resetFeatureForm();
      setTimeout(() => setFeatureMsg(''), 3500);
    } finally {
      setFeatureBusy(false);
    }
  };

  const handlePushVersionUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTitle.trim()) return;
    setFeatureBusy(true);
    try {
      await pushVersionUpdate(updateVersion, updateTitle, updateNotes);
      setUpdateTitle('');
      setUpdateNotes('');
      setUpdateMsg(
        lang === 'bn'
          ? '"নতুন আপডেট আসছে" নোটিফিকেশন সব ব্যবহারকারীর কাছে পাঠানো হয়েছে!'
          : 'Live update notification delivered to all users!'
      );
      setTimeout(() => setUpdateMsg(''), 3500);
    } finally {
      setFeatureBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubPage(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.adminPanel}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'সকল ব্যবহারকারী, অ্যাকাউন্ট ফিক্স, ব্লক, বই, নোটিশ ও রিপ্লাই নিয়ন্ত্রণ'
                : 'Manage all users, fix accounts, block, books, updates & reply'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNewSysPin('');
              setSysPinMsg('');
              setSysPinErr('');
              setPinModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 px-3.5 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200"
          >
            <KeyRound className="w-4 h-4" />
            <span>{lang === 'bn' ? 'পিন পরিবর্তন' : 'Change PIN'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadAdminUsers();
              refreshTrackedUsers();
              loadAdminThreads();
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'মোট ব্যবহারকারী' : 'Total Users'}
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0F4C5C] dark:text-teal-300 tabular-nums font-mono">
            {unifiedUsers.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'ব্লককৃত' : 'Blocked'}
          </div>
          <div className="mt-1 text-2xl font-bold text-rose-600 tabular-nums font-mono">
            {unifiedUsers.filter((u) => u.isBlocked).length}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'বইয়ের লেখা' : 'Book Posts'}
          </div>
          <div className="mt-1 text-2xl font-bold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono">
            {bookPosts.length}
          </div>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'users'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{lang === 'bn' ? 'ব্যবহারকারী' : 'Users'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('features')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'features'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Plus className="w-4 h-4 text-[#006A4E]" />
          <span>{t.addFeatureTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('books')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'books'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>📚 {t.manageBooks}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('notices')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'notices'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BellPlus className="w-4 h-4" />
          <span>{lang === 'bn' ? 'নোটিশ ও আপডেট' : 'Notices'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('messages')}
          className={`col-span-2 sm:col-span-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold ${
            tab === 'messages'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>{lang === 'bn' ? 'মেসেজ ইনবক্স' : 'Messages'}</span>
        </button>
      </div>

      {/* TAB 1: USERS */}
      {tab === 'users' && (
        <div className="space-y-4">
          {/* Two Large Matte Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#0F4C5C] text-white border border-[#0c3c49] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-teal-100">
                  {lang === 'bn' ? 'মোট ব্যবহারকারী' : 'Total Users'}
                </p>
                <div className="mt-1.5 text-3xl font-extrabold tabular-nums font-mono">
                  {unifiedUsers.length}
                </div>
                <p className="mt-1 text-xs text-teal-100/90">
                  {lang === 'bn'
                    ? 'অ্যাডমিন ও সব ব্যবহারকারী সহ মোট সংখ্যা'
                    : 'All users including admin & guests'}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#0b3945] flex items-center justify-center shrink-0">
                <Users className="w-6 h-6 text-teal-100" />
              </div>
            </div>

            <div className="rounded-2xl bg-[#006A4E] text-white border border-[#00553e] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-100">
                  {lang === 'bn' ? 'আজকে নতুন আসছে' : 'New Today'}
                </p>
                <div className="mt-1.5 text-3xl font-extrabold tabular-nums font-mono">
                  {todayNewUsersCount}
                </div>
                <p className="mt-1 text-xs text-emerald-100/90">
                  {lang === 'bn'
                    ? 'আজকে প্রথমবার অ্যাপ ওপেন করেছে'
                    : 'Joined for the first time today'}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#00523c] flex items-center justify-center shrink-0">
                <UserPlus className="w-6 h-6 text-emerald-100" />
              </div>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'নাম, USER-001 আইডি, ডিভাইস বা ইমেইল দিয়ে খুঁজুন...'
                  : 'Search by name, USER-001, device, or email...'
              }
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {/* Single Unified Users List (Total count strictly matches rendered cards) */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredUnifiedUsers.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                {lang === 'bn' ? 'কোনো ব্যবহারকারী পাওয়া যায়নি।' : 'No users found.'}
              </p>
            ) : (
              filteredUnifiedUsers.map((tu) => {
                const linkedAccount = tu.linkedAccount;
                const targetId = tu.supportTargetId;
                const blocked = tu.isBlocked;
                return (
                  <div key={tu.key} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-base font-bold text-slate-900 dark:text-white">
                            {tu.profileName}
                          </strong>
                          <span className="rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-mono font-bold text-[#0F4C5C] dark:text-teal-300">
                            {tu.userCode}
                          </span>
                          {blocked && (
                            <span className="text-xs font-bold text-rose-600">
                              · {lang === 'bn' ? 'ব্লকড' : 'Blocked'}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {tu.email ? (
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {tu.email}
                            </span>
                          ) : (
                            <span>
                              {lang === 'bn' ? 'Gmail ছাড়াই ডিভাইস আইডি' : 'Device ID (No Gmail)'}
                            </span>
                          )}
                          {linkedAccount?.phone ? ` · ${linkedAccount.phone}` : ''}
                        </div>
                      </div>

                      {targetId && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => enterSupportMode(targetId)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#0c3c49]"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn' ? 'অ্যাকাউন্টে ঢুকে ঠিক করুন' : 'Enter & Fix'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toggleBlockUser(targetId, !blocked, tu.deviceId || undefined)
                            }
                            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                              blocked
                                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                                : 'border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                          >
                            {blocked ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {blocked
                                ? lang === 'bn'
                                  ? 'আনব্লক'
                                  : 'Unblock'
                                : lang === 'bn'
                                  ? 'ব্লক করুন'
                                  : 'Block'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#0F4C5C] dark:text-teal-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'ডিভাইসের নাম' : 'Device'}
                          </div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {tu.deviceName}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#006A4E] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'কবে জয়েন করছে' : 'Joined'}
                          </div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {formatDeviceTimestamp(tu.joinedAt, lang)}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'শেষ কখন আসছিলো' : 'Last Seen'}
                          </div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {formatDeviceTimestamp(tu.lastSeenAt, lang)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {adminNotifications.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#006A4E]" />
                <span>
                  {lang === 'bn' ? 'সাম্প্রতিক নতুন ব্যবহারকারী' : 'Recent New Users'}
                </span>
              </div>
              <div className="space-y-2">
                {adminNotifications.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {item.message ||
                        `নতুন একজন যুক্ত হইছে - ${item.profileName || 'অতিথি'} (${item.userCode})`}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#0F4C5C] dark:text-teal-300 shrink-0">
                      {item.userCode}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: BOOKS MANAGEMENT (📚 বই পরিচালনা) */}
      {tab === 'books' && (
        <div className="space-y-4">
          {/* Action Header */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                📚 {t.manageBooks}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'নতুন লেখা প্রকাশ করুন — সব ব্যবহারকারীর বই পেজে সাথে সাথে দেখা যাবে'
                  : 'Publish stories, poems, songs, or puzzles to all users'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <FolderPlus className="w-4 h-4 text-[#0F4C5C]" />
                <span>{lang === 'bn' ? '+ নতুন ঘর যোগ করুন' : '+ Add Room'}</span>
              </button>
              <button
                type="button"
                onClick={openNewLekhaModal}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] hover:bg-[#005840] px-4 text-xs sm:text-sm font-bold text-white"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add New Lekha</span>
              </button>
            </div>
          </div>

          {bookNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{bookNotice}</span>
            </div>
          )}

          {/* Room Filter Bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setBookRoomFilter('all')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border ${
                bookRoomFilter === 'all'
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
              }`}
            >
              {lang === 'bn' ? 'সব ঘর' : 'All Rooms'} ({bookPosts.length})
            </button>
            {bookRooms.map((r) => {
              const cnt = bookPosts.filter((p) => p.roomId === r.id).length;
              return (
                <div key={r.id} className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setBookRoomFilter(r.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border ${
                      bookRoomFilter === r.id
                        ? 'bg-[#006A4E] text-white border-[#006A4E]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span>{r.emoji}</span>
                    <span>{r.name}</span>
                    <span className="opacity-80">({cnt})</span>
                  </button>
                  {!r.isDefault && (
                    <button
                      type="button"
                      onClick={() => deleteBookRoom(r.id)}
                      title={lang === 'bn' ? 'ঘর মুছুন' : 'Delete room'}
                      className="min-h-[38px] w-8 flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 bg-white dark:bg-slate-900 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <input
            type="text"
            value={bookSearch}
            onChange={(e) => setBookSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'লেখার টাইটেল বা লেখকের নাম খুঁজুন...' : 'Search writings...'}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white"
          />

          {/* Published Writings List */}
          <div className="space-y-2.5">
            {filteredBookPosts.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                {lang === 'bn'
                  ? 'এখনো কোনো লেখা প্রকাশ করা হয়নি। উপরের "+ Add New Lekha" চাপুন।'
                  : 'No writings published yet. Click "+ Add New Lekha" above.'}
              </div>
            ) : (
              filteredBookPosts.map((post) => {
                const room = bookRooms.find((r) => r.id === post.roomId);
                return (
                  <div
                    key={post.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {post.imageDataUrl ? (
                        <img
                          src={post.imageDataUrl}
                          alt={post.title}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center text-xl shrink-0 ${getRoomCircleClasses(
                            room?.colorKey || 'emerald'
                          )}`}
                        >
                          {room?.emoji || '📖'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#006A4E] dark:text-emerald-400">
                          {room?.emoji} {room?.name || post.roomId} · {post.publishedAt}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {post.title}
                        </h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span>{post.authorName}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3 h-3 text-[#F42A41]" /> {post.likesCount || 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditLekhaModal(post)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBookPost(post.id)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.delete}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: CUSTOM FEATURE BUILDER & LIVE VERSION UPDATES */}
      {tab === 'features' && (
        <div className="space-y-6">
          {/* 1. ➕ নতুন ফিচার যোগ করো */}
          <form
            onSubmit={handleSaveFeature}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {editingFeatureId
                    ? lang === 'bn'
                      ? '✏️ ফিচার এডিট করুন'
                      : 'Edit Custom Feature'
                    : lang === 'bn'
                      ? '➕ নতুন ফিচার যোগ করো'
                      : '➕ Add New Feature'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'সেভ করলেই সাথে সাথে সব ব্যবহারকারীর অ্যাপে লাইভ যুক্ত হয়ে যাবে'
                    : 'Save to deploy live to all user screens immediately'}
                </p>
              </div>
              {editingFeatureId && (
                <button
                  type="button"
                  onClick={resetFeatureForm}
                  className="text-xs font-bold text-slate-600 dark:text-slate-300 underline"
                >
                  {lang === 'bn' ? 'নতুন তৈরি করুন' : 'Create new instead'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ফিচারের নাম' : 'Feature Name'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={featureName}
                  onChange={(e) => setFeatureName(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ক্যালকুলেটর, নামাজের সময়, আবহাওয়া'
                      : 'e.g. Calculator, Prayer Times, Weather'
                  }
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কোথায় দেখাবে?' : 'Where to Show?'}
                </label>
                <select
                  value={featurePlacement}
                  onChange={(e) => setFeaturePlacement(e.target.value as CustomFeaturePlacement)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <option value="home">{lang === 'bn' ? 'হোম পেজে' : 'Home Page'}</option>
                  <option value="bottom_nav">{lang === 'bn' ? 'নিচের মেনুতে' : 'Bottom Menu'}</option>
                  <option value="more">{lang === 'bn' ? 'আরো পেজে' : 'More Page'}</option>
                </select>
              </div>
            </div>

            {/* Emoji Picker */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {lang === 'bn' ? 'ফিচারের আইকন / ইমোজি সিলেক্ট করুন' : 'Select Feature Icon / Emoji'}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {FEATURE_EMOJI_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setFeatureEmoji(em)}
                    className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border ${
                      featureEmoji === em
                        ? 'border-[#006A4E] bg-[#006A4E]/10'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950'
                    }`}
                  >
                    {em}
                  </button>
                ))}
                <input
                  type="text"
                  maxLength={12}
                  value={featureEmoji}
                  onChange={(e) => setFeatureEmoji(e.target.value)}
                  aria-label="Custom Emoji"
                  placeholder="✨"
                  className="w-14 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-center text-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ফিচারটা কি কাজ করবে (ছোট বিবরণ)' : 'Short Description'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={400}
                  value={featureDesc}
                  onChange={(e) => setFeatureDesc(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: দ্রুত ওভারটাইম ও টাকার হিসাব করুন'
                      : 'Short description of what it does'
                  }
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভিতরের টুল ধরন' : 'Built-in Tool Mode'}
                </label>
                <select
                  value={featureToolMode}
                  onChange={(e) => setFeatureToolMode(e.target.value as CustomFeatureToolMode)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                >
                  <option value="info">{lang === 'bn' ? 'সাধারণ তথ্য ও নির্দেশনা' : 'Info & Guide'}</option>
                  <option value="calculator">{lang === 'bn' ? 'ক্যালকুলেটর (হিসাব টুল)' : 'Calculator Tool'}</option>
                  <option value="prayer_times">{lang === 'bn' ? 'নামাজের সময়সূচী' : 'Prayer Times Guide'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'বিস্তারিত লেখা / ব্যবহারবিধি (ঐচ্ছিক)' : 'Detailed Content (Optional)'}
              </label>
              <textarea
                rows={3}
                maxLength={4000}
                value={featureContent}
                onChange={(e) => setFeatureContent(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'ব্যবহারকারী এই ফিচারে ক্লিক করলে ভিতরে যে তথ্য বা নিয়ম দেখতে পাবে...'
                    : 'Details shown when user taps this feature...'
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={featureActive}
                  onChange={(e) => setFeatureActive(e.target.checked)}
                  className="w-4 h-4 accent-[#006A4E]"
                />
                <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                  {featureActive
                    ? lang === 'bn'
                      ? 'চালু (Enable) — ব্যবহারকারীরা দেখতে পাবে'
                      : 'Enabled — Visible to users'
                    : lang === 'bn'
                      ? 'বন্ধ (Disable) — আপাতত লুকানো থাকবে'
                      : 'Disabled — Hidden from users'}
                </span>
              </label>

              <button
                type="submit"
                disabled={featureBusy}
                className="min-h-[44px] px-5 rounded-xl bg-[#006A4E] hover:bg-[#005840] text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                {editingFeatureId
                  ? lang === 'bn'
                    ? 'আপডেট সেভ করুন'
                    : 'Save Changes'
                  : lang === 'bn'
                    ? 'সেভ ও প্রকাশ করুন'
                    : 'Save & Publish'}
              </button>
            </div>

            {featureMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{featureMsg}</span>
              </div>
            )}
          </form>

          {/* Existing Admin-Created Features List */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="p-4 flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'তৈরি করা নতুন ফিচারসমূহ' : 'Created Custom Features'} ({customFeatures.length})
              </h4>
            </div>
            {customFeatures.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                {lang === 'bn'
                  ? 'এখনো কোনো নতুন ফিচার তৈরি করা হয়নি।'
                  : 'No custom features created yet.'}
              </p>
            ) : (
              customFeatures.map((cf) => {
                const placeLabel =
                  cf.placement === 'home'
                    ? lang === 'bn'
                      ? 'হোম পেজে'
                      : 'Home'
                    : cf.placement === 'bottom_nav'
                      ? lang === 'bn'
                        ? 'নিচের মেনুতে'
                        : 'Bottom Nav'
                      : lang === 'bn'
                        ? 'আরো পেজে'
                        : 'More Page';

                return (
                  <div
                    key={cf.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl shrink-0">
                        {cf.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-slate-900 dark:text-white truncate">
                            {cf.name}
                          </strong>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {placeLabel}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              cf.isActive ? 'text-[#006A4E] dark:text-emerald-400' : 'text-rose-600'
                            }`}
                          >
                            {cf.isActive
                              ? lang === 'bn'
                                ? '● চালু'
                                : '● Active'
                              : lang === 'bn'
                                ? '● বন্ধ'
                                : '● Off'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {cf.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleCustomFeatureActive(cf.id, !cf.isActive)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                          cf.isActive
                            ? 'border-amber-300 text-amber-700 dark:text-amber-300 hover:bg-amber-50'
                            : 'border-emerald-300 text-[#006A4E] dark:text-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        {cf.isActive
                          ? lang === 'bn'
                            ? 'বন্ধ করুন'
                            : 'Disable'
                          : lang === 'bn'
                            ? 'চালু করুন'
                            : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditFeature(cf)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomFeature(cf.id)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900 px-3 text-xs font-semibold text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.delete}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 2. 🔄 নতুন ভার্সন / আপডেট পাঠাও */}
          <form
            onSubmit={handlePushVersionUpdate}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? '🔄 নতুন ভার্সন / আপডেট পাঠাও' : '🔄 Send Version Update'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এই ভার্সনে কি কি নতুন আসছে লিখুন — সব ব্যবহারকারীর অ্যাপে "নতুন আপডেট আসছে" নোটিফিকেশন যাবে'
                  : 'Write release notes — notifies all users immediately'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভার্সন' : 'Version'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={updateVersion}
                  onChange={(e) => setUpdateVersion(e.target.value)}
                  placeholder="2.6.0"
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'আপডেটের শিরোনাম' : 'Update Title'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: নতুন AI চ্যাট ও সহজ হিসাব আপডেট আসছে!'
                      : 'e.g. New AI Chat & Fast Calculation Update'
                  }
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'এই ভার্সনে কী কী নতুন আছে?' : 'What is new in this version?'}
              </label>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={updateNotes}
                onChange={(e) => setUpdateNotes(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'বিস্তারিত লিখুন — যেমন: ১. AI চ্যাট যুক্ত হয়েছে, ২. নতুন ক্যালকুলেটর...'
                    : 'Describe what is new...'
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {updateMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{updateMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={featureBusy}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F4C5C] hover:bg-[#0c3c49] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন আপডেট পাঠান' : 'Send Update Notification'}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: PUBLISH NOTICE & LIVE UPDATE */}
      {tab === 'notices' && (
        <div className="space-y-5">
          <form
            onSubmit={handlePublishNotice}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'নতুন নোটিশ বা অটো-আপডেট প্রকাশ করুন'
                : 'Publish Notice or Auto-Update'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value as 'notice' | 'update' | 'urgent')}
                className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              >
                <option value="notice">{lang === 'bn' ? 'সাধারণ নোটিশ' : 'General Notice'}</option>
                <option value="update">{lang === 'bn' ? 'অ্যাপ অটো-আপডেট' : 'App Auto-Update'}</option>
                <option value="urgent">{lang === 'bn' ? 'জরুরি ঘোষণা' : 'Urgent Alert'}</option>
              </select>
              <input
                type="text"
                maxLength={30}
                value={versionTag}
                onChange={(e) => setVersionTag(e.target.value)}
                placeholder="Version (e.g. 2.5.0)"
                className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <input
              type="text"
              required
              maxLength={160}
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'নোটিশের শিরোনাম লিখুন' : 'Notice title'}
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
            />
            <textarea
              rows={4}
              required
              maxLength={2000}
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder={lang === 'bn' ? 'বিস্তারিত বার্তা লিখুন...' : 'Write detailed notice...'}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white"
            />
            {noticeSuccess && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>{noticeSuccess}</span>
              </div>
            )}
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold"
            >
              {lang === 'bn' ? 'সব ব্যবহারকারীর কাছে পাঠান' : 'Publish to All Users'}
            </button>
          </form>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {notices.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#0F4C5C] dark:text-teal-300 font-semibold">
                    {n.category} · {n.versionTag}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.body}</p>
                </div>
                {n.authorId !== 'system' && (
                  <button
                    type="button"
                    onClick={() => deleteNotice(n.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SUPPORT INBOX */}
      {tab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {adminThreads.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'কোনো ব্যবহারকারীর মেসেজ নেই।' : 'No user messages yet.'}
              </p>
            ) : (
              adminThreads.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setSelectedThreadId(th.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedThreadId === th.id
                      ? 'bg-[#0F4C5C]/10 dark:bg-[#0F4C5C]/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-slate-900 dark:text-white truncate">
                      {th.userName}
                    </strong>
                    {th.unreadByAdmin && (
                      <span className="text-xs font-bold text-rose-600">
                        · {lang === 'bn' ? 'নতুন' : 'New'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                    {th.lastMessage}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            {!selectedThreadId ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {lang === 'bn'
                  ? 'বাম পাশ থেকে একজন ব্যবহারকারীর মেসেজ নির্বাচন করুন'
                  : 'Select a conversation thread to reply'}
              </div>
            ) : (
              <>
                <div className="p-4 space-y-3 min-h-[260px] max-h-[380px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40">
                  {supportMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.senderRole === 'admin' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                          m.senderRole === 'admin'
                            ? 'bg-[#0F4C5C] text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleReply}
                  className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={lang === 'bn' ? 'রিপ্লাই লিখুন...' : 'Write reply...'}
                    className="flex-1 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'পাঠান' : 'Reply'}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal: + Add New Lekha / Edit Writing */}
      {lekhaModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublishLekha}
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingPostId
                  ? lang === 'bn'
                    ? 'লেখা এডিট করুন'
                    : 'Edit Writing'
                  : lang === 'bn'
                    ? 'নতুন লেখা যোগ করুন'
                    : 'Add New Lekha'}
              </h3>
              <button
                type="button"
                onClick={() => setLekhaModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'কোন ঘরে লিখবেন?' : 'Select Room'}
              </label>
              <select
                value={postRoomId}
                onChange={(e) => setPostRoomId(e.target.value)}
                className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
              >
                {bookRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.emoji} {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'টাইটেল / শিরোনাম' : 'Title'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'লেখার শিরোনাম লিখুন...' : 'Enter title...'}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'লেখকের নাম' : 'Author Name'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={postAuthorName}
                  onChange={(e) => setPostAuthorName(e.target.value)}
                  placeholder={lang === 'bn' ? 'লেখকের নাম...' : 'Author name...'}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'পুরো লেখা' : 'Full Writing'}
              </label>
              <textarea
                rows={8}
                required
                maxLength={20000}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'এখানে পুরো গল্প, গজল, গান, কবিতা বা ধাঁধা লিখুন...'
                    : 'Write the full story, poem, song, or puzzle...'
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm leading-relaxed text-slate-900 dark:text-white"
              />
            </div>

            {/* Optional Image Upload */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#006A4E]" />
                  <span>{lang === 'bn' ? 'ছবি যোগ করুন (ঐচ্ছিক)' : 'Add Image (Optional)'}</span>
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>

                {postImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPostImageDataUrl('')}
                    className="text-xs font-semibold text-rose-600"
                  >
                    {lang === 'bn' ? 'ছবি সরান' : 'Remove image'}
                  </button>
                )}
              </div>

              {postImageDataUrl && (
                <img
                  src={postImageDataUrl}
                  alt="Preview"
                  className="w-full max-h-48 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLekhaModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={bookBusy}
                className="min-h-[44px] px-5 rounded-xl bg-[#006A4E] hover:bg-[#005840] text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                {editingPostId
                  ? lang === 'bn'
                    ? 'আপডেট প্রকাশ করুন'
                    : 'Update & Publish'
                  : lang === 'bn'
                    ? 'Publish / প্রকাশ করুন'
                    : 'Publish'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: + নতুন ঘর যোগ করুন (Add New Book Room) */}
      {roomModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'নতুন ঘর যোগ করুন' : 'Add New Book Room'}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'ঘরের নাম' : 'Room Name'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: হাদিস, উপদেশ বাণী, জোকস' : 'e.g. Quotes, Advice'}
                className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {lang === 'bn' ? 'ইমোজি আইকন বাছুন' : 'Choose Emoji Icon'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ROOM_EMOJI_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewRoomEmoji(em)}
                    className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border ${
                      newRoomEmoji === em
                        ? 'border-[#006A4E] bg-[#006A4E]/10'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {lang === 'bn' ? 'বৃত্তের রঙ' : 'Circle Color'}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {ROOM_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setNewRoomColor(c.key)}
                    className={`min-h-[36px] rounded-xl text-xs font-semibold border px-2 ${
                      newRoomColor === c.key
                        ? 'border-[#006A4E] bg-[#006A4E]/10 text-[#006A4E] dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {lang === 'bn' ? c.labelBn : c.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={bookBusy}
                className="min-h-[44px] px-5 rounded-xl bg-[#006A4E] text-white text-xs font-bold disabled:opacity-60"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: সিস্টেম তথ্য পিন পরিবর্তন */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(newSysPin)) {
                setSysPinErr(
                  lang === 'bn' ? 'অবশ্যই ৪ সংখ্যার নম্বর দিন' : 'Enter exactly 4 digits'
                );
                return;
              }
              const ok = updateSystemPin(newSysPin);
              if (ok) {
                setSysPinErr('');
                setSysPinMsg(
                  lang === 'bn'
                    ? 'সিস্টেম তথ্য পিন পরিবর্তন হয়েছে!'
                    : 'System Info PIN updated!'
                );
                setNewSysPin('');
                setTimeout(() => {
                  setSysPinMsg('');
                  setPinModalOpen(false);
                }, 1400);
              }
            }}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সিস্টেম তথ্য পিন পরিবর্তন' : 'Change System Info PIN'}
              </h3>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'সেটিংস পেজের "সিস্টেম তথ্য" খুলতে ৪ সংখ্যার নতুন পিন সেট করুন।'
                : 'Set a new 4-digit PIN to unlock System Information in Settings.'}
            </p>

            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={4}
              value={newSysPin}
              onChange={(e) => {
                setSysPinErr('');
                setNewSysPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder={lang === 'bn' ? 'নতুন ৪ সংখ্যার পিন লিখুন' : 'New 4-digit PIN'}
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base font-mono tracking-[0.4em] text-slate-900 dark:text-white"
            />

            {sysPinErr && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{sysPinErr}</p>
            )}
            {sysPinMsg && (
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{sysPinMsg}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={newSysPin.length !== 4}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold disabled:opacity-50"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
