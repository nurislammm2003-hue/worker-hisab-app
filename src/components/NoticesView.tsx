import { ArrowLeft, Bell, RefreshCw, Sparkles } from 'lucide-react';
import { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { APP_VERSION } from '../firebase';
import { TEXT } from '../i18n';

export function NoticesView() {
  const {
    lang,
    notices,
    appConfig,
    updateAvailable,
    applyAppUpdate,
    markAllNoticesRead,
    setSubPage,
  } = useApp();
  const t = TEXT[lang];

  useEffect(() => {
    markAllNoticesRead();
  }, [markAllNoticesRead]);

  return (
    <div className="space-y-5 pb-8 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSubPage(null)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.notices}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'নতুন কোনো নোটিশ বা অ্যাপ আপডেট আসলে এখানে অটো চলে আসবে'
              : 'App announcements and automatic updates'}
          </p>
        </div>
      </div>

      {/* Live App Update Card */}
      {(updateAvailable || appConfig) && (
        <div className="rounded-2xl bg-[#0F4C5C] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-teal-100">
              <Sparkles className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'অ্যাপ সংস্করণ' : 'App Version'}: {appConfig?.version || APP_VERSION}
              </span>
            </div>
            <h3 className="text-base font-bold">
              {appConfig?.updateTitle ||
                (lang === 'bn' ? 'সর্বশেষ আপডেট সচল রয়েছে' : 'Latest Update Active')}
            </h3>
            {appConfig?.updateNotes && (
              <p className="text-xs text-teal-100 leading-relaxed">{appConfig.updateNotes}</p>
            )}
          </div>
          {updateAvailable && (
            <button
              type="button"
              onClick={applyAppUpdate}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white text-[#0F4C5C] px-4 py-2 text-xs font-bold shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{lang === 'bn' ? 'আপডেট চালু করুন' : 'Apply Update'}</span>
            </button>
          )}
        </div>
      )}

      {/* Notices Feed */}
      <div className="space-y-3">
        {notices.map((notice) => (
          <div
            key={notice.id}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F4C5C] dark:text-teal-300">
                <Bell className="w-3.5 h-3.5" />
                {notice.category === 'urgent'
                  ? lang === 'bn'
                    ? 'জরুরি নোটিশ'
                    : 'Urgent'
                  : notice.category === 'update'
                    ? lang === 'bn'
                      ? 'নতুন আপডেট'
                      : 'Update'
                    : lang === 'bn'
                      ? 'সাধারণ নোটিশ'
                      : 'Notice'}
              </span>
              {notice.versionTag && <span>{notice.versionTag}</span>}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{notice.title}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {notice.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
