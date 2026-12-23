import { ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { TEXT } from '../i18n';
import { OtherBonus } from '../types';
import { ColorfulField } from './ColorfulField';

export function SalarySettingsView() {
  const { lang, bundle, updateSalaryConfig, setSubPage } = useApp();
  const t = TEXT[lang];

  const [basicSalary, setBasicSalary] = useState(String(bundle.config.basicSalary || 0));
  const [otRatePerHour, setOtRatePerHour] = useState(String(bundle.config.otRatePerHour || 0));
  const [nightBillAmount, setNightBillAmount] = useState(String(bundle.config.nightBillAmount || 0));
  const [tiffinBillAmount, setTiffinBillAmount] = useState(String(bundle.config.tiffinBillAmount || 0));
  const [attendanceBonus, setAttendanceBonus] = useState(String(bundle.config.attendanceBonus || 0));
  const [productionBonus, setProductionBonus] = useState(String(bundle.config.productionBonus || 0));
  const [incomeTarget, setIncomeTarget] = useState(String(bundle.config.incomeTarget || 30000));
  const [expenseTarget, setExpenseTarget] = useState(String(bundle.config.expenseTarget || 20000));
  const [otherBonuses, setOtherBonuses] = useState<OtherBonus[]>(bundle.config.otherBonuses || []);

  const [newBonusName, setNewBonusName] = useState('');
  const [newBonusAmount, setNewBonusAmount] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const handleAddBonus = () => {
    if (!newBonusName.trim()) return;
    const amt = Math.round(((Number(newBonusAmount) || 0) + Number.EPSILON) * 100) / 100;
    setOtherBonuses((prev) => [
      ...prev,
      { id: `bn_${Date.now()}`, name: newBonusName.trim().slice(0, 80), amount: amt },
    ]);
    setNewBonusName('');
    setNewBonusAmount('');
  };

  const handleRemoveBonus = (id: string) => {
    setOtherBonuses((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSalaryConfig({
      basicSalary: Number(basicSalary) || 0,
      otRatePerHour: Number(otRatePerHour) || 0,
      nightBillAmount: Number(nightBillAmount) || 0,
      tiffinBillAmount: Number(tiffinBillAmount) || 0,
      attendanceBonus: Number(attendanceBonus) || 0,
      productionBonus: Number(productionBonus) || 0,
      incomeTarget: Number(incomeTarget) || 0,
      expenseTarget: Number(expenseTarget) || 0,
      otherBonuses,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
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
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.salarySettings}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'এখানে একবার আপনার বেতন ও বিল সেভ করলে প্রতিদিন অটো হিসাব হবে'
              : 'Save your salary rates once; daily OT and bills auto-calculate from these rates'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.basicSalary} (৳)
            </label>
            <ColorfulField emoji="💰" color="emerald">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={basicSalary}
                onChange={(e) => setBasicSalary(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {lang === 'bn' ? 'ওভারটাইম ১ ঘন্টা কত টাকা' : 'Overtime Rate / Hour'} (৳)
            </label>
            <ColorfulField emoji="⏰" color="blue">
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder="যেমন: 102.38"
                value={otRatePerHour}
                onChange={(e) => setOtRatePerHour(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.nightBill} (৳)
            </label>
            <ColorfulField emoji="🌙" color="purple">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={nightBillAmount}
                onChange={(e) => setNightBillAmount(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.tiffinBill} (৳)
            </label>
            <ColorfulField emoji="🍱" color="yellow">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={tiffinBillAmount}
                onChange={(e) => setTiffinBillAmount(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.attendanceBonus} (৳)
            </label>
            <ColorfulField emoji="✅" color="orange">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={attendanceBonus}
                onChange={(e) => setAttendanceBonus(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.productionBonus} (৳)
            </label>
            <ColorfulField emoji="🏭" color="pink">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={productionBonus}
                onChange={(e) => setProductionBonus(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
        </div>

        {/* Custom / Other Bonuses */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অন্যান্য বোনাস যোগ করুন' : 'Other Custom Bonuses'}
          </h3>

          {otherBonuses.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {otherBonuses.map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{b.name}</div>
                    <div className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      ৳{b.amount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBonus(b.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <ColorfulField emoji="🎁" color="orange" className="sm:col-span-6">
              <input
                type="text"
                value={newBonusName}
                onChange={(e) => setNewBonusName(e.target.value)}
                placeholder={lang === 'bn' ? 'বোনাসের নাম (যেমন: ঈদ বোনাস)' : 'Bonus name'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
              />
            </ColorfulField>
            <ColorfulField emoji="💵" color="pink" className="sm:col-span-3">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={newBonusAmount}
                onChange={(e) => setNewBonusAmount(e.target.value)}
                placeholder={lang === 'bn' ? 'টাকা' : 'Amount'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
            <button
              type="button"
              onClick={handleAddBonus}
              className="sm:col-span-3 h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="w-4 h-4" />
              <span>{t.add}</span>
            </button>
          </div>
        </div>

        {/* Monthly Targets */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.incomeTarget} (৳)
            </label>
            <ColorfulField emoji="🎯" color="teal">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={incomeTarget}
                onChange={(e) => setIncomeTarget(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.expenseTarget} (৳)
            </label>
            <ColorfulField emoji="🎯" color="rose">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={expenseTarget}
                onChange={(e) => setExpenseTarget(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          {savedToast ? (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              <span>{lang === 'bn' ? 'সেটিংস সেভ হয়েছে!' : 'Settings saved!'}</span>
            </div>
          ) : (
            <div />
          )}
          <button
            type="submit"
            className="min-h-[48px] px-8 rounded-xl bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0c3c49] transition-colors"
          >
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
}
