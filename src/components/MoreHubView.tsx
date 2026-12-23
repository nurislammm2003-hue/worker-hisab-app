import { CheckCircle2, ChevronRight, Download, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';
import { ColorfulField } from './ColorfulField';
import { KeyboardSafeModal } from './KeyboardSafeModal';

export function MoreHubView() {
  const {
    lang,
    bundle,
    unreadNoticesCount,
    setSubPage,
    setActiveTab,
    setCalculatorOpen,
    activeCustomFeatures,
    setSelectedCustomFeature,
    exportLocalBackupJson,
    importLocalBackupJson,
    resetUserData,
    verifySystemPin,
  } = useApp();
  const t = TEXT[lang];
  const moreCustomFeatures = activeCustomFeatures.filter((f) => f.placement === 'more');

  const [manualBackupModalOpen, setManualBackupModalOpen] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const [backupError, setBackupError] = useState('');

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState('');

  const [loginPinModalOpen, setLoginPinModalOpen] = useState(false);
  const [loginPinAttempt, setLoginPinAttempt] = useState('');
  const [loginPinError, setLoginPinError] = useState('');

  const handleDownloadJsonBackup = () => {
    const json = exportLocalBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Worker_Hisab_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupError('');
    setBackupStatus(
      lang === 'bn' ? 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে!' : 'Backup file downloaded!'
    );
  };

  const handleRestoreJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importLocalBackupJson(text);
      setBackupError('');
      setBackupStatus(
        lang === 'bn'
          ? 'ব্যাকআপ ফাইল থেকে সব হিসাব রিস্টোর হয়েছে!'
          : 'Backup restored successfully!'
      );
    } catch {
      setBackupStatus('');
      setBackupError(lang === 'bn' ? 'সঠিক ব্যাকআপ ফাইল নয়।' : 'Invalid backup file.');
    }
    e.target.value = '';
  };

  const handleConfirmReset = async () => {
    setResetBusy(true);
    try {
      await resetUserData();
      setResetModalOpen(false);
      setResetDoneMsg(
        lang === 'bn'
          ? 'সব হিসাব পরিষ্কার করে নতুনভাবে শুরু করা হয়েছে!'
          : 'All entries have been reset cleanly!'
      );
      setTimeout(() => setResetDoneMsg(''), 3500);
    } finally {
      setResetBusy(false);
    }
  };

  const groups: {
    heading: string;
    items: {
      id: string;
      onClick: () => void;
      label: string;
      desc: string;
      emoji: string;
      cardClass: string;
      circleClass: string;
      badge?: number;
    }[];
  }[] = [
    {
      heading: lang === 'bn' ? 'হিসাব, সেটিংস ও এক্সপোর্ট' : 'Salary, Tools & Export',
      items: [
        {
          id: 'calculator',
          onClick: () => setCalculatorOpen(true),
          label: lang === 'bn' ? 'ক্যালকুলেটর' : 'Calculator',
          desc:
            lang === 'bn'
              ? 'দ্রুত যোগ, বিয়োগ, গুণ, ভাগ ও শতকরা হিসাব'
              : 'Quick arithmetic and percentage calculations',
          emoji: '🧮',
          cardClass:
            'bg-purple-50/80 dark:bg-purple-950/35 border-purple-200 dark:border-purple-800/70 hover:border-purple-400',
          circleClass:
            'bg-purple-100 dark:bg-purple-900/70 border border-purple-200 dark:border-purple-700',
        },
        {
          id: 'salary_settings',
          onClick: () => setSubPage('salary_settings'),
          label: lang === 'bn' ? 'বেতন সেটিংস' : t.salarySettings,
          desc:
            lang === 'bn'
              ? 'মূল বেতন, ওটি রেট, নাইট, টিফিন ও বোনাস'
              : 'Basic, OT rate, bills & bonuses',
          emoji: '⚙️',
          cardClass:
            'bg-blue-50/80 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70 hover:border-blue-400',
          circleClass:
            'bg-blue-100 dark:bg-blue-900/70 border border-blue-200 dark:border-blue-700',
        },
        {
          id: 'expense_categories',
          onClick: () => {
            setSubPage(null);
            setActiveTab('expenses');
          },
          label: lang === 'bn' ? 'খরচের ক্যাটাগরি' : 'Expense Categories',
          desc:
            lang === 'bn'
              ? 'বাজার, বাসা ভাড়া, যাতায়াত, দোকান বাকি ও ঋণ'
              : 'Food, rent, transport, shop dues & loans',
          emoji: '📂',
          cardClass:
            'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 hover:border-amber-400',
          circleClass:
            'bg-amber-100 dark:bg-amber-900/70 border border-amber-200 dark:border-amber-700',
        },
        {
          id: 'export_pdf',
          onClick: () => setSubPage('pdf_ledger'),
          label: lang === 'bn' ? 'এক্সপোর্ট (PDF রিপোর্ট)' : 'Export (PDF Statement)',
          desc:
            lang === 'bn'
              ? 'সুন্দর PDF বেতন বিবরণী প্রিন্ট ও শেয়ার'
              : 'Printable A4 salary statement & share',
          emoji: '📤',
          cardClass:
            'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400',
          circleClass:
            'bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700',
        },
      ],
    },
    {
      heading: lang === 'bn' ? 'অ্যাকাউন্ট ও ব্যাকআপ' : 'Account & Backup',
      items: [
        {
          id: 'login',
          onClick: () => {
            setLoginPinAttempt('');
            setLoginPinError('');
            setLoginPinModalOpen(true);
          },
          label: lang === 'bn' ? 'লগইন' : 'Login',
          desc: '',
          emoji: '🔐',
          cardClass:
            'bg-sky-50/80 dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/70 hover:border-sky-400',
          circleClass:
            'bg-sky-100 dark:bg-sky-900/70 border border-sky-200 dark:border-sky-700',
        },
        {
          id: 'profile',
          onClick: () => setSubPage('profile'),
          label: lang === 'bn' ? 'প্রোফাইল' : t.profile,
          desc:
            lang === 'bn'
              ? 'নাম, পদবি, কোম্পানি, আইডি ও ফোন নাম্বার'
              : 'Name, designation, company & phone number',
          emoji: '👤',
          cardClass:
            'bg-pink-50/80 dark:bg-pink-950/35 border-pink-200 dark:border-pink-800/70 hover:border-pink-400',
          circleClass:
            'bg-pink-100 dark:bg-pink-900/70 border border-pink-200 dark:border-pink-700',
        },
        {
          id: 'auto_backup',
          onClick: () => setSubPage('settings'),
          label: lang === 'bn' ? 'অটোমেটিক ব্যাকআপ' : 'Automatic Backup',
          desc:
            lang === 'bn'
              ? 'ক্লাউড সিঙ্ক চালু রেখে নিরাপদে হিসাব সংরক্ষণ'
              : 'Keep data synced safely to your cloud account',
          emoji: '☁️',
          cardClass:
            'bg-teal-50/80 dark:bg-teal-950/35 border-teal-200 dark:border-teal-800/70 hover:border-teal-400',
          circleClass:
            'bg-teal-100 dark:bg-teal-900/70 border border-teal-200 dark:border-teal-700',
        },
        {
          id: 'manual_backup',
          onClick: () => {
            setBackupStatus('');
            setBackupError('');
            setManualBackupModalOpen(true);
          },
          label: lang === 'bn' ? 'ম্যানুয়াল ব্যাকআপ' : 'Manual Backup',
          desc:
            lang === 'bn'
              ? 'ফোনে ব্যাকআপ ফাইল সেভ ও রিস্টোর করুন'
              : 'Export or restore local JSON backup file',
          emoji: '💾',
          cardClass:
            'bg-indigo-50/80 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-400',
          circleClass:
            'bg-indigo-100 dark:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-700',
        },
        {
          id: 'data_reset',
          onClick: () => setResetModalOpen(true),
          label: lang === 'bn' ? 'ডেটা রিসেট' : 'Data Reset',
          desc:
            lang === 'bn'
              ? 'পুরানো সব হিসাব মুছে নতুনভাবে শুরু করুন'
              : 'Clear all saved entries and start fresh',
          emoji: '🗑️',
          cardClass:
            'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70 hover:border-rose-400',
          circleClass:
            'bg-rose-100 dark:bg-rose-900/70 border border-rose-200 dark:border-rose-700',
        },
      ],
    },
    {
      heading: lang === 'bn' ? 'ডায়েরি, ফাইল ও আইন' : 'Notes, Files & Worker Rights',
      items: [
        {
          id: 'ai_chat',
          onClick: () => {
            setSubPage(null);
            setActiveTab('ai_chat');
          },
          label: t.aiChatMoreTitle,
          desc: t.aiChatMoreDesc,
          emoji: '🤖',
          cardClass:
            'bg-teal-50/80 dark:bg-teal-950/35 border-teal-200 dark:border-teal-800/70 hover:border-teal-400',
          circleClass:
            'bg-teal-100 dark:bg-teal-900/70 border border-teal-200 dark:border-teal-700',
        },
        {
          id: 'books',
          onClick: () => {
            setSubPage(null);
            setActiveTab('books');
          },
          label: t.books,
          desc: t.booksDesc,
          emoji: '📚',
          cardClass:
            'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400',
          circleClass:
            'bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700',
        },
        {
          id: 'notebook',
          onClick: () => setSubPage('notebook'),
          label: t.notebook,
          desc:
            lang === 'bn'
              ? 'ব্যক্তিগত নোট ও জরুরি লেখা সংরক্ষণ'
              : 'Personal lined notebook',
          emoji: '📓',
          cardClass:
            'bg-purple-50/80 dark:bg-purple-950/35 border-purple-200 dark:border-purple-800/70 hover:border-purple-400',
          circleClass:
            'bg-purple-100 dark:bg-purple-900/70 border border-purple-200 dark:border-purple-700',
        },
        {
          id: 'files',
          onClick: () => setSubPage('files'),
          label: t.filesVault,
          desc:
            lang === 'bn'
              ? 'ছবি, ভিডিও এবং ডকুমেন্ট রাখুন'
              : 'Store photos, videos & documents',
          emoji: '📸',
          cardClass:
            'bg-orange-50/80 dark:bg-orange-950/35 border-orange-200 dark:border-orange-800/70 hover:border-orange-400',
          circleClass:
            'bg-orange-100 dark:bg-orange-900/70 border border-orange-200 dark:border-orange-700',
        },
        {
          id: 'labor_law',
          onClick: () => setSubPage('labor_law'),
          label: t.laborLaw,
          desc:
            lang === 'bn'
              ? 'রিজাইন, অভিযোগ, ছুটি ও শ্রম আইন'
              : 'Resignation, complaints, leave & labor law',
          emoji: '⚖️',
          cardClass:
            'bg-indigo-50/80 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-400',
          circleClass:
            'bg-indigo-100 dark:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-700',
        },
      ],
    },
    {
      heading: lang === 'bn' ? 'নোটিশ, সেটিংস ও সহায়তা' : 'Notices, Settings & Support',
      items: [
        {
          id: 'notices',
          onClick: () => setSubPage('notices'),
          label: t.notices,
          desc:
            lang === 'bn'
              ? 'নতুন নোটিশ ও অ্যাপ আপডেট'
              : 'Latest announcements and app updates',
          emoji: '🔔',
          cardClass:
            'bg-yellow-50/80 dark:bg-yellow-950/35 border-yellow-200 dark:border-yellow-800/70 hover:border-yellow-400',
          circleClass:
            'bg-yellow-100 dark:bg-yellow-900/70 border border-yellow-200 dark:border-yellow-700',
          badge: unreadNoticesCount,
        },
        {
          id: 'support',
          onClick: () => setSubPage('support'),
          label: t.support,
          desc:
            lang === 'bn'
              ? 'সরাসরি মেসেজ ও হোয়াটসঅ্যাপ সহায়তা'
              : 'Direct support chat & WhatsApp',
          emoji: '💬',
          cardClass:
            'bg-blue-50/80 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70 hover:border-blue-400',
          circleClass:
            'bg-blue-100 dark:bg-blue-900/70 border border-blue-200 dark:border-blue-700',
        },
        {
          id: 'settings',
          onClick: () => setSubPage('settings'),
          label: t.settings,
          desc:
            lang === 'bn'
              ? 'ভাষা, ডার্ক থিম ও ব্যাকআপ'
              : 'Language, dark theme & backup',
          emoji: '🛠️',
          cardClass:
            'bg-sky-50/80 dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/70 hover:border-sky-400',
          circleClass:
            'bg-sky-100 dark:bg-sky-900/70 border border-sky-200 dark:border-sky-700',
        },
        {
          id: 'creator',
          onClick: () => setSubPage('creator'),
          label: t.creator,
          desc:
            lang === 'bn'
              ? 'নূর ইসলাম — নির্মাতা ও উদ্যোক্তা'
              : 'Nur Islam — Creator & Entrepreneur',
          emoji: '🤝',
          cardClass:
            'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70 hover:border-rose-400',
          circleClass:
            'bg-rose-100 dark:bg-rose-900/70 border border-rose-200 dark:border-rose-700',
        },
      ],
    },
    ...(moreCustomFeatures.length > 0
      ? [
          {
            heading: lang === 'bn' ? 'অতিরিক্ত ফিচারসমূহ' : 'New Features',
            items: moreCustomFeatures.map((cf) => ({
              id: `cf_${cf.id}`,
              onClick: () => setSelectedCustomFeature(cf),
              label: cf.name,
              desc: cf.description,
              emoji: cf.emoji,
              cardClass:
                'bg-teal-50/80 dark:bg-teal-950/35 border-teal-200 dark:border-teal-800/70 hover:border-teal-400',
              circleClass:
                'bg-teal-100 dark:bg-teal-900/70 border border-teal-200 dark:border-teal-700',
            })),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Compact Profile Header */}
      <button
        type="button"
        onClick={() => setSubPage('profile')}
        className="w-full rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/35 border-[1.5px] border-emerald-200 dark:border-emerald-800/70 p-4 flex items-center justify-between gap-4 text-left hover:border-emerald-400 transition-colors"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {bundle.profile.photoDataUrl ? (
            <img
              src={bundle.profile.photoDataUrl}
              alt={bundle.profile.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-emerald-300 dark:border-emerald-700 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#006A4E] text-white flex items-center justify-center text-lg font-bold shrink-0">
              {(bundle.profile.name || 'W').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {bundle.profile.name || 'Worker'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
              {bundle.profile.companyName ||
                (lang === 'bn' ? 'প্রোফাইল সম্পূর্ণ করুন' : 'Complete your profile')}
              {bundle.profile.workerId ? ` · ID: ${bundle.profile.workerId}` : ''}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
      </button>

      {resetDoneMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{resetDoneMsg}</span>
        </div>
      )}

      {/* Navigation Groups — Separate Soft Colorful Matte Cards with Left Circular Emojis */}
      {groups.map((grp) => (
        <div key={grp.heading} className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight">
              {grp.heading}
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {grp.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`w-full rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3.5 text-left transition-colors ${item.cardClass}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    aria-hidden="true"
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-xl leading-none shrink-0 ${item.circleClass}`}
                  >
                    {item.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2 leading-snug">
                      <span className="truncate">{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span className="text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                          · {item.badge} {lang === 'bn' ? 'নতুন' : 'new'}
                        </span>
                      ) : null}
                    </div>
                    {item.desc && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {item.desc}
                      </div>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Manual Backup Modal */}
      <KeyboardSafeModal open={manualBackupModalOpen} maxWidthClass="sm:max-w-md" backdropClassName="bg-black/50">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-base">
                💾
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ম্যানুয়াল ব্যাকআপ' : 'Manual Backup'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setManualBackupModalOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? 'আপনার সব বেতন, ওভারটাইম, খরচ, বাকি, ঋণ ও নোটের একটি নিরাপদ ব্যাকআপ ফাইল ফোনে সেভ রাখুন অথবা আগের ফাইল থেকে ফিরিয়ে আনুন।'
              : 'Save a portable backup file of all your records or restore from a saved file.'}
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleDownloadJsonBackup}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-xs font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'bn' ? 'ব্যাকআপ ফাইল ডাউনলোড করুন' : 'Download Backup File'}</span>
            </button>

            <label className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{lang === 'bn' ? 'ব্যাকআপ ফাইল রিস্টোর করুন' : 'Restore Backup File'}</span>
              <input type="file" accept=".json" onChange={handleRestoreJsonBackup} className="hidden" />
            </label>
          </div>

          {backupStatus && (
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{backupStatus}</p>
          )}
          {backupError && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{backupError}</p>
          )}
        </div>
      </KeyboardSafeModal>

      {/* Data Reset Confirmation Modal */}
      <KeyboardSafeModal open={resetModalOpen} maxWidthClass="sm:max-w-md" backdropClassName="bg-black/50">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-base">
                🗑️
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ডেটা রিসেট নিশ্চিত করুন' : 'Confirm Data Reset'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? 'সতর্কতা: ডেটা রিসেট করলে আপনার সব ওভারটাইম, খরচ, দোকান বাকি, ঋণ ও নোট মুছে যাবে। আপনি কি নিশ্চিত?'
              : 'Warning: Resetting will clear all saved work logs, expenses, shop dues, loans, and notes. Continue?'}
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={resetBusy}
              onClick={handleConfirmReset}
              className="min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {resetBusy
                ? lang === 'bn'
                  ? 'রিসেট হচ্ছে...'
                  : 'Resetting...'
                : lang === 'bn'
                  ? 'হ্যাঁ, রিসেট করুন'
                  : 'Yes, Reset'}
            </button>
          </div>
        </div>
      </KeyboardSafeModal>

      {/* 4-Digit PIN Modal for Login */}
      <KeyboardSafeModal open={loginPinModalOpen} maxWidthClass="sm:max-w-sm" backdropClassName="bg-black/50">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (verifySystemPin(loginPinAttempt)) {
              setLoginPinModalOpen(false);
              setLoginPinAttempt('');
              setLoginPinError('');
              setSubPage('admin');
            } else {
              setLoginPinError(
                lang === 'bn' ? 'পিন সঠিক হয়নি! সঠিক পিন দিন।' : 'Incorrect PIN!'
              );
            }
          }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-base shrink-0"
              >
                🔐
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? '৪ সংখ্যার পিন দিন' : 'Enter 4-Digit PIN'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'প্রবেশ করতে ৪ সংখ্যার পিন কোড দিন'
                    : 'Enter 4-digit PIN to continue'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLoginPinModalOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <ColorfulField emoji="🔢" color="blue">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={4}
              value={loginPinAttempt}
              onChange={(e) => {
                setLoginPinError('');
                setLoginPinAttempt(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder={lang === 'bn' ? '৪ সংখ্যার পিন লিখুন' : 'Enter 4-digit PIN'}
              className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-mono tracking-[0.4em] text-slate-900 dark:text-white"
            />
          </ColorfulField>

          {loginPinError && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{loginPinError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setLoginPinModalOpen(false)}
              className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loginPinAttempt.length !== 4}
              className="min-h-[38px] px-4 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold disabled:opacity-50"
            >
              {lang === 'bn' ? 'প্রবেশ করুন' : 'Continue'}
            </button>
          </div>
        </form>
      </KeyboardSafeModal>
    </div>
  );
}
