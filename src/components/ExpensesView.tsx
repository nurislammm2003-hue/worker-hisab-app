import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Edit3,
  Folder,
  HandCoins,
  Phone,
  Plus,
  Store,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatBDT, formatDateDetails, formatMonthLabel, roundMoney, TEXT } from '../i18n';
import { ExpenseEntry, LoanEntry, LoanType, ShopDueEntry } from '../types';
import {
  calculateLoanTotals,
  calculateMonthExpenses,
  calculateMonthlySummary,
  calculateOutstandingDues,
  getTodayISO,
} from '../utils/salaryCalc';
import { ColorfulField } from './ColorfulField';
import { KeyboardSafeModal } from './KeyboardSafeModal';

type ExpenseSubTab = 'expenses' | 'dues' | 'loans';

const EXPENSE_CATEGORIES = [
  'বাজার ও খাবার',
  'বাসা ভাড়া',
  'যাতায়াত',
  'চিকিৎসা',
  'পরিবারে পাঠানো',
  'মোবাইল ও ইন্টারনেট',
  'অন্যান্য',
];

export function ExpensesView() {
  const {
    lang,
    selectedMonth,
    bundle,
    saveExpense,
    deleteExpense,
    saveShopDue,
    deleteShopDue,
    saveLoan,
    deleteLoan,
  } = useApp();
  const t = TEXT[lang];

  const [subTab, setSubTab] = useState<ExpenseSubTab>('expenses');
  const [loanFilter, setLoanFilter] = useState<'all' | 'given' | 'taken'>('all');

  // Expense Modal State
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Shopkeeper Folder & Baki State
  const [selectedShopKey, setSelectedShopKey] = useState<string | null>(null);

  // Simple 2-field "+ Add Baki" Modal State (inside folder)
  const [addBakiOpen, setAddBakiOpen] = useState(false);
  const [bakiItems, setBakiItems] = useState('');
  const [bakiAmount, setBakiAmount] = useState('');
  const [bakiDate, setBakiDate] = useState(getTodayISO());
  const [showBakiDatePicker, setShowBakiDatePicker] = useState(false);

  // New Shopkeeper Folder Modal State
  const [newShopModalOpen, setNewShopModalOpen] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newShopPhone, setNewShopPhone] = useState('');
  const [newShopItems, setNewShopItems] = useState('');
  const [newShopAmount, setNewShopAmount] = useState('');

  // Edit Existing Entry Modal State
  const [dueModalOpen, setDueModalOpen] = useState(false);
  const [editingDueId, setEditingDueId] = useState<string | null>(null);
  const [shopName, setShopName] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopItems, setShopItems] = useState('');
  const [shopAmount, setShopAmount] = useState('');
  const [shopPaid, setShopPaid] = useState('0');
  const [shopDate, setShopDate] = useState(getTodayISO());

  // Loan Folder & Modal State
  const [selectedLoanPersonKey, setSelectedLoanPersonKey] = useState<string | null>(null);
  const [repayModalOpen, setRepayModalOpen] = useState(false);
  const [repayDirection, setRepayDirection] = useState<LoanType>('given');
  const [repayAmount, setRepayAmount] = useState('');
  const [repayDate, setRepayDate] = useState(getTodayISO());
  const [repayNote, setRepayNote] = useState('');

  // Quick Inside-Folder Loan Modal (Only Amount + Note, auto-today)
  const [quickLoanOpen, setQuickLoanOpen] = useState(false);
  const [quickLoanType, setQuickLoanType] = useState<LoanType>('given');
  const [quickLoanAmount, setQuickLoanAmount] = useState('');
  const [quickLoanNote, setQuickLoanNote] = useState('');
  const [quickLoanDate, setQuickLoanDate] = useState(getTodayISO());
  const [showQuickLoanDatePicker, setShowQuickLoanDatePicker] = useState(false);

  // New Person Folder Modal
  const [newPersonModalOpen, setNewPersonModalOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');

  // Global / Edit Loan Modal State
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [loanType, setLoanType] = useState<LoanType>('given');
  const [personName, setPersonName] = useState('');
  const [personPhone, setPersonPhone] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState(getTodayISO());
  const [loanNote, setLoanNote] = useState('');
  const [addingInlinePerson, setAddingInlinePerson] = useState(false);

  const monthExpenses = useMemo(
    () =>
      bundle.expenses
        .filter((e) => e.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [bundle.expenses, selectedMonth]
  );

  const salarySummary = useMemo(
    () => calculateMonthlySummary(bundle.workLogs, bundle.config, selectedMonth),
    [bundle.workLogs, bundle.config, selectedMonth]
  );

  const totalMonthExpense = useMemo(
    () => calculateMonthExpenses(bundle.expenses, selectedMonth),
    [bundle.expenses, selectedMonth]
  );

  const netBalance = roundMoney(salarySummary.grandTotalIncome - totalMonthExpense);

  const totalShopDue = useMemo(
    () => calculateOutstandingDues(bundle.shopDues),
    [bundle.shopDues]
  );

  // Group Shop Dues into Shopkeeper Folders
  const shopFolders = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        totalRemaining: number;
        totalAmount: number;
        activeCount: number;
        latestDate: string;
        entries: ShopDueEntry[];
      }
    >();

    for (const due of bundle.shopDues) {
      const displayName = (due.shopName || 'দোকান').trim();
      const key = displayName.toLowerCase();
      const remaining = due.isSettled
        ? 0
        : Math.max(0, (Number(due.amount) || 0) - (Number(due.paidAmount) || 0));

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: displayName,
          phone: due.shopPhone || '',
          totalRemaining: remaining,
          totalAmount: Number(due.amount) || 0,
          activeCount: due.isSettled || remaining <= 0 ? 0 : 1,
          latestDate: due.date || '',
          entries: [due],
        });
      } else {
        existing.totalRemaining = roundMoney(existing.totalRemaining + remaining);
        existing.totalAmount = roundMoney(existing.totalAmount + (Number(due.amount) || 0));
        if (!due.isSettled && remaining > 0) existing.activeCount += 1;
        if (!existing.phone && due.shopPhone) existing.phone = due.shopPhone;
        if (due.date > existing.latestDate) existing.latestDate = due.date;
        existing.entries.push(due);
      }
    }

    const list = Array.from(map.values());
    for (const folder of list) {
      folder.entries.sort((a, b) => {
        const dateCmp = (b.date || '').localeCompare(a.date || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });
    }

    list.sort((a, b) => {
      if ((a.totalRemaining > 0) !== (b.totalRemaining > 0)) {
        return a.totalRemaining > 0 ? -1 : 1;
      }
      return b.latestDate.localeCompare(a.latestDate);
    });

    return list;
  }, [bundle.shopDues]);

  const activeShopFolder = useMemo(
    () => (selectedShopKey ? shopFolders.find((f) => f.key === selectedShopKey) || null : null),
    [shopFolders, selectedShopKey]
  );

  const loanTotals = useMemo(() => calculateLoanTotals(bundle.loans), [bundle.loans]);

  // Group Loans into Individual Person Folders (unlimited people)
  const loanPersonFolders = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        givenActive: number;
        takenActive: number;
        netBalance: number;
        latestDate: string;
        entries: LoanEntry[];
      }
    >();

    for (const loan of bundle.loans) {
      const displayName = (loan.personName || 'নাম').trim();
      const key = displayName.toLowerCase();
      const amt = Number(loan.amount) || 0;
      const givenAdd = !loan.isSettled && loan.type === 'given' ? amt : 0;
      const takenAdd = !loan.isSettled && loan.type === 'taken' ? amt : 0;

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: displayName,
          phone: loan.personPhone || '',
          givenActive: roundMoney(givenAdd),
          takenActive: roundMoney(takenAdd),
          netBalance: roundMoney(givenAdd - takenAdd),
          latestDate: loan.date || '',
          entries: [loan],
        });
      } else {
        existing.givenActive = roundMoney(existing.givenActive + givenAdd);
        existing.takenActive = roundMoney(existing.takenActive + takenAdd);
        existing.netBalance = roundMoney(existing.givenActive - existing.takenActive);
        if (!existing.phone && loan.personPhone) existing.phone = loan.personPhone;
        if ((loan.date || '') > existing.latestDate) existing.latestDate = loan.date || '';
        existing.entries.push(loan);
      }
    }

    const list = Array.from(map.values());
    for (const folder of list) {
      folder.entries.sort((a, b) => {
        const dateCmp = (b.date || '').localeCompare(a.date || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });
    }

    list.sort((a, b) => {
      const aActive = a.givenActive > 0 || a.takenActive > 0;
      const bActive = b.givenActive > 0 || b.takenActive > 0;
      if (aActive !== bActive) return aActive ? -1 : 1;
      return b.latestDate.localeCompare(a.latestDate);
    });

    return list;
  }, [bundle.loans]);

  const filteredLoanFolders = useMemo(() => {
    if (loanFilter === 'given') return loanPersonFolders.filter((f) => f.givenActive > 0);
    if (loanFilter === 'taken') return loanPersonFolders.filter((f) => f.takenActive > 0);
    return loanPersonFolders;
  }, [loanPersonFolders, loanFilter]);

  const activeLoanFolder = useMemo(
    () =>
      selectedLoanPersonKey
        ? loanPersonFolders.find((f) => f.key === selectedLoanPersonKey) || null
        : null,
    [loanPersonFolders, selectedLoanPersonKey]
  );

  // Handlers: Expense
  const openExpModal = (exp?: ExpenseEntry) => {
    if (exp) {
      setEditingExpId(exp.id);
      setExpDate(exp.date);
      setExpCategory(exp.category);
      setExpDesc(exp.description);
      setExpAmount(String(exp.amount));
    } else {
      setEditingExpId(null);
      setExpDate(getTodayISO());
      setExpCategory(EXPENSE_CATEGORIES[0]);
      setExpDesc('');
      setExpAmount('');
    }
    setExpModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveExpense(
      {
        date: expDate,
        category: expCategory,
        whereSpent: '',
        description: expDesc,
        amount: Number(expAmount) || 0,
      },
      editingExpId || undefined
    );
    setExpModalOpen(false);
  };

  // Handlers: Shopkeeper Folder & Daily Baki
  const openNewShopModal = () => {
    setNewShopName('');
    setNewShopPhone('');
    setNewShopItems('');
    setNewShopAmount('');
    setNewShopModalOpen(true);
  };

  const handleCreateNewShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newShopName.trim();
    if (!cleanName) return;
    const amt = Number(newShopAmount) || 0;
    const cleanItems = newShopItems.trim();

    await saveShopDue({
      shopName: cleanName,
      shopPhone: newShopPhone.trim(),
      items: cleanItems,
      amount: amt,
      paidAmount: 0,
      date: getTodayISO(),
      isSettled: amt <= 0,
    });

    setNewShopModalOpen(false);
    setSelectedShopKey(cleanName.toLowerCase());
  };

  const openAddBakiModal = () => {
    setBakiItems('');
    setBakiAmount('');
    setBakiDate(getTodayISO());
    setShowBakiDatePicker(false);
    setAddBakiOpen(true);
  };

  const handleSaveQuickBaki = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShopFolder) return;
    const amt = Number(bakiAmount) || 0;
    if (amt <= 0) return;

    await saveShopDue({
      shopName: activeShopFolder.name,
      shopPhone: activeShopFolder.phone,
      items: bakiItems.trim(),
      amount: amt,
      paidAmount: 0,
      date: bakiDate || getTodayISO(),
      isSettled: false,
    });

    setAddBakiOpen(false);
  };

  const openDueModal = (due?: ShopDueEntry) => {
    if (due) {
      setEditingDueId(due.id);
      setShopName(due.shopName);
      setShopPhone(due.shopPhone);
      setShopItems(due.items);
      setShopAmount(String(due.amount));
      setShopPaid(String(due.paidAmount || 0));
      setShopDate(due.date);
    } else {
      setEditingDueId(null);
      setShopName(activeShopFolder?.name || '');
      setShopPhone(activeShopFolder?.phone || '');
      setShopItems('');
      setShopAmount('');
      setShopPaid('0');
      setShopDate(getTodayISO());
    }
    setDueModalOpen(true);
  };

  const handleSaveDue = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(shopAmount) || 0;
    const paid = Number(shopPaid) || 0;
    await saveShopDue(
      {
        shopName: shopName.trim() || 'দোকান',
        shopPhone: shopPhone.trim(),
        items: shopItems.trim(),
        amount: amt,
        paidAmount: paid,
        date: shopDate,
        isSettled: amt <= 0 || paid >= amt,
      },
      editingDueId || undefined
    );
    setDueModalOpen(false);
  };

  const toggleSettleDue = async (due: ShopDueEntry) => {
    await saveShopDue(
      {
        shopName: due.shopName,
        shopPhone: due.shopPhone,
        items: due.items,
        amount: due.amount,
        paidAmount: !due.isSettled ? due.amount : 0,
        date: due.date,
        isSettled: !due.isSettled,
      },
      due.id
    );
  };

  // Handlers: Person Loan Folders, Quick Entry, Repayment & Edit
  const openNewPersonModal = () => {
    setNewPersonName('');
    setNewPersonPhone('');
    setNewPersonModalOpen(true);
  };

  const handleCreateNewPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPersonName.trim();
    if (!cleanName) return;

    await saveLoan({
      type: 'given',
      personName: cleanName,
      personPhone: newPersonPhone.trim(),
      amount: 0,
      date: getTodayISO(),
      note: '',
      isSettled: true,
    });

    setNewPersonModalOpen(false);
    setSelectedLoanPersonKey(cleanName.toLowerCase());
  };

  const openQuickLoanModal = (type: LoanType) => {
    setQuickLoanType(type);
    setQuickLoanAmount('');
    setQuickLoanNote('');
    setQuickLoanDate(getTodayISO());
    setShowQuickLoanDatePicker(false);
    setQuickLoanOpen(true);
  };

  const handleSaveQuickLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLoanFolder) return;
    const amt = Number(quickLoanAmount) || 0;
    if (amt <= 0) return;

    await saveLoan({
      type: quickLoanType,
      personName: activeLoanFolder.name,
      personPhone: activeLoanFolder.phone,
      amount: amt,
      date: quickLoanDate || getTodayISO(),
      note: quickLoanNote.trim(),
      isSettled: false,
    });

    setQuickLoanOpen(false);
  };

  const openRepayModal = (direction: LoanType) => {
    if (!activeLoanFolder) return;
    const activeTotal =
      direction === 'given' ? activeLoanFolder.givenActive : activeLoanFolder.takenActive;
    setRepayDirection(direction);
    setRepayAmount(activeTotal > 0 ? String(activeTotal) : '');
    setRepayDate(getTodayISO());
    setRepayNote('');
    setRepayModalOpen(true);
  };

  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLoanFolder) return;
    let remainingToApply = roundMoney(Number(repayAmount) || 0);
    if (remainingToApply <= 0) return;

    const targetEntries = [...activeLoanFolder.entries]
      .filter((item) => !item.isSettled && item.type === repayDirection && Number(item.amount) > 0)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const dateTag = repayDate || getTodayISO();
    const extraNote = repayNote.trim();

    for (const item of targetEntries) {
      if (remainingToApply <= 0) break;
      const itemAmt = roundMoney(Number(item.amount) || 0);
      const returnPrefix =
        lang === 'bn'
          ? `ফেরত: ৳${Math.min(itemAmt, remainingToApply)} (${dateTag})${extraNote ? ` - ${extraNote}` : ''}`
          : `Returned: ৳${Math.min(itemAmt, remainingToApply)} (${dateTag})${extraNote ? ` - ${extraNote}` : ''}`;
      const mergedNote = item.note ? `${item.note} · ${returnPrefix}` : returnPrefix;

      if (remainingToApply >= itemAmt) {
        remainingToApply = roundMoney(remainingToApply - itemAmt);
        await saveLoan(
          {
            type: item.type,
            personName: item.personName,
            personPhone: item.personPhone,
            amount: item.amount,
            date: item.date,
            note: mergedNote.slice(0, 250),
            isSettled: true,
          },
          item.id
        );
      } else {
        const leftAmt = roundMoney(itemAmt - remainingToApply);
        remainingToApply = 0;
        await saveLoan(
          {
            type: item.type,
            personName: item.personName,
            personPhone: item.personPhone,
            amount: leftAmt,
            date: item.date,
            note: mergedNote.slice(0, 250),
            isSettled: false,
          },
          item.id
        );
      }
    }

    setRepayModalOpen(false);
  };

  const openLoanModal = (loan?: LoanEntry) => {
    if (loan) {
      setEditingLoanId(loan.id);
      setLoanType(loan.type);
      setPersonName(loan.personName);
      setPersonPhone(loan.personPhone);
      setLoanAmount(String(loan.amount));
      setLoanDate(loan.date);
      setLoanNote(loan.note);
      setAddingInlinePerson(false);
    } else {
      setEditingLoanId(null);
      setLoanType('given');
      if (activeLoanFolder) {
        setPersonName(activeLoanFolder.name);
        setPersonPhone(activeLoanFolder.phone);
        setAddingInlinePerson(false);
      } else if (loanPersonFolders.length > 0) {
        setPersonName(loanPersonFolders[0].name);
        setPersonPhone(loanPersonFolders[0].phone);
        setAddingInlinePerson(false);
      } else {
        setPersonName('');
        setPersonPhone('');
        setAddingInlinePerson(true);
      }
      setLoanAmount('');
      setLoanDate(getTodayISO());
      setLoanNote('');
    }
    setLoanModalOpen(true);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPerson = personName.trim();
    if (!cleanPerson) return;
    await saveLoan(
      {
        type: loanType,
        personName: cleanPerson,
        personPhone: personPhone.trim(),
        amount: Number(loanAmount) || 0,
        date: loanDate || getTodayISO(),
        note: loanNote.trim(),
        isSettled: editingLoanId
          ? Boolean(bundle.loans.find((l) => l.id === editingLoanId)?.isSettled)
          : false,
      },
      editingLoanId || undefined
    );
    setLoanModalOpen(false);
    if (!editingLoanId) {
      setSelectedLoanPersonKey(cleanPerson.toLowerCase());
    }
  };

  const toggleSettleLoan = async (loan: LoanEntry) => {
    await saveLoan(
      {
        type: loan.type,
        personName: loan.personName,
        personPhone: loan.personPhone,
        amount: loan.amount,
        date: loan.date,
        note: loan.note,
        isSettled: !loan.isSettled,
      },
      loan.id
    );
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Segmented Navigation */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            subTab === 'expenses'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span className="truncate">{lang === 'bn' ? 'দৈনিক খরচ' : 'Expenses'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('dues')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            subTab === 'dues'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Store className="w-4 h-4 shrink-0" />
          <span className="truncate">{lang === 'bn' ? 'দোকান বাকি' : 'Shop Dues'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('loans')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
            subTab === 'loans'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="truncate">{lang === 'bn' ? 'ঋণ হিসাব' : 'Loans'}</span>
        </button>
      </div>

      {/* TAB 1: DAILY EXPENSES */}
      {subTab === 'expenses' && (
        <div className="space-y-4">
          {/* Top 3 Colorful Summary Cards (Salary, Expense, Net Balance) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/45 border-[1.5px] border-emerald-200 dark:border-emerald-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100">
                  {t.totalIncome}
                </span>
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700 flex items-center justify-center text-base leading-none shrink-0"
                >
                  💰
                </span>
              </div>
              <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums font-mono">
                {formatBDT(salarySummary.grandTotalIncome, lang)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-800/80 dark:text-emerald-300/85">
                {formatMonthLabel(selectedMonth, lang)}
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/45 border-[1.5px] border-rose-200 dark:border-rose-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-rose-950 dark:text-rose-100">
                  {t.totalExpense}
                </span>
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/70 border border-rose-200 dark:border-rose-700 flex items-center justify-center text-base leading-none shrink-0"
                >
                  💸
                </span>
              </div>
              <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-rose-700 dark:text-rose-300 tabular-nums font-mono">
                {formatBDT(totalMonthExpense, lang)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-rose-800/80 dark:text-rose-300/85">
                {formatMonthLabel(selectedMonth, lang)}
              </div>
            </div>

            <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/45 border-[1.5px] border-sky-200 dark:border-sky-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-sky-950 dark:text-sky-100">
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
                className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums font-mono ${
                  netBalance >= 0
                    ? 'text-sky-900 dark:text-sky-200'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {formatBDT(netBalance, lang)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-sky-800/80 dark:text-sky-300/85">
                {lang === 'bn' ? 'আয় − খরচ' : 'Income − Expense'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openExpModal()}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#006A4E] hover:bg-[#00553e] active:bg-[#004633] px-5 py-3 text-base font-bold text-white transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>{t.quickAddExpense}</span>
          </button>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {monthExpenses.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'এই মাসে এখনো কোনো খরচ যোগ করা হয়নি।' : 'No expenses this month.'}
              </p>
            ) : (
              monthExpenses.map((exp) => {
                const dt = formatDateDetails(exp.date, lang);
                return (
                  <div key={exp.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {exp.category}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {dt.fullLabel}
                      </div>
                      {exp.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                          {exp.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums font-mono">
                        -{formatBDT(exp.amount, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openExpModal(exp)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExpense(exp.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SHOP DUES (SHOPKEEPER FOLDERS + SIMPLE DAILY ADD BAKI) */}
      {subTab === 'dues' && (
        <div className="space-y-4">
          {/* Global Total Outstanding Shop Dues Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট অপরিশোধিত দোকান বাকি' : 'Total Outstanding Shop Dues'}
              </div>
              <div className="mt-1 text-3xl font-bold text-amber-700 dark:text-amber-400 tabular-nums font-mono">
                {formatBDT(totalShopDue, lang)}
              </div>
            </div>

            {!activeShopFolder && (
              <button
                type="button"
                onClick={openNewShopModal}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00553e] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'নতুন দোকানদার যোগ' : 'New Shopkeeper'}</span>
              </button>
            )}
          </div>

          {/* VIEW A: SHOPKEEPER FOLDERS LIST */}
          {!activeShopFolder ? (
            <div className="space-y-2.5">
              {shopFolders.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <Store className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এখনো কোনো দোকানদারের ফোল্ডার তৈরি করা হয়নি।'
                      : 'No shopkeeper folders yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={openNewShopModal}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00553e] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'প্রথম দোকানদার যোগ করুন' : 'Add First Shopkeeper'}</span>
                  </button>
                </div>
              ) : (
                shopFolders.map((folder) => {
                  const latestDt = folder.latestDate
                    ? formatDateDetails(folder.latestDate, lang)
                    : null;
                  const visibleItemsCount = folder.entries.filter(
                    (e) => Number(e.amount) > 0 || e.items.trim().length > 0
                  ).length;

                  return (
                    <button
                      key={folder.key}
                      type="button"
                      onClick={() => setSelectedShopKey(folder.key)}
                      className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-[#006A4E] transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#006A4E]/10 text-[#006A4E] dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Folder className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {folder.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {folder.phone ? `${folder.phone} · ` : ''}
                            {visibleItemsCount} {lang === 'bn' ? 'টি হিসাব' : 'entries'}
                            {latestDt?.dayNum ? ` · ${latestDt.dayNum} ${latestDt.monthName}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-base font-bold tabular-nums font-mono ${
                              folder.totalRemaining > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {formatBDT(folder.totalRemaining, lang)}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {folder.totalRemaining > 0
                              ? lang === 'bn'
                                ? 'মোট বাকি'
                                : 'Total Due'
                              : t.settled}
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            /* VIEW B: INSIDE SELECTED SHOPKEEPER FOLDER */
            <div className="space-y-4">
              {/* Back to Folders */}
              <button
                type="button"
                onClick={() => setSelectedShopKey(null)}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'bn' ? 'সব দোকানদারের লিস্ট' : 'All Shopkeepers'}</span>
              </button>

              {/* Folder Header: Name, Phone Number, Total Due for this Shopkeeper */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5">
                    <Folder className="w-5 h-5 text-[#006A4E] dark:text-emerald-400 shrink-0" />
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                      {activeShopFolder.name}
                    </h3>
                  </div>
                  {activeShopFolder.phone ? (
                    <a
                      href={`tel:${activeShopFolder.phone}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006A4E] dark:text-emerald-400 hover:underline"
                    >
                      <Phone className="w-4 h-4" />
                      <span>{activeShopFolder.phone}</span>
                    </a>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? 'ফোন নাম্বার যুক্ত নেই' : 'No phone number'}
                    </p>
                  )}
                </div>

                <div className="text-left sm:text-right">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'এই দোকানের মোট বাকি' : 'Shop Total Due'}
                  </div>
                  <div
                    className={`mt-0.5 text-2xl sm:text-3xl font-bold tabular-nums font-mono ${
                      activeShopFolder.totalRemaining > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatBDT(activeShopFolder.totalRemaining, lang)}
                  </div>
                </div>
              </div>

              {/* Chronological Baki List (Today's entries on top) */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {activeShopFolder.entries.filter(
                  (e) => Number(e.amount) > 0 || e.items.trim().length > 0
                ).length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এখনো কোনো বাকি লেখা হয়নি। নিচের "+ Add Baki" বাটনে চাপ দিন।'
                      : 'No items yet. Tap "+ Add Baki" below to add one.'}
                  </p>
                ) : (
                  activeShopFolder.entries
                    .filter((e) => Number(e.amount) > 0 || e.items.trim().length > 0)
                    .map((due) => {
                      const remaining = Math.max(0, due.amount - (due.paidAmount || 0));
                      const dt = formatDateDetails(due.date, lang);
                      const isToday = due.date === getTodayISO();

                      return (
                        <div
                          key={due.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-bold text-slate-900 dark:text-white break-words">
                              {due.items || (lang === 'bn' ? 'দোকান বাকি' : 'Shop due')}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className={isToday ? 'font-bold text-[#006A4E] dark:text-emerald-400' : ''}>
                                {isToday
                                  ? lang === 'bn'
                                    ? `আজ · ${dt.dayNum} ${dt.monthName} ${dt.year}`
                                    : `Today · ${dt.monthName} ${dt.dayNum}, ${dt.year}`
                                  : dt.fullLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  due.isSettled
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {due.isSettled ? t.settled : t.due}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            <div className="text-right">
                              <div
                                className={`text-base font-bold tabular-nums font-mono ${
                                  due.isSettled
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {formatBDT(due.isSettled ? due.amount : remaining, lang)}
                              </div>
                              {due.paidAmount > 0 && !due.isSettled && (
                                <div className="text-[11px] text-slate-500">
                                  {t.paid}: {formatBDT(due.paidAmount, lang)}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleSettleDue(due)}
                              title={t.markSettled}
                              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
                                due.isSettled
                                  ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDueModal(due)}
                              aria-label={t.edit}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteShopDue(due.id)}
                              aria-label={t.delete}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {/* Bottom Large Green "+ Add Baki" Button (Clean, non-glossy) */}
              <button
                type="button"
                onClick={openAddBakiModal}
                className="w-full min-h-[54px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] active:bg-[#004633] text-white text-base font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>Add Baki</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LOANS GIVEN & TAKEN (PERSON FOLDERS SYSTEM) */}
      {subTab === 'loans' && (
        <div className="space-y-4">
          {/* Global Totals Header (Always Visible & Clean) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট ধার দিয়া (পাবো)' : 'Loans Given (Receivable)'}
              </div>
              <div className="mt-1 text-2xl font-bold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono">
                {formatBDT(loanTotals.givenActive, lang)}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট ধার নিয়া (দেবো)' : 'Loans Taken (Payable)'}
              </div>
              <div className="mt-1 text-2xl font-bold text-[#F42A41] dark:text-rose-400 tabular-nums font-mono">
                {formatBDT(loanTotals.takenActive, lang)}
              </div>
            </div>
            {!activeLoanFolder && (
              <div className="flex sm:justify-end">
                <button
                  type="button"
                  onClick={() => openLoanModal()}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00553e] transition-colors"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{lang === 'bn' ? 'ঋণ দেওয়া / নেওয়ার হিসাব' : 'Add Loan'}</span>
                </button>
              </div>
            )}
          </div>

          {!activeLoanFolder ? (
            /* VIEW A: PERSON FOLDERS LIST */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {(['all', 'given', 'taken'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setLoanFilter(f)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
                        loanFilter === f
                          ? f === 'taken'
                            ? 'bg-[#F42A41] text-white border-[#F42A41]'
                            : 'bg-[#006A4E] text-white border-[#006A4E]'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {f === 'all'
                        ? lang === 'bn'
                          ? 'সব ব্যক্তি'
                          : 'All'
                        : f === 'given'
                          ? lang === 'bn'
                            ? 'ধার দিয়া (পাবো)'
                            : 'Given'
                          : lang === 'bn'
                            ? 'ধার নিয়া (দেবো)'
                            : 'Taken'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openNewPersonModal}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E] text-[#006A4E] dark:text-emerald-400 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold hover:bg-[#006A4E]/5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন ব্যক্তি যোগ করুন' : 'New Person'}</span>
                </button>
              </div>

              {filteredLoanFolders.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <Users className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এখনো কোনো ব্যক্তির ঋণের খাতা তৈরি করা হয়নি।'
                      : 'No person folders yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={openNewPersonModal}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00553e] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'প্রথম ব্যক্তি যোগ করুন' : 'Add First Person'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredLoanFolders.map((folder) => {
                    const visibleEntriesCount = folder.entries.filter(
                      (e) => Number(e.amount) > 0 || e.note.trim().length > 0
                    ).length;
                    const latestDt = folder.latestDate
                      ? formatDateDetails(folder.latestDate, lang)
                      : null;

                    return (
                      <button
                        key={folder.key}
                        type="button"
                        onClick={() => setSelectedLoanPersonKey(folder.key)}
                        className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-[#006A4E] transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                              folder.netBalance < 0
                                ? 'bg-[#F42A41]/10 text-[#F42A41] dark:text-rose-400'
                                : 'bg-[#006A4E]/10 text-[#006A4E] dark:text-emerald-400'
                            }`}
                          >
                            <Folder className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                              {folder.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {folder.phone ? `${folder.phone} · ` : ''}
                              {visibleEntriesCount} {lang === 'bn' ? 'টি হিসাব' : 'entries'}
                              {latestDt?.dayNum ? ` · ${latestDt.dayNum} ${latestDt.monthName}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            {folder.givenActive > 0 && folder.takenActive > 0 ? (
                              <div className="text-xs sm:text-sm font-bold tabular-nums font-mono space-y-0.5">
                                <div className="text-[#006A4E] dark:text-emerald-400">
                                  +{formatBDT(folder.givenActive, lang)}
                                </div>
                                <div className="text-[#F42A41] dark:text-rose-400">
                                  -{formatBDT(folder.takenActive, lang)}
                                </div>
                              </div>
                            ) : folder.givenActive > 0 ? (
                              <>
                                <div className="text-base font-bold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono">
                                  {formatBDT(folder.givenActive, lang)}
                                </div>
                                <div className="text-[11px] font-medium text-[#006A4E] dark:text-emerald-400">
                                  {lang === 'bn' ? 'ধার দিয়া (পাবো)' : 'Given'}
                                </div>
                              </>
                            ) : folder.takenActive > 0 ? (
                              <>
                                <div className="text-base font-bold text-[#F42A41] dark:text-rose-400 tabular-nums font-mono">
                                  {formatBDT(folder.takenActive, lang)}
                                </div>
                                <div className="text-[11px] font-medium text-[#F42A41] dark:text-rose-400">
                                  {lang === 'bn' ? 'ধার নিয়া (দেবো)' : 'Taken'}
                                </div>
                              </>
                            ) : (
                              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {t.settled}
                              </div>
                            )}
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* VIEW B: INSIDE SELECTED PERSON'S LOAN FOLDER */
            <div className="space-y-4">
              {/* Back Button */}
              <button
                type="button"
                onClick={() => setSelectedLoanPersonKey(null)}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'bn' ? 'সব ব্যক্তির লিস্ট' : 'All People'}</span>
              </button>

              {/* Person Folder Header Card */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5">
                      <Folder className="w-5 h-5 text-[#006A4E] dark:text-emerald-400 shrink-0" />
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                        {activeLoanFolder.name}
                      </h3>
                    </div>
                    {activeLoanFolder.phone ? (
                      <a
                        href={`tel:${activeLoanFolder.phone}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006A4E] dark:text-emerald-400 hover:underline"
                      >
                        <Phone className="w-4 h-4" />
                        <span>{activeLoanFolder.phone}</span>
                      </a>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'মোবাইল নাম্বার যুক্ত নেই' : 'No phone number'}
                      </p>
                    )}
                  </div>

                  {/* Repayment / Settle Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {activeLoanFolder.givenActive > 0 && (
                      <button
                        type="button"
                        onClick={() => openRepayModal('given')}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E] bg-[#006A4E]/10 text-[#006A4E] dark:text-emerald-300 px-3 py-1.5 text-xs font-bold hover:bg-[#006A4E]/15"
                      >
                        <HandCoins className="w-4 h-4" />
                        <span>{lang === 'bn' ? 'টাকা ফেরত পেলাম' : 'Receive Repayment'}</span>
                      </button>
                    )}
                    {activeLoanFolder.takenActive > 0 && (
                      <button
                        type="button"
                        onClick={() => openRepayModal('taken')}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#F42A41] bg-[#F42A41]/10 text-[#F42A41] dark:text-rose-300 px-3 py-1.5 text-xs font-bold hover:bg-[#F42A41]/15"
                      >
                        <HandCoins className="w-4 h-4" />
                        <span>{lang === 'bn' ? 'টাকা পরিশোধ করলাম' : 'Repay Loan'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 3-Box Summary inside Folder: Given, Taken, Remaining Net */}
                <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? 'মোট ধার দিয়া' : 'Total Given'}
                    </div>
                    <div className="mt-0.5 text-base sm:text-lg font-bold text-[#006A4E] dark:text-emerald-400 tabular-nums font-mono">
                      {formatBDT(activeLoanFolder.givenActive, lang)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? 'মোট ধার নিয়া' : 'Total Taken'}
                    </div>
                    <div className="mt-0.5 text-base sm:text-lg font-bold text-[#F42A41] dark:text-rose-400 tabular-nums font-mono">
                      {formatBDT(activeLoanFolder.takenActive, lang)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? 'বাকি বকেয়া' : 'Remaining'}
                    </div>
                    <div
                      className={`mt-0.5 text-base sm:text-lg font-bold tabular-nums font-mono ${
                        activeLoanFolder.netBalance > 0
                          ? 'text-[#006A4E] dark:text-emerald-400'
                          : activeLoanFolder.netBalance < 0
                            ? 'text-[#F42A41] dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {activeLoanFolder.netBalance > 0
                        ? `${lang === 'bn' ? 'পাবো ' : '+'}${formatBDT(activeLoanFolder.netBalance, lang)}`
                        : activeLoanFolder.netBalance < 0
                          ? `${lang === 'bn' ? 'দেবো ' : '-'}${formatBDT(Math.abs(activeLoanFolder.netBalance), lang)}`
                          : formatBDT(0, lang)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Chronological Transactions List inside Person's Folder */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {activeLoanFolder.entries.filter(
                  (e) => Number(e.amount) > 0 || e.note.trim().length > 0
                ).length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এখনো কোনো লেনদেন লেখা হয়নি। নিচের বাটন থেকে শুরু করুন।'
                      : 'No transactions yet. Tap a button below to add one.'}
                  </p>
                ) : (
                  activeLoanFolder.entries
                    .filter((e) => Number(e.amount) > 0 || e.note.trim().length > 0)
                    .map((loan) => {
                      const dt = formatDateDetails(loan.date, lang);
                      const isToday = loan.date === getTodayISO();

                      return (
                        <div
                          key={loan.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs font-bold ${
                                  loan.type === 'given'
                                    ? 'text-[#006A4E] dark:text-emerald-400'
                                    : 'text-[#F42A41] dark:text-rose-400'
                                }`}
                              >
                                {loan.type === 'given'
                                  ? lang === 'bn'
                                    ? 'ধার দিয়েছি'
                                    : 'Given'
                                  : lang === 'bn'
                                    ? 'ধার নিয়েছি'
                                    : 'Taken'}
                              </span>
                              <span aria-hidden="true" className="text-slate-400">·</span>
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {loan.isSettled ? t.settled : t.active}
                              </span>
                            </div>

                            {loan.note && (
                              <div className="text-sm font-bold text-slate-900 dark:text-white break-words">
                                {loan.note}
                              </div>
                            )}

                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              <span className={isToday ? 'font-bold text-[#006A4E] dark:text-emerald-400' : ''}>
                                {isToday
                                  ? lang === 'bn'
                                    ? `আজ · ${dt.dayNum} ${dt.monthName} ${dt.year}`
                                    : `Today · ${dt.monthName} ${dt.dayNum}, ${dt.year}`
                                  : dt.fullLabel}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            <span
                              className={`text-base font-bold tabular-nums font-mono ${
                                loan.isSettled
                                  ? 'line-through text-slate-400'
                                  : loan.type === 'given'
                                    ? 'text-[#006A4E] dark:text-emerald-400'
                                    : 'text-[#F42A41] dark:text-rose-400'
                              }`}
                            >
                              {formatBDT(loan.amount, lang)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleSettleLoan(loan)}
                              title={t.markSettled}
                              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl ${
                                loan.isSettled
                                  ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openLoanModal(loan)}
                              aria-label={t.edit}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLoan(loan.id)}
                              aria-label={t.delete}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {/* Bottom Simple Action Buttons inside Person's Folder (Green for Give, Red for Take) */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => openQuickLoanModal('given')}
                  className="min-h-[52px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  <span>{lang === 'bn' ? 'ধার দিলাম' : 'Give Loan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuickLoanModal('taken')}
                  className="min-h-[52px] rounded-xl bg-[#F42A41] hover:bg-[#dc2036] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  <span>{lang === 'bn' ? 'ধার নিলাম' : 'Take Loan'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Expense Modal */}
      <KeyboardSafeModal open={expModalOpen} maxWidthClass="sm:max-w-md">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editingExpId ? (lang === 'bn' ? 'খরচ এডিট' : 'Edit Expense') : t.quickAddExpense}
          </h3>
          <button
            type="button"
            onClick={() => setExpModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSaveExpense} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'তারিখ' : 'Date'}
              </label>
              <ColorfulField emoji="📅" color="indigo">
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'খরচের খাত' : 'Category'}
              </label>
              <ColorfulField emoji="📂" color="yellow">
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {c}
                    </option>
                  ))}
                </select>
              </ColorfulField>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'কি কি খরচ করেছেন' : 'Items / Description'}
            </label>
            <ColorfulField emoji="📝" color="blue">
              <input
                type="text"
                maxLength={250}
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: চাল, ডাল, তেল' : 'Items purchased'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'টাকার পরিমাণ (৳)' : 'Amount (৳)'}
            </label>
            <ColorfulField emoji="💵" color="emerald">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                required
                min="0.01"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="0"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <button
            type="submit"
            className="w-full min-h-[42px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] active:bg-[#004633] text-white text-sm font-bold mt-1 transition-colors"
          >
            {t.save}
          </button>
        </form>
      </KeyboardSafeModal>

      {/* Simple 2-Field "+ Add Baki" Popup Modal (Inside Folder) */}
      <KeyboardSafeModal
        open={Boolean(addBakiOpen && activeShopFolder)}
        maxWidthClass="sm:max-w-sm"
        backdropClassName="bg-black/50"
      >
        {activeShopFolder && (
          <>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {activeShopFolder.name}
              </h3>
              <button
                type="button"
                onClick={() => setAddBakiOpen(false)}
                aria-label={t.cancel}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{formatDateDetails(bakiDate, lang).fullLabel}</span>
              <button
                type="button"
                onClick={() => setShowBakiDatePicker((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-[#006A4E] dark:text-emerald-400 hover:underline"
              >
                <Calendar className="w-3 h-3" />
                <span>{lang === 'bn' ? 'তারিখ পরিবর্তন' : 'Change date'}</span>
              </button>
            </div>

            {showBakiDatePicker && (
              <div className="mb-2">
                <ColorfulField emoji="📅" color="indigo">
                  <input
                    type="date"
                    value={bakiDate}
                    onChange={(e) => setBakiDate(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>
            )}

            <form onSubmit={handleSaveQuickBaki} className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'কি নিয়েছেন?' : 'What did you buy?'}
                </label>
                <ColorfulField emoji="📝" color="blue">
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={bakiItems}
                    onChange={(e) => setBakiItems(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: আলু, চাল, তেল, সাবান' : 'e.g. Rice, Oil, Soap'}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'টাকার পরিমাণ (৳)' : 'Amount (৳)'}
                </label>
                <ColorfulField emoji="💵" color="emerald">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    required
                    min="0.01"
                    value={bakiAmount}
                    onChange={(e) => setBakiAmount(e.target.value)}
                    placeholder="100"
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddBakiOpen(false)}
                  className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  Save
                </button>
              </div>
            </form>
          </>
        )}
      </KeyboardSafeModal>

      {/* New Shopkeeper Folder Modal */}
      <KeyboardSafeModal open={newShopModalOpen} maxWidthClass="sm:max-w-md" backdropClassName="bg-black/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'নতুন দোকানদার যোগ করুন' : 'Add New Shopkeeper'}
          </h3>
          <button
            type="button"
            onClick={() => setNewShopModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleCreateNewShop} className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'দোকান / দোকানদারের নাম' : 'Shopkeeper Name'}
            </label>
            <ColorfulField emoji="🏪" color="teal">
              <input
                type="text"
                required
                maxLength={120}
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: জাকির ভাই' : 'e.g. Jakir Store'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'দোকানদারের নাম্বার (ঐচ্ছিক)' : 'Phone Number (Optional)'}
            </label>
            <ColorfulField emoji="📞" color="blue">
              <input
                type="tel"
                maxLength={30}
                value={newShopPhone}
                onChange={(e) => setNewShopPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'প্রথম বাকি (ঐচ্ছিক)' : 'First Item (Optional)'}
              </label>
              <ColorfulField emoji="📝" color="yellow">
                <input
                  type="text"
                  maxLength={250}
                  value={newShopItems}
                  onChange={(e) => setNewShopItems(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: আলু, চাল' : 'Items'}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'টাকা (৳) (ঐচ্ছিক)' : 'Amount (৳) (Optional)'}
              </label>
              <ColorfulField emoji="💵" color="emerald">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={newShopAmount}
                  onChange={(e) => setNewShopAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewShopModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-xs sm:text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      </KeyboardSafeModal>

      {/* Shop Due Edit Modal */}
      <KeyboardSafeModal open={dueModalOpen} maxWidthClass="sm:max-w-md" backdropClassName="bg-black/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'দোকান বাকি এডিট' : 'Edit Shop Due'}
          </h3>
          <button
            type="button"
            onClick={() => setDueModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSaveDue} className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'দোকান / দোকানদারের নাম' : 'Shop / Shopkeeper Name'}
            </label>
            <ColorfulField emoji="🏪" color="teal">
              <input
                type="text"
                required
                maxLength={120}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'দোকানদারের নাম্বার' : 'Phone Number'}
            </label>
            <ColorfulField emoji="📞" color="blue">
              <input
                type="tel"
                maxLength={30}
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'কি নিয়েছেন' : 'Items Purchased'}
            </label>
            <ColorfulField emoji="📝" color="yellow">
              <input
                type="text"
                maxLength={250}
                value={shopItems}
                onChange={(e) => setShopItems(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'বাকি টাকা (৳)' : 'Total Due (৳)'}
              </label>
              <ColorfulField emoji="💵" color="rose">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  required
                  min="0"
                  value={shopAmount}
                  onChange={(e) => setShopAmount(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'জমা দেওয়া (৳)' : 'Paid (৳)'}
              </label>
              <ColorfulField emoji="💵" color="emerald">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={shopPaid}
                  onChange={(e) => setShopPaid(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'তারিখ' : 'Date'}
            </label>
            <ColorfulField emoji="📅" color="indigo">
              <input
                type="date"
                required
                value={shopDate}
                onChange={(e) => setShopDate(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <button
            type="submit"
            className="w-full min-h-[42px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-sm font-semibold mt-1"
          >
            {t.save}
          </button>
        </form>
      </KeyboardSafeModal>

      {/* Quick Inside-Folder Loan Modal (Only Amount + Note, auto Today) */}
      <KeyboardSafeModal
        open={Boolean(quickLoanOpen && activeLoanFolder)}
        maxWidthClass="sm:max-w-sm"
        backdropClassName="bg-black/50"
      >
        {activeLoanFolder && (
          <>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {activeLoanFolder.name} ·{' '}
                <span className={quickLoanType === 'given' ? 'text-[#006A4E]' : 'text-[#F42A41]'}>
                  {quickLoanType === 'given'
                    ? lang === 'bn'
                      ? 'ধার দিলাম'
                      : 'Give Loan'
                    : lang === 'bn'
                      ? 'ধার নিলাম'
                      : 'Take Loan'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setQuickLoanOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{formatDateDetails(quickLoanDate, lang).fullLabel}</span>
              <button
                type="button"
                onClick={() => setShowQuickLoanDatePicker((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-[#006A4E] dark:text-emerald-400 hover:underline"
              >
                <Calendar className="w-3 h-3" />
                <span>{lang === 'bn' ? 'তারিখ পরিবর্তন' : 'Change date'}</span>
              </button>
            </div>

            {showQuickLoanDatePicker && (
              <div className="mb-2">
                <ColorfulField emoji="📅" color="indigo">
                  <input
                    type="date"
                    value={quickLoanDate}
                    onChange={(e) => setQuickLoanDate(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>
            )}

            <form onSubmit={handleSaveQuickLoan} className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'টাকার পরিমাণ (৳)' : 'Amount (৳)'}
                </label>
                <ColorfulField emoji="💵" color="emerald">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    required
                    min="0.01"
                    value={quickLoanAmount}
                    onChange={(e) => setQuickLoanAmount(e.target.value)}
                    placeholder="500"
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
                </label>
                <ColorfulField emoji="📝" color="purple">
                  <input
                    type="text"
                    maxLength={250}
                    value={quickLoanNote}
                    onChange={(e) => setQuickLoanNote(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: বেতন থেকে দিবে / জরুরি দরকার' : 'e.g. Emergency'}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQuickLoanOpen(false)}
                  className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className={`min-h-[40px] rounded-xl text-white text-xs sm:text-sm font-bold transition-colors ${
                    quickLoanType === 'given'
                      ? 'bg-[#006A4E] hover:bg-[#00553e]'
                      : 'bg-[#F42A41] hover:bg-[#dc2036]'
                  }`}
                >
                  Save
                </button>
              </div>
            </form>
          </>
        )}
      </KeyboardSafeModal>

      {/* Repayment / Settle Modal inside Person Folder */}
      <KeyboardSafeModal
        open={Boolean(repayModalOpen && activeLoanFolder)}
        maxWidthClass="sm:max-w-sm"
        backdropClassName="bg-black/50"
      >
        {activeLoanFolder && (
          <>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {repayDirection === 'given'
                  ? lang === 'bn'
                    ? 'টাকা ফেরত পেলাম'
                    : 'Receive Repayment'
                  : lang === 'bn'
                    ? 'টাকা পরিশোধ করলাম'
                    : 'Repay Loan'}
              </h3>
              <button
                type="button"
                onClick={() => setRepayModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {activeLoanFolder.name} ·{' '}
              {lang === 'bn' ? 'মোট বাকি:' : 'Total active:'}{' '}
              <strong className={repayDirection === 'given' ? 'text-[#006A4E]' : 'text-[#F42A41]'}>
                {formatBDT(
                  repayDirection === 'given'
                    ? activeLoanFolder.givenActive
                    : activeLoanFolder.takenActive,
                  lang
                )}
              </strong>
            </p>

            <form onSubmit={handleRepaySubmit} className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'কত টাকা ফেরত/পরিশোধ? (৳)' : 'Repayment Amount (৳)'}
                </label>
                <ColorfulField emoji="💵" color="emerald">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    required
                    min="0.01"
                    value={repayAmount}
                    onChange={(e) => setRepayAmount(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'তারিখ' : 'Date'}
                </label>
                <ColorfulField emoji="📅" color="indigo">
                  <input
                    type="date"
                    required
                    value={repayDate}
                    onChange={(e) => setRepayDate(e.target.value)}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  {lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}
                </label>
                <ColorfulField emoji="📝" color="purple">
                  <input
                    type="text"
                    maxLength={150}
                    value={repayNote}
                    onChange={(e) => setRepayNote(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: বিকাশে / নগদে ফেরত' : 'e.g. Cash / bKash'}
                    className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                  />
                </ColorfulField>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRepayModalOpen(false)}
                  className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-xs sm:text-sm font-bold"
                >
                  {lang === 'bn' ? 'পরিশোধ সেভ' : 'Confirm'}
                </button>
              </div>
            </form>
          </>
        )}
      </KeyboardSafeModal>

      {/* New Person Folder Modal */}
      <KeyboardSafeModal open={newPersonModalOpen} maxWidthClass="sm:max-w-sm" backdropClassName="bg-black/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'নতুন ব্যক্তি যোগ করুন' : 'Add New Person'}
          </h3>
          <button
            type="button"
            onClick={() => setNewPersonModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleCreateNewPerson} className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'ব্যক্তির নাম' : 'Person Name'}
            </label>
            <ColorfulField emoji="👤" color="teal">
              <input
                type="text"
                required
                maxLength={120}
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: রহিম ভাই / করিম' : 'e.g. Rahim'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'মোবাইল নাম্বার (ঐচ্ছিক)' : 'Phone Number (Optional)'}
            </label>
            <ColorfulField emoji="📞" color="blue">
              <input
                type="tel"
                maxLength={30}
                value={newPersonPhone}
                onChange={(e) => setNewPersonPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewPersonModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#006A4E] hover:bg-[#00553e] text-white text-xs sm:text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      </KeyboardSafeModal>

      {/* Global / Edit Loan Modal */}
      <KeyboardSafeModal open={loanModalOpen} maxWidthClass="sm:max-w-md" backdropClassName="bg-black/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editingLoanId
              ? lang === 'bn'
                ? 'ঋণ হিসাব এডিট'
                : 'Edit Loan'
              : lang === 'bn'
                ? 'ঋণ দেওয়া / নেওয়ার হিসাব'
                : 'Loan Entry'}
          </h3>
          <button
            type="button"
            onClick={() => setLoanModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSaveLoan} className="space-y-2">
          {/* Step 1: Select Person Folder or Add New Person */}
          {!editingLoanId && loanPersonFolders.length > 0 && !addingInlinePerson ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ব্যক্তি সিলেক্ট করুন' : 'Select Person'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAddingInlinePerson(true);
                    setPersonName('');
                    setPersonPhone('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006A4E] dark:text-emerald-400 hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'নতুন ব্যক্তি যোগ করুন' : 'Add New Person'}</span>
                </button>
              </div>
              <ColorfulField emoji="👤" color="teal">
                <select
                  required
                  value={personName}
                  onChange={(e) => {
                    const picked = loanPersonFolders.find((f) => f.name === e.target.value);
                    setPersonName(e.target.value);
                    setPersonPhone(picked?.phone || '');
                  }}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-semibold text-slate-900 dark:text-white"
                >
                  {loanPersonFolders.map((f) => (
                    <option key={f.key} value={f.name} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {f.name}
                      {f.phone ? ` (${f.phone})` : ''}
                    </option>
                  ))}
                </select>
              </ColorfulField>
            </div>
          ) : (
            <div className="space-y-2">
              {!editingLoanId && loanPersonFolders.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingInlinePerson(false);
                      setPersonName(loanPersonFolders[0].name);
                      setPersonPhone(loanPersonFolders[0].phone);
                    }}
                    className="text-[11px] font-bold text-[#006A4E] dark:text-emerald-400 hover:underline"
                  >
                    {lang === 'bn' ? '← আগের তালিকা থেকে বেছে নিন' : '← Pick existing person'}
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                    {lang === 'bn' ? 'ব্যক্তির নাম' : 'Person Name'}
                  </label>
                  <ColorfulField emoji="👤" color="teal">
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: রহিম ভাই' : 'e.g. Rahim'}
                      className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                    />
                  </ColorfulField>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                    {lang === 'bn' ? 'মোবাইল নাম্বার (ঐচ্ছিক)' : 'Phone Number'}
                  </label>
                  <ColorfulField emoji="📞" color="blue">
                    <input
                      type="tel"
                      maxLength={30}
                      value={personPhone}
                      onChange={(e) => setPersonPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                    />
                  </ColorfulField>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: 2 Options: Give / Take */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLoanType('given')}
              className={`min-h-[38px] rounded-lg text-xs font-bold border transition-colors ${
                loanType === 'given'
                  ? 'bg-[#006A4E] text-white border-[#006A4E]'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {lang === 'bn' ? 'ঋণ দিয়েছি' : 'Loan Given'}
            </button>
            <button
              type="button"
              onClick={() => setLoanType('taken')}
              className={`min-h-[38px] rounded-lg text-xs font-bold border transition-colors ${
                loanType === 'taken'
                  ? 'bg-[#F42A41] text-white border-[#F42A41]'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {lang === 'bn' ? 'ঋণ নিয়েছি' : 'Loan Taken'}
            </button>
          </div>

          {/* Step 3: Amount, Date, Note */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'টাকার পরিমাণ (৳)' : 'Amount (৳)'}
              </label>
              <ColorfulField emoji="💵" color="emerald">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  required
                  min={editingLoanId ? '0' : '0.01'}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                {lang === 'bn' ? 'তারিখ' : 'Date'}
              </label>
              <ColorfulField emoji="📅" color="indigo">
                <input
                  type="date"
                  required
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
                />
              </ColorfulField>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
            </label>
            <ColorfulField emoji="📝" color="purple">
              <input
                type="text"
                maxLength={250}
                value={loanNote}
                onChange={(e) => setLoanNote(e.target.value)}
                placeholder={lang === 'bn' ? 'নোট লিখুন...' : 'Write note...'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <button
            type="submit"
            className={`w-full min-h-[42px] rounded-xl text-white text-sm font-bold mt-1 transition-colors ${
              loanType === 'given'
                ? 'bg-[#006A4E] hover:bg-[#00553e]'
                : 'bg-[#F42A41] hover:bg-[#dc2036]'
            }`}
          >
            {t.save}
          </button>
        </form>
      </KeyboardSafeModal>
    </div>
  );
}
