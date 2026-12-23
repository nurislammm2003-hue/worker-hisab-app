import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatBDT, formatDateDetails, formatMonthLabel, roundMoney, TEXT } from '../i18n';
import {
  calculateDailyEntryPay,
  calculateLoanTotals,
  calculateMonthExpenses,
  calculateMonthlySummary,
  calculateOutstandingDues,
} from '../utils/salaryCalc';
import { BangladeshMapBg } from './BangladeshMapBg';
import { ColorfulField } from './ColorfulField';
import { PWAInstallButton } from './PWAInstallButton';

function HomeAppIcon({ className = 'w-16 h-16 sm:w-20 sm:h-20' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="whHomeBdBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#006A4E" />
          <stop offset="100%" stopColor="#004D38" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#whHomeBdBg)" />
      <rect x="96" y="88" width="320" height="336" rx="34" fill="#FFFFFF" />
      <rect x="136" y="134" width="240" height="58" rx="14" fill="#E6F4EF" />
      <text
        x="256"
        y="175"
        textAnchor="middle"
        fontFamily="sans-serif"
        fontWeight="800"
        fontSize="36"
        fill="#006A4E"
      >
        ৳ HISAB
      </text>
      <rect x="136" y="218" width="154" height="22" rx="11" fill="#006A4E" />
      <rect x="136" y="262" width="240" height="22" rx="11" fill="#CBD5E1" />
      <rect x="136" y="306" width="190" height="22" rx="11" fill="#CBD5E1" />
      <circle cx="348" cy="356" r="40" fill="#F42A41" />
      <path
        d="M331 356L343 368L366 343"
        stroke="#FFFFFF"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HomeView() {
  const {
    lang,
    bundle,
    selectedMonth,
    setSelectedMonth,
    setActiveTab,
    setSubPage,
    updateSalaryConfig,
    activeCustomFeatures,
    setSelectedCustomFeature,
    setCalculatorOpen,
  } = useApp();
  const t = TEXT[lang];
  const homeCustomFeatures = activeCustomFeatures.filter((f) => f.placement === 'home');

  const [editingTargets, setEditingTargets] = useState(false);
  const [incomeTargetInput, setIncomeTargetInput] = useState(String(bundle.config.incomeTarget || 30000));
  const [expenseTargetInput, setExpenseTargetInput] = useState(String(bundle.config.expenseTarget || 20000));

  const salarySummary = useMemo(
    () => calculateMonthlySummary(bundle.workLogs, bundle.config, selectedMonth),
    [bundle.workLogs, bundle.config, selectedMonth]
  );

  const totalExpenses = useMemo(
    () => calculateMonthExpenses(bundle.expenses, selectedMonth),
    [bundle.expenses, selectedMonth]
  );

  const totalShopDues = useMemo(
    () => calculateOutstandingDues(bundle.shopDues),
    [bundle.shopDues]
  );

  const loanTotals = useMemo(() => calculateLoanTotals(bundle.loans), [bundle.loans]);

  const netBalance = roundMoney(salarySummary.grandTotalIncome - totalExpenses);

  const incomeTarget = Math.max(1, Number(bundle.config.incomeTarget) || 30000);
  const expenseTarget = Math.max(1, Number(bundle.config.expenseTarget) || 20000);

  const incomePct = Math.min(100, Math.round((salarySummary.grandTotalIncome / incomeTarget) * 100));
  const expensePct = Math.min(100, Math.round((totalExpenses / expenseTarget) * 100));
  const isOverExpenseBudget = totalExpenses > expenseTarget;

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    const nextY = dt.getFullYear();
    const nextM = String(dt.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${nextY}-${nextM}`);
  };

  const handleSaveTargets = async () => {
    await updateSalaryConfig({
      incomeTarget: roundMoney(Number(incomeTargetInput) || 0),
      expenseTarget: roundMoney(Number(expenseTargetInput) || 0),
    });
    setEditingTargets(false);
  };

  const recentLogs = useMemo(
    () => bundle.workLogs.filter((w) => w.date.startsWith(selectedMonth)).slice(0, 4),
    [bundle.workLogs, selectedMonth]
  );

  const recentExpenses = useMemo(
    () => bundle.expenses.filter((e) => e.date.startsWith(selectedMonth)).slice(0, 4),
    [bundle.expenses, selectedMonth]
  );

  const billsAndBonusesTotal = roundMoney(
    salarySummary.totalNightBill +
      salarySummary.totalTiffinBill +
      salarySummary.attendanceBonus +
      salarySummary.productionBonus +
      salarySummary.otherBonusesTotal +
      salarySummary.totalExtraIncome
  );

  return (
    <div className="relative">
      {/* Very Faint Softly Blurred Bangladesh Map Backdrop */}
      <BangladeshMapBg />

      <div className="relative z-10 space-y-5 pb-8">
        {/* Top Hero Brand Header Card (Crisp White + Deep Green & Red Accents) */}
        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-[#006A4E]/15 dark:border-slate-800 p-4 sm:p-6 shadow-md shadow-[#006A4E]/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="shrink-0 rounded-2xl shadow-lg shadow-[#006A4E]/20 ring-2 ring-[#006A4E]/15">
                <HomeAppIcon className="w-16 h-16 sm:w-20 sm:h-20" />
              </div>

              <div className="min-w-0">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#006A4E] dark:text-emerald-400 tracking-tight leading-tight">
                  Worker Hisab
                </h2>
                <p className="mt-0.5 text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {lang === 'bn' ? 'স্বাগতম,' : 'Welcome,'}{' '}
                  {bundle.profile.name || (lang === 'bn' ? 'শ্রমিক ভাই/বোন' : 'Worker')}
                  {bundle.profile.designation ? ` · ${bundle.profile.designation}` : ''}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                  {formatMonthLabel(selectedMonth, lang)} ·{' '}
                  <span className="text-[#F42A41] dark:text-rose-400">
                    {lang === 'bn' ? 'বেতন ও ওভারটাইম হিসাব' : 'Salary & OT Ledger'}
                  </span>
                </p>
                <p className="mt-1 text-xs sm:text-sm font-extrabold text-[#006A4E] dark:text-emerald-400">
                  ✓{' '}
                  {lang === 'bn'
                    ? 'এই অ্যাপ ১০০% ফ্রি, কোনো টাকা লাগবে না'
                    : 'This app is 100% Free, no money required'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center bg-slate-50 dark:bg-slate-950 border border-[#006A4E]/20 dark:border-slate-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#006A4E] dark:text-emerald-300 hover:bg-[#006A4E]/10 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="px-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                  {selectedMonth}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#006A4E] dark:text-emerald-300 hover:bg-[#006A4E]/10 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
              <PWAInstallButton compact />
            </div>
          </div>
        </div>

        {/* Primary Colorful Matte Summary Cards (Zero Gloss, Big Bold Money Figures) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* 1. মোট বেতন: হালকা সবুজ ব্যাকগ্রাউন্ড + 💰 ইমোজি */}
          <div className="lg:col-span-7 rounded-3xl bg-emerald-50 dark:bg-emerald-950/45 border-[1.5px] border-emerald-200 dark:border-emerald-800 p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700 flex items-center justify-center text-xl leading-none shrink-0"
                  >
                    💰
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-emerald-950 dark:text-emerald-100">
                    {t.totalIncome}
                  </span>
                </div>
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  {salarySummary.presentDays} {lang === 'bn' ? 'দিন উপস্থিত' : 'days present'} ·{' '}
                  {salarySummary.totalOtHours} {lang === 'bn' ? 'ঘন্টা ওটি' : 'OT hrs'}
                </span>
              </div>
              <div className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight text-emerald-900 dark:text-emerald-200 tabular-nums font-mono">
                {formatBDT(salarySummary.grandTotalIncome, lang)}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-emerald-200/80 dark:border-emerald-800/70 grid grid-cols-3 gap-3 text-xs sm:text-sm">
              <div>
                <div className="text-emerald-800/85 dark:text-emerald-300/90 font-semibold">
                  {t.basicSalary}
                </div>
                <div className="mt-0.5 font-extrabold text-sm sm:text-base text-emerald-950 dark:text-white tabular-nums">
                  {formatBDT(salarySummary.basicSalary, lang)}
                </div>
              </div>
              <div>
                <div className="text-emerald-800/85 dark:text-emerald-300/90 font-semibold">
                  {t.otPay}
                </div>
                <div className="mt-0.5 font-extrabold text-sm sm:text-base text-emerald-950 dark:text-white tabular-nums">
                  {formatBDT(salarySummary.totalOtPay, lang)}
                </div>
              </div>
              <div>
                <div className="text-emerald-800/85 dark:text-emerald-300/90 font-semibold">
                  {lang === 'bn' ? 'বিল ও বোনাস' : 'Bills & Bonus'}
                </div>
                <div className="mt-0.5 font-extrabold text-sm sm:text-base text-emerald-950 dark:text-white tabular-nums">
                  {formatBDT(billsAndBonusesTotal, lang)}
                </div>
              </div>
            </div>
          </div>

          {/* 2. মোট খরচ (হালকা লাল / গোলাপি + 💸) & 3. হাতে থাকবে (হালকা নীল + 👛) + বাকি ও ঋণ */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            {/* মোট খরচ: হালকা গোলাপি/লাল ব্যাকগ্রাউন্ড + 💸 */}
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/45 border-[1.5px] border-rose-200 dark:border-rose-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-rose-950 dark:text-rose-100">
                  {t.totalExpense}
                </span>
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/70 border border-rose-200 dark:border-rose-700 flex items-center justify-center text-base leading-none shrink-0"
                >
                  💸
                </span>
              </div>
              <div className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-rose-700 dark:text-rose-300 tabular-nums font-mono">
                {formatBDT(totalExpenses, lang)}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('expenses')}
                className="mt-2 text-left text-xs font-bold text-rose-800 dark:text-rose-300 hover:underline"
              >
                {lang === 'bn' ? 'খরচ দেখুন →' : 'View expenses →'}
              </button>
            </div>

            {/* হাতে থাকবে: হালকা নীল ব্যাকগ্রাউন্ড + 👛 */}
            <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/45 border-[1.5px] border-sky-200 dark:border-sky-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-sky-950 dark:text-sky-100">
                  {t.netBalance}
                </span>
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-900/70 border border-sky-200 dark:border-sky-700 flex items-center justify-center text-base leading-none shrink-0"
                >
                  👛
                </span>
              </div>
              <div
                className={`mt-2.5 text-2xl sm:text-3xl font-extrabold tabular-nums font-mono ${
                  netBalance >= 0
                    ? 'text-sky-900 dark:text-sky-200'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {formatBDT(netBalance, lang)}
              </div>
              <div className="mt-2 text-xs font-bold text-sky-800/80 dark:text-sky-300/90">
                {lang === 'bn' ? 'আয় − খরচ' : 'Income − Expense'}
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-4">
              <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
                {lang === 'bn' ? 'দোকান বাকি (মোট)' : 'Shop Dues'}
              </div>
              <div className="mt-1 text-lg font-extrabold text-amber-800 dark:text-amber-300 tabular-nums font-mono">
                {formatBDT(totalShopDues, lang)}
              </div>
            </div>

            <div className="rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70 p-4">
              <div className="text-xs font-bold text-purple-950 dark:text-purple-100">
                {lang === 'bn' ? 'ঋণ (পাবো / দেবো)' : 'Loans (In / Out)'}
              </div>
              <div className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums font-mono">
                <span className="text-emerald-700 dark:text-emerald-400">
                  +{formatBDT(loanTotals.givenActive, lang)}
                </span>{' '}
                /{' '}
                <span className="text-rose-700 dark:text-rose-400">
                  -{formatBDT(loanTotals.takenActive, lang)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Two Target Progress Bars (Income Target & Expense Target) */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'মাসিক টার্গেট ট্র্যাকার' : 'Monthly Target Tracker'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setIncomeTargetInput(String(bundle.config.incomeTarget || 30000));
                setExpenseTargetInput(String(bundle.config.expenseTarget || 20000));
                setEditingTargets((v) => !v);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#006A4E] dark:text-emerald-300 bg-[#006A4E]/10 dark:bg-slate-800 hover:bg-[#006A4E]/15 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.editTargets}</span>
            </button>
          </div>

          {editingTargets && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  {t.incomeTarget} (৳)
                </label>
                <ColorfulField emoji="🎯" color="teal">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={incomeTargetInput}
                    onChange={(e) => setIncomeTargetInput(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  {t.expenseTarget} (৳)
                </label>
                <ColorfulField emoji="🎯" color="rose">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={expenseTargetInput}
                    onChange={(e) => setExpenseTargetInput(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>
              <button
                type="button"
                onClick={handleSaveTargets}
                className="h-11 rounded-xl bg-[#006A4E] text-white text-sm font-bold hover:bg-[#00553e] transition-colors"
              >
                {t.save}
              </button>
            </div>
          )}

          {/* Bar 1: Income Target */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-bold text-slate-900 dark:text-white">
                ১. {t.incomeTarget}
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums font-mono">
                {formatBDT(salarySummary.grandTotalIncome, lang)} / {formatBDT(incomeTarget, lang)} ·{' '}
                <strong className="text-[#006A4E] dark:text-emerald-400">{incomePct}%</strong>
              </span>
            </div>
            <div className="mt-2 h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#006A4E] dark:bg-emerald-500 transition-all duration-300"
                style={{ width: `${incomePct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {salarySummary.grandTotalIncome >= incomeTarget
                ? lang === 'bn'
                  ? 'অভিনন্দন! এই মাসের আয়ের টার্গেট পূর্ণ হয়েছে।'
                  : 'Target reached for this month!'
                : lang === 'bn'
                  ? `টার্গেট পূর্ণ হতে আরও ${formatBDT(incomeTarget - salarySummary.grandTotalIncome, lang)} বাকি`
                  : `${formatBDT(incomeTarget - salarySummary.grandTotalIncome, lang)} remaining to hit target`}
            </p>
          </div>

          {/* Bar 2: Expense Target */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-bold text-slate-900 dark:text-white">
                ২. {t.expenseTarget}
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums font-mono">
                {formatBDT(totalExpenses, lang)} / {formatBDT(expenseTarget, lang)} ·{' '}
                <strong
                  className={
                    isOverExpenseBudget
                      ? 'text-[#F42A41] dark:text-rose-400'
                      : 'text-[#006A4E] dark:text-emerald-400'
                  }
                >
                  {Math.round((totalExpenses / expenseTarget) * 100)}%
                </strong>
              </span>
            </div>
            <div className="mt-2 h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverExpenseBudget ? 'bg-[#F42A41]' : 'bg-[#006A4E] dark:bg-emerald-500'
                }`}
                style={{ width: `${expensePct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isOverExpenseBudget
                ? lang === 'bn'
                  ? `সতর্কতা: খরচের টার্গেট থেকে ${formatBDT(totalExpenses - expenseTarget, lang)} বেশি খরচ হয়েছে`
                  : `Alert: ${formatBDT(totalExpenses - expenseTarget, lang)} over expense target`
                : lang === 'bn'
                  ? `টার্গেটের ভেতরে আরও ${formatBDT(expenseTarget - totalExpenses, lang)} খরচ সীমা বাকি আছে`
                  : `${formatBDT(expenseTarget - totalExpenses, lang)} remaining within budget`}
            </p>
          </div>
        </div>

        {/* Quick Action Buttons (Soft Pastel Matte Cards with Small Emojis, Zero Gloss) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className="min-h-[58px] flex items-center gap-3 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-3 text-left hover:border-rose-400 transition-colors"
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/70 border border-rose-200 dark:border-rose-700 flex items-center justify-center text-lg leading-none shrink-0"
            >
              💸
            </div>
            <span className="text-xs sm:text-sm font-bold text-rose-950 dark:text-rose-100 leading-tight">
              {t.quickAddExpense}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hisab')}
            className="min-h-[58px] flex items-center gap-3 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-3 text-left hover:border-emerald-400 transition-colors"
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700 flex items-center justify-center text-lg leading-none shrink-0"
            >
              ⏱️
            </div>
            <span className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-100 leading-tight">
              {t.quickAddOT}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('pdf_ledger')}
            className="min-h-[58px] flex items-center gap-3 rounded-2xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-3.5 py-3 text-left hover:border-blue-400 transition-colors"
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/70 border border-blue-200 dark:border-blue-700 flex items-center justify-center text-lg leading-none shrink-0"
            >
              📊
            </div>
            <span className="text-xs sm:text-sm font-bold text-blue-950 dark:text-blue-100 leading-tight">
              {t.viewPdfLedger}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('salary_settings')}
            className="min-h-[58px] flex items-center gap-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-3 text-left hover:border-amber-400 transition-colors"
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/70 border border-amber-200 dark:border-amber-700 flex items-center justify-center text-lg leading-none shrink-0"
            >
              ⚙️
            </div>
            <span className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 leading-tight">
              {t.salarySettings}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCalculatorOpen(true)}
            className="col-span-2 sm:col-span-1 min-h-[58px] flex items-center gap-3 rounded-2xl bg-purple-50/90 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 px-3.5 py-3 text-left hover:border-purple-400 transition-colors"
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/70 border border-purple-200 dark:border-purple-700 flex items-center justify-center text-lg leading-none shrink-0"
            >
              🧮
            </div>
            <span className="text-xs sm:text-sm font-bold text-purple-950 dark:text-purple-100 leading-tight">
              {lang === 'bn' ? 'ক্যালকুলেটর' : 'Calculator'}
            </span>
          </button>
        </div>

        {/* Admin-Created Home Features (Shown only when Admin publishes active Home features) */}
        {homeCustomFeatures.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 px-1">
              <span className="w-1.5 h-4 rounded-full bg-[#006A4E] shrink-0" />
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {lang === 'bn' ? 'অতিরিক্ত ফিচারসমূহ' : 'More Tools'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {homeCustomFeatures.map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setSelectedCustomFeature(cf)}
                  className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between gap-3 text-left shadow-sm hover:border-[#006A4E] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-2xl leading-none shrink-0"
                    >
                      {cf.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {cf.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {cf.description}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Recent Logs Split (Crisp White Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সাম্প্রতিক হাজিরা ও ওভারটাইম' : 'Recent Work & OT'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('hisab')}
                className="text-xs font-bold text-[#006A4E] dark:text-emerald-400 hover:underline"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'See all'}
              </button>
            </div>
            {recentLogs.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 py-4">
                {lang === 'bn'
                  ? 'এই মাসে এখনো কোনো হিসাব যোগ করা হয়নি।'
                  : 'No entries logged for this month yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogs.map((log) => {
                  const dt = formatDateDetails(log.date, lang);
                  const dayPay = calculateDailyEntryPay(log, bundle.config);
                  return (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {dt.fullLabel}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {log.otHours}h OT
                          {log.nightBill ? ` · ${t.nightBill}` : ''}
                          {log.tiffinBill ? ` · ${t.tiffinBill}` : ''}
                        </div>
                      </div>
                      <div className="text-sm font-extrabold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono shrink-0">
                        +{formatBDT(dayPay, lang)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সাম্প্রতিক খরচ' : 'Recent Expenses'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('expenses')}
                className="text-xs font-bold text-[#006A4E] dark:text-emerald-400 hover:underline"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'See all'}
              </button>
            </div>
            {recentExpenses.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 py-4">
                {lang === 'bn'
                  ? 'এই মাসে এখনো কোনো খরচ লেখা হয়নি।'
                  : 'No expenses logged for this month yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => {
                  const dt = formatDateDetails(exp.date, lang);
                  return (
                    <div key={exp.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {exp.category}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                          {dt.dayName}, {dt.dayNum} {dt.monthName}
                          {exp.description ? ` · ${exp.description}` : ''}
                        </div>
                      </div>
                      <div className="text-sm font-extrabold text-[#F42A41] dark:text-rose-400 tabular-nums font-mono shrink-0">
                        -{formatBDT(exp.amount, lang)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
