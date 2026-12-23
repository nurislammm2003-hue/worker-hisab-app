import {
  CheckSquare,
  Edit3,
  FileText,
  Plus,
  Settings2,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatBDT, formatDateDetails, formatMonthLabel, roundMoney, TEXT } from '../i18n';
import { WorkLog, WorkStatus } from '../types';
import {
  calculateDailyEntryPay,
  calculateMonthlySummary,
  getTodayISO,
} from '../utils/salaryCalc';
import { ColorfulField } from './ColorfulField';
import { KeyboardSafeModal } from './KeyboardSafeModal';

export function HisabView() {
  const { lang, bundle, selectedMonth, saveWorkLog, deleteWorkLog, setSubPage } = useApp();
  const t = TEXT[lang];

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [date, setDate] = useState(getTodayISO());
  const [status, setStatus] = useState<WorkStatus>('present');
  const [otHours, setOtHours] = useState('2');
  const [nightBill, setNightBill] = useState(false);
  const [tiffinBill, setTiffinBill] = useState(false);
  const [extraIncome, setExtraIncome] = useState('0');
  const [note, setNote] = useState('');

  const summary = useMemo(
    () => calculateMonthlySummary(bundle.workLogs, bundle.config, selectedMonth),
    [bundle.workLogs, bundle.config, selectedMonth]
  );

  const monthLogs = useMemo(
    () =>
      bundle.workLogs
        .filter((l) => l.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [bundle.workLogs, selectedMonth]
  );

  const openNewModal = () => {
    setEditingId(null);
    setDate(getTodayISO());
    setStatus('present');
    setOtHours('2');
    setNightBill(false);
    setTiffinBill(false);
    setExtraIncome('0');
    setNote('');
    setModalOpen(true);
  };

  const openEditModal = (log: WorkLog) => {
    setEditingId(log.id);
    setDate(log.date);
    setStatus(log.status);
    setOtHours(String(log.otHours));
    setNightBill(log.nightBill);
    setTiffinBill(log.tiffinBill);
    setExtraIncome(String(log.extraIncome || 0));
    setNote(log.note || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveWorkLog(
      {
        date,
        status,
        otHours: Number(otHours) || 0,
        nightBill,
        tiffinBill,
        extraIncome: Number(extraIncome) || 0,
        note,
      },
      editingId || undefined
    );
    setModalOpen(false);
  };

  const liveOtCalc = roundMoney((Number(otHours) || 0) * (Number(bundle.config.otRatePerHour) || 0));
  const liveNightCalc = nightBill ? roundMoney(Number(bundle.config.nightBillAmount) || 0) : 0;
  const liveTiffinCalc = tiffinBill ? roundMoney(Number(bundle.config.tiffinBillAmount) || 0) : 0;
  const liveDailyTotal = roundMoney(liveOtCalc + liveNightCalc + liveTiffinCalc + (Number(extraIncome) || 0));

  const selectedDateDetails = formatDateDetails(date, lang);

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {formatMonthLabel(selectedMonth, lang)} · {t.navHisab}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? `ওটি রেট: ${formatBDT(bundle.config.otRatePerHour, lang)}/ঘন্টা · নাইট: ${formatBDT(bundle.config.nightBillAmount, lang)} · টিফিন: ${formatBDT(bundle.config.tiffinBillAmount, lang)}`
              : `OT: ${formatBDT(bundle.config.otRatePerHour, lang)}/hr · Night: ${formatBDT(bundle.config.nightBillAmount, lang)} · Tiffin: ${formatBDT(bundle.config.tiffinBillAmount, lang)}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubPage('salary_settings')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-4 h-4" />
            <span>{lang === 'bn' ? 'রেট সেটিংস' : 'Rates'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubPage('pdf_ledger')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#0c3c49] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন হিসাব' : 'Add Entry'}</span>
          </button>
        </div>
      </div>

      {/* Auto-calculated Salary Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.otHours}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {summary.totalOtHours} <span className="text-sm font-normal">{lang === 'bn' ? 'ঘন্টা' : 'hrs'}</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            = {formatBDT(summary.totalOtPay, lang)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.nightBill}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {formatBDT(summary.totalNightBill, lang)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.nightBillCount} {lang === 'bn' ? 'রাত' : 'nights'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.tiffinBill}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {formatBDT(summary.totalTiffinBill, lang)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.tiffinBillCount} {lang === 'bn' ? 'দিন' : 'days'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F4C5C] text-white p-4">
          <div className="text-xs text-teal-100">{t.totalIncome}</div>
          <div className="mt-1 text-2xl font-bold tabular-nums font-mono">
            {formatBDT(summary.grandTotalIncome, lang)}
          </div>
          <div className="mt-1 text-xs text-teal-100/90">
            {lang === 'bn' ? 'মূল + ওটি + বিল + বোনাস' : 'Basic + OT + Bills + Bonus'}
          </div>
        </div>
      </div>

      {/* Full Bonus & Salary Summary Strip */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
        <div>
          <span className="text-slate-500 dark:text-slate-400">{t.basicSalary}:</span>{' '}
          <strong className="tabular-nums text-slate-900 dark:text-white">
            {formatBDT(summary.basicSalary, lang)}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400">{t.attendanceBonus}:</span>{' '}
          <strong className="tabular-nums text-slate-900 dark:text-white">
            {formatBDT(summary.attendanceBonus, lang)}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400">{t.productionBonus}:</span>{' '}
          <strong className="tabular-nums text-slate-900 dark:text-white">
            {formatBDT(summary.productionBonus, lang)}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400">{t.otherBonuses}:</span>{' '}
          <strong className="tabular-nums text-slate-900 dark:text-white">
            {formatBDT(summary.otherBonusesTotal, lang)}
          </strong>
        </div>
      </div>

      {/* Daily Records List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'প্রতিদিনের কাজের বিবরণ' : 'Daily Work Ledger'} ({monthLogs.length})
          </h3>
        </div>

        {monthLogs.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'এই মাসে এখনো কোনো দিনের হিসাব যোগ করা হয়নি। উপরের "নতুন হিসাব" বাটনে ক্লিক করে শুরু করুন।'
                : 'No daily entries for this month yet. Tap "Add Entry" above to begin.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {monthLogs.map((log) => {
              const dt = formatDateDetails(log.date, lang);
              const otMoney = roundMoney((Number(log.otHours) || 0) * (Number(bundle.config.otRatePerHour) || 0));
              const dailyPay = calculateDailyEntryPay(log, bundle.config);
              const statusLabel =
                log.status === 'present'
                  ? t.present
                  : log.status === 'leave'
                    ? t.leave
                    : log.status === 'absent'
                      ? t.absent
                      : t.holiday;

              return (
                <div
                  key={log.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <span>{dt.dayName}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span>
                        {dt.dayNum} {dt.monthName} {dt.year}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          log.status === 'absent'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <span>
                        {t.otHours}: <strong className="tabular-nums">{log.otHours}</strong> ({formatBDT(otMoney, lang)})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.nightBill}: <strong>{log.nightBill ? t.yes : t.no}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.tiffinBill}: <strong>{log.tiffinBill ? t.yes : t.no}</strong>
                      </span>
                      {log.extraIncome > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t.extraIncome}: <strong>{formatBDT(log.extraIncome, lang)}</strong>
                          </span>
                        </>
                      )}
                    </div>

                    {log.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                        {log.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums font-mono">
                      +{formatBDT(dailyPay, lang)}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(log)}
                        aria-label={t.edit}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWorkLog(log.id)}
                        aria-label={t.delete}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Keyboard-Safe Compact Modal */}
      <KeyboardSafeModal open={modalOpen} maxWidthClass="sm:max-w-lg">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editingId
              ? lang === 'bn'
                ? 'হিসাব এডিট করুন'
                : 'Edit Work Entry'
              : lang === 'bn'
                ? 'আজকের ওভারটাইম ও বিল লিখুন'
                : 'Log Today Work & OT'}
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'তারিখ' : 'Date'}
            </label>
            <ColorfulField emoji="📅" color="indigo">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
            <p className="mt-0.5 text-[11px] font-medium text-[#0F4C5C] dark:text-teal-400">
              {selectedDateDetails.fullLabel}
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'হাজিরার অবস্থা' : 'Attendance Status'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(['present', 'leave', 'absent', 'holiday'] as WorkStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
                    status === st
                      ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {t.otHours}
              </label>
              <ColorfulField emoji="⏰" color="blue">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  max="24"
                  value={otHours}
                  onChange={(e) => setOtHours(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                = {formatBDT(liveOtCalc, lang)} ({formatBDT(bundle.config.otRatePerHour, lang)}/hr)
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {t.extraIncome} (৳)
              </label>
              <ColorfulField emoji="💵" color="emerald">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={extraIncome}
                  onChange={(e) => setExtraIncome(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
          </div>

          {/* Night Bill & Tiffin Bill Checkboxes */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNightBill((v) => !v)}
              className={`min-h-[42px] flex items-center justify-between px-2.5 rounded-lg border-[1.5px] text-left transition-colors ${
                nightBill
                  ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-950 dark:text-purple-200'
                  : 'bg-purple-50/40 dark:bg-slate-800 border-purple-200 dark:border-purple-800/60 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-900/60 border border-purple-200/80 flex items-center justify-center text-[11px] leading-none shrink-0"
                >
                  🌙
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{t.nightBill}</div>
                  <div className="text-[10px] opacity-80 tabular-nums">
                    +{formatBDT(bundle.config.nightBillAmount, lang)}
                  </div>
                </div>
              </div>
              {nightBill ? (
                <CheckSquare className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTiffinBill((v) => !v)}
              className={`min-h-[42px] flex items-center justify-between px-2.5 rounded-lg border-[1.5px] text-left transition-colors ${
                tiffinBill
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-950 dark:text-amber-200'
                  : 'bg-amber-50/40 dark:bg-slate-800 border-amber-200 dark:border-amber-800/60 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/60 border border-amber-200/80 flex items-center justify-center text-[11px] leading-none shrink-0"
                >
                  🍱
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{t.tiffinBill}</div>
                  <div className="text-[10px] opacity-80 tabular-nums">
                    +{formatBDT(bundle.config.tiffinBillAmount, lang)}
                  </div>
                </div>
              </div>
              {tiffinBill ? (
                <CheckSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'বিবরণ / নোট (ঐচ্ছিক)' : 'Note / Details (Optional)'}
            </label>
            <ColorfulField emoji="📝" color="teal">
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: লাইন-৪ শিপমেন্ট কাজ' : 'e.g. Line 4 shipment'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          {/* Live Calculation Preview */}
          <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {lang === 'bn' ? 'আজকের অতিরিক্ত মোট টাকা:' : 'Daily OT & Bills Total:'}
            </span>
            <span className="text-sm font-bold text-[#0F4C5C] dark:text-teal-300 tabular-nums font-mono">
              {formatBDT(liveDailyTotal, lang)}
            </span>
          </div>

          <div className="flex gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[40px] rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0c3c49] transition-colors"
            >
              {t.save}
            </button>
          </div>
        </form>
      </KeyboardSafeModal>
    </div>
  );
}
