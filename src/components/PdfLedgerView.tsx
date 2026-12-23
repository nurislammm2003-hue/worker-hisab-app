import {
  ArrowLeft,
  Calendar,
  CalendarRange,
  Check,
  Download,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatBDT, formatDateDetails, TEXT } from '../i18n';
import { Language } from '../types';
import {
  calculateDailyEntryPay,
  calculateDateRangeExpenses,
  calculateDateRangeLoans,
  calculateDateRangeShopDues,
  calculateDateRangeSummary,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/salaryCalc';

type RangePreset = 'this_month' | 'last_month' | 'last_10_days' | 'custom';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toLocaleDigits(input: string, lang: Language): string {
  if (lang !== 'bn') return input;
  return input.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODateLocal(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

function countDaysInclusive(fromIso: string, toIso: string): number {
  const a = parseISODateLocal(fromIso);
  const b = parseISODateLocal(toIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
}

function getMonthBounds(monthKey: string): { from: string; to: string } {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) {
    const today = getTodayISO();
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }
  const first = new Date(y, m - 1, 1);
  const last = new Date(y, m, 0);
  return { from: toISODateLocal(first), to: toISODateLocal(last) };
}

function getPresetBounds(preset: Exclude<RangePreset, 'custom'>): { from: string; to: string } {
  const now = new Date();
  const todayIso = toISODateLocal(now);

  if (preset === 'this_month') {
    return {
      from: `${todayIso.slice(0, 7)}-01`,
      to: todayIso,
    };
  }
  if (preset === 'last_month') {
    const firstPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastPrev = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      from: toISODateLocal(firstPrev),
      to: toISODateLocal(lastPrev),
    };
  }
  // last_10_days: today and 9 preceding days = 10 days inclusive
  const tenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 9);
  return {
    from: toISODateLocal(tenDaysAgo),
    to: todayIso,
  };
}

function formatShortSlashDate(iso: string, lang: Language): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
  return toLocaleDigits(formatted, lang);
}

function formatRangeBannerTitle(fromIso: string, toIso: string, lang: Language): string {
  const fromDetails = formatDateDetails(fromIso, lang);
  const toDetails = formatDateDetails(toIso, lang);
  if (lang === 'bn') {
    const fromText = toLocaleDigits(
      `${fromDetails.dayNum} ${fromDetails.monthName} ${fromDetails.year}`,
      lang
    );
    const toText = toLocaleDigits(
      `${toDetails.dayNum} ${toDetails.monthName} ${toDetails.year}`,
      lang
    );
    return `${fromText} থেকে ${toText} পর্যন্ত হিসাব`;
  }
  return `${fromDetails.dayNum} ${fromDetails.monthName} ${fromDetails.year} to ${toDetails.dayNum} ${toDetails.monthName} ${toDetails.year} Statement`;
}

export function PdfLedgerView() {
  const { lang, bundle, selectedMonth, setSubPage } = useApp();
  const t = TEXT[lang];
  const [copied, setCopied] = useState(false);

  // Active date range reflected on the A4 PDF sheet
  const initialBounds = useMemo(() => {
    const currentKey = getCurrentMonthKey();
    if (selectedMonth === currentKey) {
      return getPresetBounds('this_month');
    }
    return getMonthBounds(selectedMonth);
  }, [selectedMonth]);

  const [activeFrom, setActiveFrom] = useState<string>(initialBounds.from);
  const [activeTo, setActiveTo] = useState<string>(initialBounds.to);
  const [activeIncludeSalary, setActiveIncludeSalary] = useState<boolean>(true);

  useEffect(() => {
    setActiveFrom(initialBounds.from);
    setActiveTo(initialBounds.to);
    setActiveIncludeSalary(true);
  }, [initialBounds.from, initialBounds.to]);

  // Date Selection Modal state
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState<RangePreset>('this_month');
  const [draftFrom, setDraftFrom] = useState<string>(initialBounds.from);
  const [draftTo, setDraftTo] = useState<string>(initialBounds.to);
  const [draftIncludeSalary, setDraftIncludeSalary] = useState<boolean>(true);

  const openDateSelectModal = () => {
    const thisMonth = getPresetBounds('this_month');
    const lastMonth = getPresetBounds('last_month');
    const last10 = getPresetBounds('last_10_days');

    if (activeFrom === thisMonth.from && activeTo === thisMonth.to) {
      setDraftPreset('this_month');
    } else if (activeFrom === lastMonth.from && activeTo === lastMonth.to) {
      setDraftPreset('last_month');
    } else if (activeFrom === last10.from && activeTo === last10.to) {
      setDraftPreset('last_10_days');
    } else {
      setDraftPreset('custom');
    }

    setDraftFrom(activeFrom);
    setDraftTo(activeTo);
    setDraftIncludeSalary(activeIncludeSalary);
    setDateModalOpen(true);
  };

  const handleSelectPreset = (preset: RangePreset) => {
    setDraftPreset(preset);
    if (preset === 'custom') {
      return;
    }
    const bounds = getPresetBounds(preset);
    setDraftFrom(bounds.from);
    setDraftTo(bounds.to);
    setDraftIncludeSalary(preset === 'this_month' || preset === 'last_month');
  };

  const handleDraftFromChange = (val: string) => {
    setDraftPreset('custom');
    setDraftFrom(val);
    if (val && draftTo) {
      const days = countDaysInclusive(val, draftTo);
      if (days >= 25) setDraftIncludeSalary(true);
      else if (days > 0) setDraftIncludeSalary(false);
    }
  };

  const handleDraftToChange = (val: string) => {
    setDraftPreset('custom');
    setDraftTo(val);
    if (draftFrom && val) {
      const days = countDaysInclusive(draftFrom, val);
      if (days >= 25) setDraftIncludeSalary(true);
      else if (days > 0) setDraftIncludeSalary(false);
    }
  };

  const isDraftRangeValid = Boolean(draftFrom && draftTo && draftFrom <= draftTo);
  const draftDayCount = isDraftRangeValid ? countDaysInclusive(draftFrom, draftTo) : 0;

  // Live Preview calculations inside the modal
  const previewSummary = useMemo(
    () =>
      isDraftRangeValid
        ? calculateDateRangeSummary(
            bundle.workLogs,
            bundle.config,
            draftFrom,
            draftTo,
            draftIncludeSalary
          )
        : calculateDateRangeSummary(
            bundle.workLogs,
            bundle.config,
            activeFrom,
            activeTo,
            activeIncludeSalary
          ),
    [
      bundle.workLogs,
      bundle.config,
      draftFrom,
      draftTo,
      draftIncludeSalary,
      isDraftRangeValid,
      activeFrom,
      activeTo,
      activeIncludeSalary,
    ]
  );

  const previewExpenses = useMemo(
    () =>
      isDraftRangeValid
        ? calculateDateRangeExpenses(bundle.expenses, draftFrom, draftTo)
        : 0,
    [bundle.expenses, draftFrom, draftTo, isDraftRangeValid]
  );

  const previewShopDues = useMemo(
    () =>
      isDraftRangeValid
        ? calculateDateRangeShopDues(bundle.shopDues, draftFrom, draftTo)
        : { totalAdded: 0, totalPaid: 0, totalRemaining: 0, count: 0 },
    [bundle.shopDues, draftFrom, draftTo, isDraftRangeValid]
  );

  const previewLoans = useMemo(
    () =>
      isDraftRangeValid
        ? calculateDateRangeLoans(bundle.loans, draftFrom, draftTo)
        : { givenTotal: 0, takenTotal: 0, givenActive: 0, takenActive: 0, count: 0 },
    [bundle.loans, draftFrom, draftTo, isDraftRangeValid]
  );

  // Active PDF sheet calculations
  const summary = useMemo(
    () =>
      calculateDateRangeSummary(
        bundle.workLogs,
        bundle.config,
        activeFrom,
        activeTo,
        activeIncludeSalary
      ),
    [bundle.workLogs, bundle.config, activeFrom, activeTo, activeIncludeSalary]
  );

  const rangeExpensesTotal = useMemo(
    () => calculateDateRangeExpenses(bundle.expenses, activeFrom, activeTo),
    [bundle.expenses, activeFrom, activeTo]
  );

  const rangeShopDuesTotals = useMemo(
    () => calculateDateRangeShopDues(bundle.shopDues, activeFrom, activeTo),
    [bundle.shopDues, activeFrom, activeTo]
  );

  const rangeLoanTotals = useMemo(
    () => calculateDateRangeLoans(bundle.loans, activeFrom, activeTo),
    [bundle.loans, activeFrom, activeTo]
  );

  const rangeLogs = useMemo(
    () =>
      bundle.workLogs
        .filter((l) => l.date >= activeFrom && l.date <= activeTo)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [bundle.workLogs, activeFrom, activeTo]
  );

  const rangeExpenses = useMemo(
    () =>
      bundle.expenses
        .filter((e) => e.date >= activeFrom && e.date <= activeTo)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [bundle.expenses, activeFrom, activeTo]
  );

  const rangeShopDues = useMemo(
    () =>
      bundle.shopDues
        .filter(
          (d) =>
            d.date >= activeFrom &&
            d.date <= activeTo &&
            !((Number(d.amount) || 0) === 0 && !d.items)
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [bundle.shopDues, activeFrom, activeTo]
  );

  const rangeLoans = useMemo(
    () =>
      bundle.loans
        .filter(
          (ln) =>
            ln.date >= activeFrom &&
            ln.date <= activeTo &&
            !((Number(ln.amount) || 0) === 0 && ln.isSettled && !ln.note)
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [bundle.loans, activeFrom, activeTo]
  );

  const activeRangeBannerTitle = useMemo(
    () => formatRangeBannerTitle(activeFrom, activeTo, lang),
    [activeFrom, activeTo, lang]
  );

  const handleApplyAndPrint = () => {
    if (!isDraftRangeValid) return;
    setActiveFrom(draftFrom);
    setActiveTo(draftTo);
    setActiveIncludeSalary(draftIncludeSalary);
    setDateModalOpen(false);
    // Allow React to paint updated date-filtered A4 sheet before opening print/PDF dialog
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 120);
    });
  };

  const handleApplyPreviewOnly = () => {
    if (!isDraftRangeValid) return;
    setActiveFrom(draftFrom);
    setActiveTo(draftTo);
    setActiveIncludeSalary(draftIncludeSalary);
    setDateModalOpen(false);
  };

  const handleDownloadHtml = () => {
    const el = document.getElementById('printable-pdf-sheet');
    if (!el) return;
    const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Worker Hisab - ${activeFrom} to ${activeTo}</title><style>body{font-family:sans-serif;padding:24px;color:#0f172a;max-width:860px;margin:auto}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:7px 8px;text-align:left;font-size:12px}th{background:#f1f5f9}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}</style></head><body>${el.innerHTML}</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Worker_Hisab_${activeFrom}_to_${activeTo}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    const shareText = [
      `Worker Hisab — ${activeRangeBannerTitle}`,
      `${bundle.profile.name}${bundle.profile.workerId ? ` (ID: ${bundle.profile.workerId})` : ''}`,
      activeIncludeSalary ? `${t.basicSalary}: ${formatBDT(summary.basicSalary, lang)}` : null,
      `${t.otHours}: ${summary.totalOtHours}h = ${formatBDT(summary.totalOtPay, lang)}`,
      `${t.nightBill}: ${summary.nightBillCount}x = ${formatBDT(summary.totalNightBill, lang)}`,
      `${t.tiffinBill}: ${summary.tiffinBillCount}x = ${formatBDT(summary.totalTiffinBill, lang)}`,
      activeIncludeSalary
        ? `${t.bonuses}: ${formatBDT(summary.attendanceBonus + summary.productionBonus + summary.otherBonusesTotal, lang)}`
        : null,
      `----------------`,
      `${lang === 'bn' ? 'মোট আয়' : 'Total Income'}: ${formatBDT(summary.grandTotalIncome, lang)}`,
      `${t.totalExpense}: ${formatBDT(rangeExpensesTotal, lang)}`,
      `${lang === 'bn' ? 'দোকান বাকি' : 'Shop Dues'}: ${formatBDT(rangeShopDuesTotals.totalRemaining, lang)}`,
      `${lang === 'bn' ? 'ঋণ (দিয়া / নিয়া)' : 'Loans (Given / Taken)'}: ${formatBDT(rangeLoanTotals.givenTotal, lang)} / ${formatBDT(rangeLoanTotals.takenTotal, lang)}`,
      `${t.netBalance}: ${formatBDT(summary.grandTotalIncome - rangeExpensesTotal, lang)}`,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: `Worker Hisab ${activeFrom} - ${activeTo}`, text: shareText });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Top Actions (Hidden during print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubPage(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.pdfReport}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatShortSlashDate(activeFrom, lang)} {lang === 'bn' ? 'থেকে' : 'to'}{' '}
              {formatShortSlashDate(activeTo, lang)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openDateSelectModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <CalendarRange className="w-4 h-4 text-[#006A4E]" />
            <span>{lang === 'bn' ? 'তারিখ বাছাই' : 'Select Dates'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'bn' ? 'ফাইল ডাউনলোড' : 'Download'}</span>
          </button>

          <button
            type="button"
            onClick={openDateSelectModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3c49]"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'bn' ? 'PDF প্রিন্ট / সেভ' : 'Save as PDF'}</span>
          </button>
        </div>
      </div>

      {/* Crisp A4 Document Sheet */}
      <div
        id="printable-pdf-sheet"
        className="print-sheet mx-auto max-w-4xl rounded-2xl bg-white text-slate-900 border border-slate-200 p-6 sm:p-10 shadow-sm"
      >
        {/* Payslip Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F4C5C] pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#0F4C5C]">Worker Hisab</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {lang === 'bn'
                ? 'বেতন, প্রতিদিনের আয়, ওভারটাইম, খরচ, দোকান বাকি ও ঋণের বিবরণী'
                : 'Salary, Daily Income, Overtime, Expenses, Shop Dues & Loans Statement'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
              {activeRangeBannerTitle}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn' ? 'তৈরির তারিখ:' : 'Generated:'}{' '}
              {formatShortSlashDate(getTodayISO(), lang)}
            </div>
          </div>
        </div>

        {/* Worker Profile Info */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs print-avoid-break">
          <div>
            <span className="text-slate-500 block">{lang === 'bn' ? 'নাম' : 'Name'}</span>
            <strong className="text-slate-900 text-sm">{bundle.profile.name || '-'}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">{lang === 'bn' ? 'আইডি নং' : 'Worker ID'}</span>
            <strong className="text-slate-900 text-sm">{bundle.profile.workerId || '-'}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">{lang === 'bn' ? 'কোম্পানি' : 'Company'}</span>
            <strong className="text-slate-900 text-sm">{bundle.profile.companyName || '-'}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">{lang === 'bn' ? 'পদবি ও গ্রেড' : 'Designation / Grade'}</span>
            <strong className="text-slate-900 text-sm">
              {bundle.profile.designation || '-'} {bundle.profile.grade ? `(${bundle.profile.grade})` : ''}
            </strong>
          </div>
        </div>

        {/* Section 1: Salary & Earnings Calculation Summary */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 print-avoid-break">
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 flex items-center justify-between">
              <span>{lang === 'bn' ? 'বেতন ও আয়ের হিসাব' : 'Salary & Earnings Breakdown'}</span>
              {!activeIncludeSalary && (
                <span className="text-[11px] font-medium text-slate-500">
                  {lang === 'bn' ? 'শুধু কাজের আয়' : 'Range Work Only'}
                </span>
              )}
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.basicSalary}
                  {!activeIncludeSalary && (
                    <span className="text-[11px] text-slate-400 ml-1">
                      ({lang === 'bn' ? 'মাসিক নির্ধারিত' : 'Monthly ref'})
                    </span>
                  )}
                </span>
                <strong
                  className={`tabular-nums font-mono ${!activeIncludeSalary ? 'text-slate-400' : ''}`}
                >
                  {formatBDT(summary.basicSalary, lang)}
                </strong>
              </div>
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.otPay} ({summary.totalOtHours}h × {formatBDT(bundle.config.otRatePerHour, lang)})
                </span>
                <strong className="tabular-nums font-mono">{formatBDT(summary.totalOtPay, lang)}</strong>
              </div>
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.nightBill} ({summary.nightBillCount}×)
                </span>
                <strong className="tabular-nums font-mono">{formatBDT(summary.totalNightBill, lang)}</strong>
              </div>
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.tiffinBill} ({summary.tiffinBillCount}×)
                </span>
                <strong className="tabular-nums font-mono">{formatBDT(summary.totalTiffinBill, lang)}</strong>
              </div>
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.attendanceBonus}
                  {!activeIncludeSalary && (
                    <span className="text-[11px] text-slate-400 ml-1">
                      ({lang === 'bn' ? 'মাসিক' : 'Monthly'})
                    </span>
                  )}
                </span>
                <strong
                  className={`tabular-nums font-mono ${!activeIncludeSalary ? 'text-slate-400' : ''}`}
                >
                  {formatBDT(summary.attendanceBonus, lang)}
                </strong>
              </div>
              <div className="px-4 py-2 flex justify-between">
                <span>
                  {t.productionBonus}
                  {!activeIncludeSalary && (
                    <span className="text-[11px] text-slate-400 ml-1">
                      ({lang === 'bn' ? 'মাসিক' : 'Monthly'})
                    </span>
                  )}
                </span>
                <strong
                  className={`tabular-nums font-mono ${!activeIncludeSalary ? 'text-slate-400' : ''}`}
                >
                  {formatBDT(summary.productionBonus, lang)}
                </strong>
              </div>
              {bundle.config.otherBonuses.map((b) => (
                <div key={b.id} className="px-4 py-2 flex justify-between">
                  <span>{b.name}</span>
                  <strong
                    className={`tabular-nums font-mono ${!activeIncludeSalary ? 'text-slate-400' : ''}`}
                  >
                    {formatBDT(b.amount, lang)}
                  </strong>
                </div>
              ))}
              {summary.totalExtraIncome > 0 && (
                <div className="px-4 py-2 flex justify-between">
                  <span>{t.extraIncome}</span>
                  <strong className="tabular-nums font-mono">{formatBDT(summary.totalExtraIncome, lang)}</strong>
                </div>
              )}
              <div className="px-4 py-2 flex justify-between bg-slate-50 font-semibold text-slate-800">
                <span>{lang === 'bn' ? 'নির্বাচিত তারিখের কাজের আয়' : 'Range Daily Work Income'}</span>
                <strong className="tabular-nums font-mono">{formatBDT(summary.dailyWorkIncome, lang)}</strong>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between bg-slate-50">
            <div className="space-y-2.5">
              <div>
                <div className="text-xs text-slate-500">
                  {activeIncludeSalary
                    ? t.totalIncome
                    : lang === 'bn'
                      ? 'নির্বাচিত তারিখের মোট আয়'
                      : 'Total Income in Range'}
                </div>
                <div className="text-3xl font-bold text-[#0F4C5C] tabular-nums font-mono">
                  {formatBDT(summary.grandTotalIncome, lang)}
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex justify-between text-xs">
                <span className="text-slate-600">{t.totalExpense}</span>
                <strong className="text-rose-600 tabular-nums font-mono">
                  {formatBDT(rangeExpensesTotal, lang)}
                </strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">{lang === 'bn' ? 'দোকান বাকি (বাকি/মোট)' : 'Shop Dues (Due/Total)'}</span>
                <strong className="text-amber-700 tabular-nums font-mono">
                  {formatBDT(rangeShopDuesTotals.totalRemaining, lang)} / {formatBDT(rangeShopDuesTotals.totalAdded, lang)}
                </strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">{lang === 'bn' ? 'ঋণ (দিয়া / নিয়া)' : 'Loans (Given / Taken)'}</span>
                <strong className="text-slate-800 tabular-nums font-mono">
                  {formatBDT(rangeLoanTotals.givenTotal, lang)} / {formatBDT(rangeLoanTotals.takenTotal, lang)}
                </strong>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm">
                <span className="font-semibold text-slate-700">{t.netBalance}</span>
                <strong className="text-emerald-700 tabular-nums font-mono">
                  {formatBDT(summary.grandTotalIncome - rangeExpensesTotal, lang)}
                </strong>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500">
              {t.present}: {summary.presentDays} · {t.leave}: {summary.leaveDays} · {t.absent}: {summary.absentDays} · {t.holiday}: {summary.holidayDays}
            </div>
          </div>
        </div>

        {/* Section 2: Daily Income & Overtime Table */}
        <div className="mt-7">
          <div className="print-section-head flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {lang === 'bn'
                ? '১. প্রতিদিনের আয় ও ওভারটাইম (তারিখ অনুযায়ী)'
                : '1. Daily Income & Overtime (By Date)'}
            </h3>
            <span className="text-xs font-semibold text-[#0F4C5C] tabular-nums">
              {lang === 'bn'
                ? `ওটি: ${summary.totalOtHours} ঘন্টা (${formatBDT(summary.totalOtPay, lang)}) · মোট আয়: ${formatBDT(summary.dailyWorkIncome, lang)}`
                : `OT: ${summary.totalOtHours}h (${formatBDT(summary.totalOtPay, lang)}) · Total: ${formatBDT(summary.dailyWorkIncome, lang)}`}
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'তারিখ ও বার' : 'Date & Day'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'ওটি ঘন্টা' : 'OT Hrs'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'ওটি টাকা' : 'OT Pay'}</th>
                  <th className="py-2.5 px-3 text-center">{t.nightBill}</th>
                  <th className="py-2.5 px-3 text-center">{t.tiffinBill}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'প্রতিদিনের আয়' : 'Daily Income'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'বিবরণ' : 'Note'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rangeLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-5 text-center text-slate-400">
                      {lang === 'bn' ? 'এই তারিখে কোনো হাজিরা বা ওভারটাইম নেই' : 'No work entries in selected dates'}
                    </td>
                  </tr>
                ) : (
                  rangeLogs.map((log) => {
                    const dt = formatDateDetails(log.date, lang);
                    const pay = calculateDailyEntryPay(log, bundle.config);
                    const otPay = (Number(log.otHours) || 0) * (Number(bundle.config.otRatePerHour) || 0);
                    return (
                      <tr key={log.id}>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">
                          {dt.dayNum} {dt.monthName} {dt.year} ({dt.dayName})
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">{t[log.status]}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-mono">{log.otHours}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-mono">{formatBDT(otPay, lang)}</td>
                        <td className="py-2 px-3 text-center">{log.nightBill ? t.yes : t.no}</td>
                        <td className="py-2 px-3 text-center">{log.tiffinBill ? t.yes : t.no}</td>
                        <td className="py-2 px-3 text-right font-semibold tabular-nums font-mono">
                          {formatBDT(pay, lang)}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{log.note || '-'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {rangeLogs.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                    <td colSpan={2} className="py-2 px-3">
                      {lang === 'bn' ? `মোট (${rangeLogs.length} দিন)` : `Total (${rangeLogs.length} days)`}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono">{summary.totalOtHours}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono">{formatBDT(summary.totalOtPay, lang)}</td>
                    <td className="py-2 px-3 text-center tabular-nums">{summary.nightBillCount}×</td>
                    <td className="py-2 px-3 text-center tabular-nums">{summary.tiffinBillCount}×</td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono">
                      {formatBDT(summary.dailyWorkIncome, lang)}
                    </td>
                    <td className="py-2 px-3" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Section 3: Daily Expenses Table */}
        <div className="mt-7">
          <div className="print-section-head flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {lang === 'bn' ? '২. দৈনিক খরচ (তারিখ অনুযায়ী)' : '2. Daily Expenses (By Date)'}
            </h3>
            <span className="text-xs font-semibold text-rose-600 tabular-nums">
              {lang === 'bn' ? 'মোট খরচ:' : 'Total:'} {formatBDT(rangeExpensesTotal, lang)}
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'তারিখ ও বার' : 'Date & Day'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'খাত' : 'Category'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'বিবরণ' : 'Note'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'টাকা' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rangeExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-slate-400">
                      {lang === 'bn' ? 'এই তারিখে কোনো খরচ নেই' : 'No expenses in selected dates'}
                    </td>
                  </tr>
                ) : (
                  rangeExpenses.map((ex) => {
                    const dt = formatDateDetails(ex.date, lang);
                    const detail = ex.description || '';
                    return (
                      <tr key={ex.id}>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">
                          {dt.dayNum} {dt.monthName} {dt.year} ({dt.dayName})
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">{ex.category || '-'}</td>
                        <td className="py-2 px-3 text-slate-600">{detail || '-'}</td>
                        <td className="py-2 px-3 text-right font-semibold text-rose-600 tabular-nums font-mono">
                          {formatBDT(ex.amount, lang)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {rangeExpenses.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                    <td colSpan={3} className="py-2 px-3">
                      {lang === 'bn' ? `মোট (${rangeExpenses.length}টি খরচ)` : `Total (${rangeExpenses.length} entries)`}
                    </td>
                    <td className="py-2 px-3 text-right text-rose-600 tabular-nums font-mono">
                      {formatBDT(rangeExpensesTotal, lang)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Section 4: Shop Dues Table */}
        <div className="mt-7">
          <div className="print-section-head flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {lang === 'bn' ? '৩. দোকান বাকি (তারিখ অনুযায়ী)' : '3. Shop Dues (By Date)'}
            </h3>
            <span className="text-xs font-semibold text-amber-700 tabular-nums">
              {lang === 'bn'
                ? `মোট: ${formatBDT(rangeShopDuesTotals.totalAdded, lang)} · বাকি: ${formatBDT(rangeShopDuesTotals.totalRemaining, lang)}`
                : `Total: ${formatBDT(rangeShopDuesTotals.totalAdded, lang)} · Due: ${formatBDT(rangeShopDuesTotals.totalRemaining, lang)}`}
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'দোকানদার' : 'Shopkeeper'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'কি নিয়েছেন' : 'Items'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'মোট টাকা' : 'Amount'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'পরিশোধ' : 'Paid'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'বাকি / অবস্থা' : 'Due / Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rangeShopDues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-slate-400">
                      {lang === 'bn' ? 'এই তারিখে কোনো দোকান বাকি নেই' : 'No shop dues in selected dates'}
                    </td>
                  </tr>
                ) : (
                  rangeShopDues.map((d) => {
                    const dt = formatDateDetails(d.date, lang);
                    const amt = Number(d.amount) || 0;
                    const paid = d.isSettled ? amt : Number(d.paidAmount) || 0;
                    const rem = d.isSettled ? 0 : Math.max(0, amt - paid);
                    return (
                      <tr key={d.id}>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">
                          {dt.dayNum} {dt.monthName} {dt.year}
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-900">{d.shopName}</div>
                          {d.shopPhone && <div className="text-[11px] text-slate-500">{d.shopPhone}</div>}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{d.items || '-'}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-mono">
                          {formatBDT(amt, lang)}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-mono text-emerald-700">
                          {formatBDT(paid, lang)}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold tabular-nums font-mono">
                          {d.isSettled ? (
                            <span className="text-emerald-700">{t.paid}</span>
                          ) : (
                            <span className="text-rose-600">{formatBDT(rem, lang)}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {rangeShopDues.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                    <td colSpan={3} className="py-2 px-3">
                      {lang === 'bn' ? `মোট (${rangeShopDues.length}টি)` : `Total (${rangeShopDues.length})`}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono">
                      {formatBDT(rangeShopDuesTotals.totalAdded, lang)}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono text-emerald-700">
                      {formatBDT(rangeShopDuesTotals.totalPaid, lang)}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-mono text-rose-600">
                      {formatBDT(rangeShopDuesTotals.totalRemaining, lang)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Section 5: Loans Table */}
        <div className="mt-7">
          <div className="print-section-head flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {lang === 'bn' ? '৪. ঋণ দেওয়া ও নেওয়া (তারিখ অনুযায়ী)' : '4. Loans Given & Taken (By Date)'}
            </h3>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {lang === 'bn'
                ? `ধার দিয়া: ${formatBDT(rangeLoanTotals.givenTotal, lang)} · ধার নিয়া: ${formatBDT(rangeLoanTotals.takenTotal, lang)}`
                : `Given: ${formatBDT(rangeLoanTotals.givenTotal, lang)} · Taken: ${formatBDT(rangeLoanTotals.takenTotal, lang)}`}
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'ব্যক্তির নাম' : 'Person'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'টাকা' : 'Amount'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'নোট' : 'Note'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rangeLoans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-slate-400">
                      {lang === 'bn' ? 'এই তারিখে কোনো ঋণের হিসাব নেই' : 'No loan entries in selected dates'}
                    </td>
                  </tr>
                ) : (
                  rangeLoans.map((ln) => {
                    const dt = formatDateDetails(ln.date, lang);
                    const isGiven = ln.type === 'given';
                    return (
                      <tr key={ln.id}>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">
                          {dt.dayNum} {dt.monthName} {dt.year}
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-900">{ln.personName}</div>
                          {ln.personPhone && <div className="text-[11px] text-slate-500">{ln.personPhone}</div>}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap font-semibold">
                          <span className={isGiven ? 'text-[#006A4E]' : 'text-[#F42A41]'}>
                            {isGiven
                              ? lang === 'bn'
                                ? 'ধার দিলাম'
                                : 'Given'
                              : lang === 'bn'
                                ? 'ধার নিলাম'
                                : 'Taken'}
                          </span>
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-semibold tabular-nums font-mono ${
                            isGiven ? 'text-[#006A4E]' : 'text-[#F42A41]'
                          }`}
                        >
                          {formatBDT(ln.amount, lang)}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{ln.note || '-'}</td>
                        <td className="py-2 px-3 text-right">
                          <span className={ln.isSettled ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
                            {ln.isSettled ? t.settled : t.active}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {rangeLoans.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                    <td colSpan={3} className="py-2 px-3">
                      {lang === 'bn' ? `মোট (${rangeLoans.length}টি লেনদেন)` : `Total (${rangeLoans.length} entries)`}
                    </td>
                    <td colSpan={3} className="py-2 px-3 text-right tabular-nums font-mono">
                      <span className="text-[#006A4E] mr-3">
                        {lang === 'bn' ? 'দিয়া:' : 'Given:'} {formatBDT(rangeLoanTotals.givenTotal, lang)}
                      </span>
                      <span className="text-[#F42A41]">
                        {lang === 'bn' ? 'নিয়া:' : 'Taken:'} {formatBDT(rangeLoanTotals.takenTotal, lang)}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Date Range Selection Popup Modal */}
      {dateModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0F4C5C] dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'PDF তারিখ সিলেক্ট করুন' : 'Select PDF Date Range'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'কোন তারিখের হিসাব দিয়ে PDF তৈরি করবেন তা বেছে নিন'
                      : 'Choose the period for your PDF report'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDateModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 4 Date Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectPreset('this_month')}
                className={`min-h-[56px] text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                  draftPreset === 'this_month'
                    ? 'border-[#006A4E] bg-[#006A4E]/10 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-bold">{lang === 'bn' ? 'এই মাস' : 'This Month'}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'চলতি মাসের ১ তারিখ থেকে আজ পর্যন্ত' : '1st of this month to today'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPreset('last_month')}
                className={`min-h-[56px] text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                  draftPreset === 'last_month'
                    ? 'border-[#006A4E] bg-[#006A4E]/10 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-bold">{lang === 'bn' ? 'গত মাস' : 'Last Month'}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'আগের মাসের পুরো মাস' : 'Entire previous month'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPreset('last_10_days')}
                className={`min-h-[56px] text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                  draftPreset === 'last_10_days'
                    ? 'border-[#006A4E] bg-[#006A4E]/10 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-bold">{lang === 'bn' ? 'গত ১০ দিন' : 'Last 10 Days'}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'আজ থেকে পেছনে ১০ দিন' : 'Last 10 days from today'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPreset('custom')}
                className={`min-h-[56px] text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                  draftPreset === 'custom'
                    ? 'border-[#006A4E] bg-[#006A4E]/10 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-bold">
                  {lang === 'bn' ? 'নিজের মতো তারিখ সেট করুন' : 'Custom Date Range'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'কাস্টম — যত দিন ইচ্ছা বাছুন' : 'Custom — any number of days'}
                </div>
              </button>
            </div>

            {/* Custom Calendar From / To Fields (visible clearly whenever custom or editable directly) */}
            {draftPreset === 'custom' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {lang === 'bn' ? 'থেকে (From)' : 'From'}
                    </label>
                    <input
                      type="date"
                      value={draftFrom}
                      onChange={(e) => handleDraftFromChange(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {lang === 'bn' ? 'পর্যন্ত (To)' : 'To'}
                    </label>
                    <input
                      type="date"
                      value={draftTo}
                      onChange={(e) => handleDraftToChange(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? '৫ দিন, ১০ দিন, ১৫ দিন, ২০ দিন, ১ মাস বা যত দিন চান বাছতে পারবেন।'
                    : 'Choose 5 days, 10 days, 15 days, 1 month, or any duration with no limit.'}
                </p>
              </div>
            )}

            {!isDraftRangeValid && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {lang === 'bn'
                  ? 'শুরুর তারিখ অবশ্যই শেষের তারিখের আগে বা সমান হতে হবে।'
                  : 'Start date must be on or before end date.'}
              </div>
            )}

            {/* Toggle whether monthly base salary & bonuses are included in Total Income */}
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 cursor-pointer bg-white dark:bg-slate-950">
              <input
                type="checkbox"
                checked={draftIncludeSalary}
                onChange={(e) => setDraftIncludeSalary(e.target.checked)}
                className="w-4 h-4 accent-[#006A4E] rounded"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn'
                  ? 'মোট আয়ের সাথে মাসিক মূল বেতন ও বোনাস যোগ রাখুন'
                  : 'Include monthly basic salary & bonuses in total income'}
              </span>
            </label>

            {/* Live Range Summary Preview */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'bn' ? 'নির্বাচিত তারিখ:' : 'Selected Dates:'}{' '}
                  <span className="text-[#006A4E] dark:text-emerald-400">
                    {isDraftRangeValid
                      ? `${formatShortSlashDate(draftFrom, lang)} ${lang === 'bn' ? 'থেকে' : 'to'} ${formatShortSlashDate(draftTo, lang)}`
                      : '-'}
                  </span>
                </div>
                {isDraftRangeValid && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {toLocaleDigits(String(draftDayCount), lang)} {lang === 'bn' ? 'দিন' : 'days'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট আয়' : 'Total Income'}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono">
                    {formatBDT(previewSummary.grandTotalIncome, lang)}
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'মোট খরচ' : 'Total Expense'}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-[#F42A41] dark:text-rose-400 tabular-nums font-mono">
                    {formatBDT(previewExpenses, lang)}
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'ওভারটাইম' : 'Overtime'}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white tabular-nums font-mono">
                    {previewSummary.totalOtHours} {lang === 'bn' ? 'ঘ.' : 'h'} · {formatBDT(previewSummary.totalOtPay, lang)}
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'দোকান বাকি' : 'Shop Dues'}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums font-mono">
                    {formatBDT(previewShopDues.totalRemaining, lang)}
                  </div>
                </div>

                <div className="col-span-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'ঋণ (দিয়া / নিয়া)' : 'Loans (Given / Taken)'}
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums font-mono">
                    <span className="text-[#006A4E] dark:text-emerald-400 mr-2">
                      {lang === 'bn' ? 'দিয়া:' : 'G:'} {formatBDT(previewLoans.givenTotal, lang)}
                    </span>
                    <span className="text-[#F42A41] dark:text-rose-400">
                      {lang === 'bn' ? 'নিয়া:' : 'T:'} {formatBDT(previewLoans.takenTotal, lang)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDateModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={!isDraftRangeValid}
                onClick={handleApplyPreviewOnly}
                className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50"
              >
                {lang === 'bn' ? 'প্রিভিউ দেখুন' : 'Apply View'}
              </button>
              <button
                type="button"
                disabled={!isDraftRangeValid}
                onClick={handleApplyAndPrint}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#006A4E] hover:bg-[#005840] px-5 text-xs font-bold text-white disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                <span>{lang === 'bn' ? 'পিডিএফ ডাউনলোড করুন' : 'Download PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
