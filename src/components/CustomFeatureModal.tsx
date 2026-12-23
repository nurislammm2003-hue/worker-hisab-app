import { Calculator, Clock, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatBDT, roundMoney } from '../i18n';
import { KeyboardSafeModal } from './KeyboardSafeModal';

const PRAYER_TIMES_BD = [
  { nameBn: 'ফজর', nameEn: 'Fajr', time: 'ভোর ~৪:৪৫ - ৫:৩০' },
  { nameBn: 'যোহর', nameEn: 'Dhuhr', time: 'দুপুর ~১২:১০ - ১:৩০' },
  { nameBn: 'আসর', nameEn: 'Asr', time: 'বিকাল ~৪:১৫ - ৫:০০' },
  { nameBn: 'মাগরিব', nameEn: 'Maghrib', time: 'সন্ধ্যা ~৫:৩০ - ৬:৩০' },
  { nameBn: 'এশা', nameEn: 'Isha', time: 'রাত ~৭:৩০ - ৮:৩০' },
];

export function CustomFeatureModal() {
  const {
    lang,
    bundle,
    selectedCustomFeature,
    setSelectedCustomFeature,
    setActiveTab,
    setSubPage,
    sendAiMessage,
  } = useApp();

  const [calcHours, setCalcHours] = useState('2');
  const [calcRate, setCalcRate] = useState(String(bundle.config.otRatePerHour || 0));

  if (!selectedCustomFeature) return null;

  const lowerName = selectedCustomFeature.name.toLowerCase();
  const mode =
    selectedCustomFeature.toolMode ||
    (lowerName.includes('ক্যালকুলেটর') || lowerName.includes('calc')
      ? 'calculator'
      : lowerName.includes('নামাজ') || lowerName.includes('prayer')
        ? 'prayer_times'
        : lowerName.includes('ওভারটাইম') || lowerName.includes('ot')
          ? 'ot_quick'
          : 'info');

  const computedTotal = roundMoney((Number(calcHours) || 0) * (Number(calcRate) || 0));

  const askAiAboutFeature = async () => {
    const feature = selectedCustomFeature;
    setSelectedCustomFeature(null);
    setSubPage(null);
    setActiveTab('ai_chat');
    await sendAiMessage(`${feature.name} সম্পর্কে বিস্তারিত তথ্য ও সাহায্য দাও।`);
  };

  return (
    <KeyboardSafeModal open={Boolean(selectedCustomFeature)} maxWidthClass="sm:max-w-lg" backdropClassName="bg-black/50">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-3xl shrink-0">
              {selectedCustomFeature.emoji}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                {selectedCustomFeature.name}
              </h3>
              {selectedCustomFeature.description && (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedCustomFeature.description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCustomFeature(null)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {selectedCustomFeature.content && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {selectedCustomFeature.content}
          </div>
        )}

        {mode === 'calculator' && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#006A4E] dark:text-emerald-400">
              <Calculator className="w-4 h-4" />
              <span>{lang === 'bn' ? 'দ্রুত ওভারটাইম ও টাকা হিসাব' : 'Quick OT & Amount Calculator'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'ঘন্টা / সংখ্যা' : 'Hours / Qty'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={calcHours}
                  onChange={(e) => setCalcHours(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-[13px] font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'প্রতি রেট (৳)' : 'Rate (৳)'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={calcRate}
                  onChange={(e) => setCalcRate(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-[13px] font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 p-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট হিসাব:' : 'Total:'}
              </span>
              <span className="text-lg font-extrabold text-[#006A4E] dark:text-emerald-400 font-mono tabular-nums">
                {formatBDT(computedTotal, lang)}
              </span>
            </div>
          </div>
        )}

        {mode === 'prayer_times' && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#006A4E] dark:text-emerald-400">
              <Clock className="w-4 h-4" />
              <span>{lang === 'bn' ? 'দৈনিক ৫ ওয়াক্ত নামাজের সাধারণ সময় (বাংলাদেশ)' : 'Daily Prayer Guide (BD)'}</span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {PRAYER_TIMES_BD.map((p) => (
                <div key={p.nameEn} className="py-2 flex items-center justify-between text-xs sm:text-sm">
                  <strong className="text-slate-900 dark:text-white">
                    {lang === 'bn' ? p.nameBn : p.nameEn}
                  </strong>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{p.time}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={askAiAboutFeature}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] hover:bg-[#005840] text-white px-4 text-xs sm:text-sm font-bold"
          >
            <Sparkles className="w-4 h-4" />
            <span>{lang === 'bn' ? '🤖 AI সহকারীকে জিজ্ঞেস করুন' : 'Ask AI Assistant'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedCustomFeature(null)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </KeyboardSafeModal>
  );
}
