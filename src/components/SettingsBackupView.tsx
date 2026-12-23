import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { APP_VERSION } from '../firebase';
import { TEXT } from '../i18n';
import { ColorfulField } from './ColorfulField';
import { KeyboardSafeModal } from './KeyboardSafeModal';
import { PWAInstallButton } from './PWAInstallButton';

export function SettingsBackupView() {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    authUser,
    bundle,
    signUpWithEmail,
    signInWithEmail,
    signOutAccount,
    exportLocalBackupJson,
    importLocalBackupJson,
    setSubPage,
    hasSystemPin,
    setupSystemPin,
    verifySystemPin,
  } = useApp();
  const t = TEXT[lang];

  // Email/Password Auth form state
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authStatus, setAuthStatus] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  // Hidden System Info PIN Gate state
  const [sysPinModalOpen, setSysPinModalOpen] = useState(false);
  const [sysPinAttempt, setSysPinAttempt] = useState('');
  const [sysPinError, setSysPinError] = useState('');

  const handleSwitchAuthMode = (mode: 'register' | 'login') => {
    setAuthMode(mode);
    setAuthError('');
    setAuthStatus('');
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthStatus('');

    const cleanEmail = email.trim();
    const cleanName = fullName.trim();

    if (authMode === 'register' && !cleanName) {
      setAuthError(lang === 'bn' ? 'আপনার নাম লিখুন' : 'Please enter your name');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError(lang === 'bn' ? 'সঠিক জিমেইল ঠিকানা লিখুন' : 'Please enter a valid Gmail address');
      return;
    }

    setBusy(true);
    try {
      if (authMode === 'register') {
        await signUpWithEmail(cleanEmail, password, cleanName);
        setPassword('');
        setAuthStatus(
          lang === 'bn'
            ? 'রেজিস্ট্রেশন সফল হয়েছে! আপনার ক্লাউড সিঙ্ক এখন চালু।'
            : 'Registration successful! Cloud sync is now active.'
        );
      } else {
        await signInWithEmail(cleanEmail, password);
        setPassword('');
        setAuthStatus(
          lang === 'bn'
            ? 'সফলভাবে লগইন হয়েছে! আপনার হিসাব সিঙ্ক হচ্ছে।'
            : 'Signed in successfully! Syncing your data.'
        );
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      const msg = err instanceof Error ? err.message : String(err);
      if (
        code === 'auth/email-already-in-use' ||
        msg.includes('email-already-in-use')
      ) {
        setAuthError(
          lang === 'bn'
            ? 'এই জিমেইল দিয়ে আগেই অ্যাকাউন্ট আছে, লগইন করুন'
            : 'An account with this Gmail already exists. Please login.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-login-credentials' ||
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setAuthError(
          lang === 'bn' ? 'ভুল জিমেইল বা পাসওয়ার্ড' : 'Invalid Gmail or password'
        );
      } else if (code === 'auth/weak-password' || msg.includes('weak-password')) {
        setAuthError(
          lang === 'bn'
            ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন'
            : 'Password must be at least 6 characters'
        );
      } else if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
        setAuthError(
          lang === 'bn' ? 'ভুল জিমেইল বা পাসওয়ার্ড' : 'Invalid Gmail or password'
        );
      } else if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setAuthError(
          lang === 'bn'
            ? 'ইমেইল ও পাসওয়ার্ড লগইন সেবা চালু করতে Firebase Console > Authentication > Sign-in method থেকে Email/Password চালু করুন।'
            : 'Please enable Email/Password sign-in in Firebase Console > Authentication > Sign-in method.'
        );
      } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
        setAuthError(
          lang === 'bn'
            ? 'ইন্টারনেট সংযোগ নেই। নেট চালু করে আবার চেষ্টা করুন।'
            : 'No internet connection. Please try again online.'
        );
      } else {
        setAuthError(
          authMode === 'login'
            ? lang === 'bn'
              ? 'ভুল জিমেইল বা পাসওয়ার্ড'
              : 'Invalid Gmail or password'
            : msg
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    setAuthStatus('');
    setBusy(true);
    try {
      await signOutAccount();
      setEmail('');
      setPassword('');
      setFullName('');
      setAuthStatus(
        lang === 'bn' ? 'সফলভাবে লগআউট হয়েছে।' : 'Signed out successfully.'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Logout failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const json = exportLocalBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Worker_Hisab_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importLocalBackupJson(text);
      setAuthStatus(
        lang === 'bn' ? 'ব্যাকআপ ফাইল থেকে হিসাব সফলভাবে রিস্টোর হয়েছে!' : 'Backup restored successfully!'
      );
    } catch {
      setAuthError(lang === 'bn' ? 'সঠিক ব্যাকআপ ফাইল নয়।' : 'Invalid backup file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-8 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.settings}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Version {APP_VERSION}</p>
        </div>
      </div>

      {/* Section: App Preferences & Security */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {lang === 'bn' ? 'ভাষা ও থিম' : 'Language & Theme'}
          </h3>
        </div>

        <div className="space-y-2.5">
          {/* Language Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 flex items-center justify-center text-2xl leading-none shrink-0"
              >
                🌐
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-slate-900 dark:text-white">
                  {t.language}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn' ? 'বর্তমানে বাংলা চালু আছে' : 'Currently using English'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl ml-auto">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold ${
                  lang === 'bn'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold ${
                  lang === 'en'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Theme Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-12 h-12 rounded-full bg-yellow-100 dark:bg-yellow-950/60 border border-yellow-200/80 dark:border-yellow-800/60 flex items-center justify-center text-2xl leading-none shrink-0"
              >
                {theme === 'dark' ? '🌙' : '☀️'}
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'ডার্ক / লাইট থিম' : 'Appearance Mode'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {theme === 'dark'
                    ? lang === 'bn'
                      ? 'ডার্ক মোড চালু'
                      : 'Dark mode active'
                    : lang === 'bn'
                      ? 'লাইট মোড চালু'
                      : 'Light mode active'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white shrink-0"
            >
              <span>
                {theme === 'dark'
                  ? lang === 'bn'
                    ? 'লাইট করুন'
                    : 'Switch Light'
                  : lang === 'bn'
                    ? 'ডার্ক করুন'
                    : 'Switch Dark'}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Section: Cloud Backup & Mobile App */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {lang === 'bn' ? 'ব্যাকআপ ও অ্যাকাউন্ট রিকভারি' : 'Backup & Account Recovery'}
          </h3>
        </div>

        {/* Gmail / Cloud Backup & Recovery */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-full bg-sky-100 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex items-center justify-center text-2xl leading-none shrink-0"
            >
              ☁️
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'জিমেইল ও পাসওয়ার্ড ব্যাকআপ (অ্যাকাউন্ট রিকভারি)'
                  : 'Gmail & Cloud Backup (Account Recovery)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                {lang === 'bn'
                  ? 'মোবাইল হারিয়ে গেলে বা অ্যাপ ডিলিট হয়ে গেলেও আপনার কোনো হিসাব মুছবে না। জিমেইল যুক্ত করে রাখলে নতুন মোবাইলে একই জিমেইল দিলে সব হিসাব ফিরে পাবেন।'
                  : 'Keep all your data safely backed up to the cloud. Sign in on any new phone with the same Gmail to restore everything.'}
              </p>
            </div>
          </div>

          {authUser ? (
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/80 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'নাম ও জিমেইল' : 'Name & Gmail'}
                  </div>
                  <div className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                    {authUser.displayName || bundle.profile.name || (lang === 'bn' ? 'ব্যবহারকারী' : 'User')}
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 break-all">
                    {authUser.email}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ক্লাউড সিঙ্ক চালু' : 'Cloud Sync Active'}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-4 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                <span>{lang === 'bn' ? 'লগআউট করুন' : 'Logout'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 2 Clear Tabs: [রেজিস্ট্রেশন] [লগইন] */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleSwitchAuthMode('register')}
                  className={`min-h-[42px] px-3 rounded-lg text-sm font-bold transition-colors ${
                    authMode === 'register'
                      ? 'bg-[#006A4E] text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {lang === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchAuthMode('login')}
                  className={`min-h-[42px] px-3 rounded-lg text-sm font-bold transition-colors ${
                    authMode === 'login'
                      ? 'bg-[#006A4E] text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {lang === 'bn' ? 'লগইন' : 'Login'}
                </button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {lang === 'bn' ? 'নাম' : 'Name'}
                    </label>
                    <ColorfulField emoji="👤" color="emerald">
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={lang === 'bn' ? 'আপনার নাম লিখুন' : 'Enter your name'}
                        className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                      />
                    </ColorfulField>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'জিমেইল' : 'Gmail'}
                  </label>
                  <ColorfulField emoji="📧" color="teal">
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                    />
                  </ColorfulField>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                  </label>
                  <ColorfulField emoji="🔑" color="purple">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'পাসওয়ার্ড লিখুন (কমপক্ষে ৬ অক্ষর)'
                          : 'Enter password (min 6 chars)'
                      }
                      className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="shrink-0 p-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </ColorfulField>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[48px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] active:scale-[0.99] text-white text-sm font-extrabold transition-all disabled:opacity-60"
                >
                  {busy
                    ? lang === 'bn'
                      ? 'অপেক্ষা করুন...'
                      : 'Please wait...'
                    : authMode === 'register'
                      ? lang === 'bn'
                        ? 'রেজিস্ট্রেশন করুন'
                        : 'Register'
                      : lang === 'bn'
                        ? 'লগইন করুন'
                        : 'Login'}
                </button>
              </form>
            </div>
          )}

          {authStatus && (
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {authStatus}
            </p>
          )}
          {authError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{authError}</p>
          )}

          {/* Offline Portable JSON Backup Export/Import */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadJsonBackup}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'bn' ? 'অফলাইন ব্যাকআপ ফাইল সেভ' : 'Export Backup File'}</span>
            </button>
            <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{lang === 'bn' ? 'ব্যাকআপ ফাইল রিস্টোর' : 'Restore Backup File'}</span>
              <input type="file" accept=".json" onChange={handleRestoreJsonBackup} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* PWA Install Card */}
      <PWAInstallButton />

      {/* System Information (Discreet PIN-gated entry at the very bottom) */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => {
            setSysPinAttempt('');
            setSysPinError('');
            setSysPinModalOpen(true);
          }}
          className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between gap-3.5 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              aria-hidden="true"
              className="w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-center text-xl leading-none shrink-0"
            >
              ℹ️
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সিস্টেম তথ্য' : 'System Information'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {lang === 'bn'
                  ? `অ্যাপ সংস্করণ ${APP_VERSION} ও কারিগরি তথ্য`
                  : `App version ${APP_VERSION} & technical info`}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* System Information PIN Modal */}
      <KeyboardSafeModal open={sysPinModalOpen} maxWidthClass="sm:max-w-sm" backdropClassName="bg-black/50">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!hasSystemPin) {
              if (!/^\d{4}$/.test(sysPinAttempt)) {
                setSysPinError(
                  lang === 'bn' ? 'অবশ্যই ৪ সংখ্যার নম্বর দিন' : 'Enter exactly 4 digits'
                );
                return;
              }
              if (setupSystemPin(sysPinAttempt)) {
                setSysPinModalOpen(false);
                setSysPinAttempt('');
                setSysPinError('');
                setSubPage('admin');
              }
              return;
            }
            if (verifySystemPin(sysPinAttempt)) {
              setSysPinModalOpen(false);
              setSysPinAttempt('');
              setSysPinError('');
              setSubPage('admin');
            } else {
              setSysPinError(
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
                className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-base shrink-0"
              >
                ℹ️
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {!hasSystemPin
                    ? lang === 'bn'
                      ? 'নতুন ৪ সংখ্যার পিন দিন'
                      : 'Set New 4-Digit PIN'
                    : lang === 'bn'
                      ? 'সিস্টেম তথ্য'
                      : 'System Information'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {!hasSystemPin
                    ? lang === 'bn'
                      ? 'ভবিষ্যতে প্রবেশ করতে আপনার পছন্দমত ৪ সংখ্যার পিন সেট করুন'
                      : 'Choose your own 4-digit PIN for future access'
                    : lang === 'bn'
                      ? 'প্রবেশ করতে আপনার ৪ সংখ্যার পিন দিন'
                      : 'Enter your 4-digit PIN to continue'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSysPinModalOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <ColorfulField emoji="🔢" color="indigo">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={4}
              value={sysPinAttempt}
              onChange={(e) => {
                setSysPinError('');
                setSysPinAttempt(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder={
                !hasSystemPin
                  ? lang === 'bn'
                    ? 'নতুন ৪ সংখ্যার পিন দিন'
                    : 'Enter new 4-digit PIN'
                  : lang === 'bn'
                    ? '৪ সংখ্যার পিন লিখুন'
                    : 'Enter 4-digit PIN'
              }
              className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-mono tracking-[0.4em] text-slate-900 dark:text-white"
            />
          </ColorfulField>

          {sysPinError && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{sysPinError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setSysPinModalOpen(false)}
              className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={sysPinAttempt.length !== 4}
              className="min-h-[38px] px-4 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold disabled:opacity-50"
            >
              {!hasSystemPin
                ? lang === 'bn'
                  ? 'পিন সেট করে প্রবেশ করুন'
                  : 'Set PIN & Continue'
                : lang === 'bn'
                  ? 'প্রবেশ করুন'
                  : 'Continue'}
            </button>
          </div>
        </form>
      </KeyboardSafeModal>
    </div>
  );
}
