import {
  Ban,
  Bell,
  Calculator,
  CheckCircle2,
  Home,
  LayoutGrid,
  RefreshCw,
  Wallet,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminPanelView } from './components/AdminPanelView';
import { AiChatView } from './components/AiChatView';
import { BooksView } from './components/BooksView';
import { CreatorPageView } from './components/CreatorPageView';
import { CustomFeatureModal } from './components/CustomFeatureModal';
import { ExpensesView } from './components/ExpensesView';
import { FilesVaultView } from './components/FilesVaultView';
import { FloatingCalculator } from './components/FloatingCalculator';
import { HisabView } from './components/HisabView';
import { HomeView } from './components/HomeView';
import { LaborLawView } from './components/LaborLawView';
import { MoreHubView } from './components/MoreHubView';
import { NotebookView } from './components/NotebookView';
import { NoticesView } from './components/NoticesView';
import { PdfLedgerView } from './components/PdfLedgerView';
import { ProfileView } from './components/ProfileView';
import { SalarySettingsView } from './components/SalarySettingsView';
import { SettingsBackupView } from './components/SettingsBackupView';
import { SupportChatView } from './components/SupportChatView';
import { AppProvider, useApp } from './context/AppContext';
import { useKeyboardViewport } from './hooks/useKeyboardViewport';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TEXT } from './i18n';
import { TabId } from './types';

function AppShell() {
  const {
    lang,
    setLang,
    activeTab,
    setActiveTab,
    subPage,
    setSubPage,
    bundle,
    isAdmin,
    impersonatedUserId,
    exitSupportMode,
    unreadNoticesCount,
    updateAvailable,
    appConfig,
    applyAppUpdate,
    activeCustomFeatures,
    selectedCustomFeature,
    setSelectedCustomFeature,
    calculatorOpen,
    setCalculatorOpen,
    systemUnlocked,
    adminSessionVerified,
    trackedUsers,
  } = useApp();
  const impersonatedTracked = impersonatedUserId
    ? trackedUsers.find(
        (t) =>
          !t.mergedInto &&
          (t.deviceId === impersonatedUserId ||
            t.id === impersonatedUserId ||
            t.uid === impersonatedUserId)
      )
    : undefined;
  const isOnline = useOnlineStatus();
  const { isKeyboardOpen, isInputFocused } = useKeyboardViewport();
  const hideBottomBarForKeyboard = isKeyboardOpen && isInputFocused;
  const [showEntryFreeBanner, setShowEntryFreeBanner] = useState(true);
  const t = TEXT[lang];

  if (bundle.profile.isBlocked && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-slate-950 p-6">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-6 text-center space-y-3">
          <Ban className="w-12 h-12 text-rose-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t.blockedTitle}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.blockedBody}
          </p>
        </div>
      </div>
    );
  }

  const navItems: {
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    emoji?: string;
  }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'hisab', label: t.navHisab, icon: Calculator },
    { id: 'expenses', label: t.navExpenses, icon: Wallet },
    { id: 'books', label: t.navBooks, icon: LayoutGrid, emoji: '📚' },
    { id: 'ai_chat', label: t.navAiChat, icon: LayoutGrid, emoji: '🤖' },
    { id: 'more', label: t.navMore, icon: LayoutGrid },
  ];

  const bottomCustomFeatures = activeCustomFeatures.filter((f) => f.placement === 'bottom_nav');

  const handleSelectTab = (tab: TabId) => {
    setSelectedCustomFeature(null);
    setSubPage(null);
    setActiveTab(tab);
  };

  const renderContent = () => {
    if (subPage === 'salary_settings') return <SalarySettingsView />;
    if (subPage === 'pdf_ledger') return <PdfLedgerView />;
    if (subPage === 'notebook') return <NotebookView />;
    if (subPage === 'files') return <FilesVaultView />;
    if (subPage === 'profile') return <ProfileView />;
    if (subPage === 'labor_law') return <LaborLawView />;
    if (subPage === 'notices') return <NoticesView />;
    if (subPage === 'support') return <SupportChatView />;
    if (subPage === 'creator') return <CreatorPageView />;
    if (subPage === 'settings') return <SettingsBackupView />;
    if (subPage === 'admin_login') {
      return systemUnlocked ? <AdminLoginView /> : <SettingsBackupView />;
    }
    if (subPage === 'admin') {
      if (!systemUnlocked) return <SettingsBackupView />;
      return isAdmin && adminSessionVerified ? <AdminPanelView /> : <AdminLoginView />;
    }

    if (activeTab === 'home') return <HomeView />;
    if (activeTab === 'hisab') return <HisabView />;
    if (activeTab === 'expenses') return <ExpensesView />;
    if (activeTab === 'books') return <BooksView />;
    if (activeTab === 'ai_chat') return <AiChatView />;
    return <MoreHubView />;
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-5 justify-between">
        <div className="space-y-6">
          <div className="px-2">
            <h1 className="text-xl font-bold tracking-tight text-[#0F4C5C] dark:text-teal-300">
              Worker Hisab
            </h1>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = !subPage && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#0F4C5C] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.emoji ? (
                    <span aria-hidden="true" className="text-lg leading-none w-5 text-center shrink-0">
                      {item.emoji}
                    </span>
                  ) : (
                    <Icon className="w-5 h-5 shrink-0" />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            {bottomCustomFeatures.map((cf) => {
              const active = selectedCustomFeature?.id === cf.id;
              return (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setSelectedCustomFeature(cf)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#0F4C5C] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span aria-hidden="true" className="text-lg leading-none w-5 text-center shrink-0">
                    {cf.emoji}
                  </span>
                  <span className="truncate">{cf.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
            className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            {lang === 'bn' ? 'Switch to English' : 'বাংলা ভাষা চালু করুন'}
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Clean Top App Bar (3-zone contract, <=56px mobile sticky height) */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className="text-lg font-bold tracking-tight text-[#0F4C5C] dark:text-teal-300 whitespace-nowrap shrink-0 lg:hidden"
          >
            Worker Hisab
          </button>
          <span className="hidden lg:inline text-sm font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
            {t.tagline}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCalculatorOpen((v) => !v)}
              aria-label={lang === 'bn' ? 'ক্যালকুলেটর খুলুন' : 'Open Calculator'}
              title={lang === 'bn' ? 'ক্যালকুলেটর' : 'Calculator'}
              className="bg-white hover:bg-slate-50 border border-slate-300 dark:border-slate-600 text-slate-900 rounded-xl px-2 py-1 flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95 transition-transform"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                className="w-6 h-6 shrink-0"
                fill="none"
              >
                <rect x="2" y="1" width="32" height="34" rx="4" fill="#111827" />
                <rect x="5" y="4" width="26" height="7" rx="1.5" fill="#FFFFFF" />
                <text
                  x="29"
                  y="9.6"
                  textAnchor="end"
                  fontSize="6"
                  fontWeight="800"
                  fontFamily="monospace"
                  fill="#111827"
                >
                  123
                </text>
                <rect x="5" y="13.5" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="8.75"
                  y="19.3"
                  textAnchor="middle"
                  fontSize="6.4"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  1
                </text>
                <rect x="14.25" y="13.5" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="18"
                  y="19.3"
                  textAnchor="middle"
                  fontSize="6.4"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  2
                </text>
                <rect x="23.5" y="13.5" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="27.25"
                  y="19.3"
                  textAnchor="middle"
                  fontSize="6.4"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  3
                </text>
                <rect x="5" y="23" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="8.75"
                  y="28.9"
                  textAnchor="middle"
                  fontSize="7"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  +
                </text>
                <rect x="14.25" y="23" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="18"
                  y="28.9"
                  textAnchor="middle"
                  fontSize="7"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  -
                </text>
                <rect x="23.5" y="23" width="7.5" height="7.5" rx="1.2" fill="#FFFFFF" />
                <text
                  x="27.25"
                  y="28.9"
                  textAnchor="middle"
                  fontSize="7"
                  fontWeight="900"
                  fontFamily="sans-serif"
                  fill="#111827"
                >
                  =
                </text>
              </svg>
              <span className="text-[9px] font-bold leading-none text-slate-900 whitespace-nowrap">
                {lang === 'bn' ? 'ক্যালকুলেটর' : 'Calculator'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="lg:hidden min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() => setSubPage('notices')}
              aria-label="Notifications"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-5 h-5" />
              {unreadNoticesCount > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-rose-600" />
              )}
            </button>
          </div>
        </header>

        {/* Prominent 100% Free App Notice on Entry */}
        {showEntryFreeBanner && (
          <div className="no-print bg-emerald-50 dark:bg-emerald-950/70 border-b-2 border-emerald-500/70 dark:border-emerald-700 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-6 h-6 text-[#006A4E] dark:text-emerald-400 shrink-0" />
              <p className="text-base sm:text-xl font-extrabold text-[#006A4E] dark:text-emerald-300 leading-snug tracking-tight">
                {lang === 'bn'
                  ? 'এই অ্যাপ ১০০% ফ্রি, কোনো টাকা লাগবে না'
                  : 'This app is 100% Free, no money required'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEntryFreeBanner(false)}
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#006A4E] dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shrink-0 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Contextual Banners */}
        {!isOnline && (
          <div className="no-print bg-amber-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {updateAvailable && (
          <div className="no-print bg-[#0F4C5C] text-white px-4 py-2 text-xs font-semibold flex items-center justify-between gap-3">
            <span className="truncate">
              {appConfig?.updateTitle
                ? lang === 'bn'
                  ? `নতুন আপডেট আসছে: ${appConfig.updateTitle} (${appConfig.version})`
                  : `New update available: ${appConfig.updateTitle} (${appConfig.version})`
                : lang === 'bn'
                  ? 'নতুন আপডেট আসছে! রিলোড দিলেই অটো চালু হবে।'
                  : 'A new update is ready!'}
            </span>
            <button
              type="button"
              onClick={applyAppUpdate}
              className="inline-flex items-center gap-1 rounded-lg bg-white text-[#0F4C5C] px-2.5 py-1 text-xs font-bold shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'আপডেট করুন' : 'Update'}</span>
            </button>
          </div>
        )}

        {isAdmin && impersonatedUserId && (
          <div className="no-print bg-amber-100 dark:bg-amber-950 border-b border-amber-300 dark:border-amber-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-950 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 shrink-0" />
              <span>
                {t.adminSupportBanner} {bundle.profile.name} (
                {bundle.profile.email || impersonatedTracked?.userCode || impersonatedUserId})
              </span>
            </div>
            <button
              type="button"
              onClick={exitSupportMode}
              className="rounded-lg bg-amber-900 text-white px-3 py-1.5 text-xs font-bold"
            >
              {t.exitSupportMode}
            </button>
          </div>
        )}

        {/* Main Workspace Container */}
        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 ${
            hideBottomBarForKeyboard ? 'pb-8' : 'pb-24 lg:pb-10'
          }`}
        >
          {renderContent()}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-zone anchored, compact <= 64px, hidden while keyboard is open) */}
      {!hideBottomBarForKeyboard && (
      <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe">
        <div className="flex items-center h-16 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !subPage && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex-1 min-w-[58px] min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#0F4C5C] dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.emoji ? (
                  <span aria-hidden="true" className="text-lg leading-none">
                    {item.emoji}
                  </span>
                ) : (
                  <Icon className="w-5 h-5" />
                )}
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
          {bottomCustomFeatures.map((cf) => {
            const active = selectedCustomFeature?.id === cf.id;
            return (
              <button
                key={cf.id}
                type="button"
                onClick={() => setSelectedCustomFeature(cf)}
                className={`flex-1 min-w-[58px] min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#0F4C5C] dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  {cf.emoji}
                </span>
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap truncate max-w-full">
                  {cf.name}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      )}

      {/* Custom Feature Detail / Tool Modal */}
      <CustomFeatureModal />

      {/* Draggable Calculator opened from top header button */}
      <FloatingCalculator
        open={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
