import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { lang } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00553e] transition-colors whitespace-nowrap shrink-0'
            : 'w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#00553e] transition-colors'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{lang === 'bn' ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className={
            compact
              ? 'min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0'
              : 'w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[#006A4E]/30 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/35 px-4 py-3 text-sm font-bold text-[#006A4E] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60 transition-colors'
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>
            {isIOS
              ? lang === 'bn'
                ? 'আইফোনে ইনস্টল গাইড'
                : 'Install on iPhone'
              : lang === 'bn'
                ? 'মোবাইলে অ্যাপ ইনস্টল করুন (PWA)'
                : 'Install App on Phone (PWA)'}
          </span>
        </button>

        {showGuideModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isIOS
                    ? lang === 'bn'
                      ? 'iPhone / iPad-এ ইনস্টল করার নিয়ম'
                      : 'Install on iPhone / iPad'
                    : lang === 'bn'
                      ? 'মোবাইলের হোম স্ক্রিনে ইনস্টল করুন'
                      : 'Install on Home Screen'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300">
                {isIOS
                  ? lang === 'bn'
                    ? '১. Safari ব্রাউজারের নিচে Share বাটনে ট্যাপ করুন।\n২. নিচে স্ক্রল করে "Add to Home Screen"-এ ট্যাপ করুন।\n৩. ফোনের ডিসপ্লেতে Worker Hisab আইকন যোগ হবে ও নেট ছাড়াও চলবে।'
                    : '1. Tap the Share button in Safari.\n2. Scroll down and tap "Add to Home Screen".'
                  : lang === 'bn'
                    ? '১. Chrome ব্রাউজারের উপরে ডানপাশে ⋮ মেনুতে ট্যাপ করুন।\n২. "Install app" বা "Add to Home screen"-এ ট্যাপ করুন।\n৩. আপনার মোবাইলের ডিসপ্লেতে Worker Hisab আইকন আসবে এবং নেট ছাড়াও চলবে।'
                    : '1. Tap the ⋮ menu in Chrome.\n2. Tap "Install app" or "Add to Home screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#006A4E] text-white text-sm font-semibold"
              >
                {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
