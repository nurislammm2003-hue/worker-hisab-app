import { Language } from './types';

export const BN_DAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export const EN_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatDateDetails(dateStr: string, lang: Language) {
  if (!dateStr) {
    return { dayName: '', dayNum: '', monthName: '', year: '', fullLabel: '' };
  }
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return { dayName: '', dayNum: '', monthName: '', year: '', fullLabel: dateStr };
  }
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  const dayName = lang === 'bn' ? BN_DAYS[dow] : EN_DAYS[dow];
  const monthName = lang === 'bn' ? BN_MONTHS[m - 1] : EN_MONTHS[m - 1];
  const dayNum = String(d).padStart(2, '0');
  const year = String(y);
  const fullLabel =
    lang === 'bn'
      ? `${dayName}, ${dayNum} ${monthName} ${year}`
      : `${dayName}, ${monthName} ${dayNum}, ${year}`;
  return { dayName, dayNum, monthName, year, fullLabel };
}

export function formatMonthLabel(monthKey: string, lang: Language): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const monthName = lang === 'bn' ? BN_MONTHS[m - 1] : EN_MONTHS[m - 1];
  return `${monthName} ${y}`;
}

export function roundMoney(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatBDT(amount: number, lang: Language): string {
  const num = roundMoney(amount);
  const hasFraction = Math.abs(num % 1) > 0.0001;
  const formatted = num.toLocaleString(lang === 'bn' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `৳${formatted}`;
}

export const TEXT = {
  bn: {
    appName: 'Worker Hisab',
    tagline: 'গার্মেন্টস শ্রমিকের ডিজিটাল হিসাব খাতা',
    navHome: 'হোম',
    navHisab: 'বেতন ও ওটি',
    navExpenses: 'খরচ ও বাকি',
    navBooks: 'বই',
    navAiChat: 'AI চ্যাট',
    navMore: 'আরও',
    offlineBanner: 'অফলাইন মোড — হিসাব ফোনে সেভ হচ্ছে, নেট এলে অটো সিঙ্ক হবে',
    onlineSynced: 'অনলাইন ও সিঙ্কড',
    totalIncome: 'মোট সম্ভাব্য বেতন',
    totalExpense: 'মোট খরচ',
    netBalance: 'হাতে থাকবে',
    incomeTarget: 'মাসিক আয়ের টার্গেট',
    expenseTarget: 'মাসিক খরচের টার্গেট',
    editTargets: 'টার্গেট পরিবর্তন',
    quickAddOT: 'আজকের ওটি লিখুন',
    quickAddExpense: 'খরচ লিখুন',
    viewPdfLedger: 'PDF হিসাব দেখুন',
    otHours: 'ওভারটাইম ঘন্টা',
    otPay: 'ওভারটাইম টাকা',
    nightBill: 'নাইট বিল',
    tiffinBill: 'টিফিন বিল',
    bonuses: 'বোনাসসমূহ',
    basicSalary: 'মূল বেতন',
    attendanceBonus: 'হাজিরা বোনাস',
    productionBonus: 'প্রোডাকশন বোনাস',
    otherBonuses: 'অন্যান্য বোনাস',
    extraIncome: 'অতিরিক্ত আয়',
    save: 'সেভ করুন',
    cancel: 'বাতিল',
    edit: 'এডিট',
    delete: 'ডিলিট',
    add: 'যোগ করুন',
    search: 'খুঁজুন...',
    yes: 'হ্যাঁ',
    no: 'না',
    paid: 'পরিশোধিত',
    due: 'বাকি',
    markSettled: 'পরিশোধ চিহ্নিত করুন',
    settled: 'পরিশোধিত',
    active: 'চলমান',
    present: 'উপস্থিত',
    leave: 'ছুটি',
    absent: 'অনুপস্থিত',
    holiday: 'সরকারি/সাপ্তাহিক ছুটি',
    salarySettings: 'বেতন সেটিংস ফাইল',
    pdfReport: 'PDF বেতন বিবরণী',
    notebook: 'নোটবুক',
    filesVault: 'ছবি ও ভিডিও ফাইল',
    profile: 'আমার প্রোফাইল',
    laborLaw: 'দরখাস্ত ও শ্রমিক আইন',
    notices: 'নোটিশ বোর্ড ও আপডেট',
    support: 'মেসেজ / অভিযোগ / পরামর্শ',
    creator: 'নির্মাতার পরিচয়',
    settings: 'অ্যাপ সেটিংস ও ব্যাকআপ',
    books: 'বই',
    booksDesc: 'গল্প, কবিতা, গান, ধাঁধা',
    manageBooks: 'বই পরিচালনা',
    aiChatTitle: 'AI সহকারী - যেকোনো প্রশ্ন করুন',
    aiChatMoreTitle: 'AI এর সাথে কথা বলুন',
    aiChatMoreDesc: 'ওভারটাইম, বেতন, বাকি বা যেকোনো প্রশ্ন করুন',
    addFeatureTab: 'নতুন ফিচার',
    adminPanel: 'অ্যাডমিন কন্ট্রোল প্যানেল',
    installApp: 'মোবাইল অ্যাপ ইনস্টল করুন',
    blockedTitle: 'অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে',
    blockedBody: 'আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক স্থগিত করা হয়েছে। সহায়তার জন্য হোয়াটসঅ্যাপ 01616786681 নাম্বারে যোগাযোগ করুন।',
    adminSupportBanner: 'অ্যাডমিন সাপোর্ট মোড চালু — আপনি এই ব্যবহারকারীর হিসাব দেখছেন ও ঠিক করছেন:',
    exitSupportMode: 'নিজের অ্যাকাউন্টে ফিরুন',
    language: 'ভাষা (বাংলা / English)',
  },
  en: {
    appName: 'Worker Hisab',
    tagline: 'Digital Salary & Expense Ledger for Garment Workers',
    navHome: 'Home',
    navHisab: 'Salary & OT',
    navExpenses: 'Expenses',
    navBooks: 'Books',
    navAiChat: 'AI Chat',
    navMore: 'More',
    offlineBanner: 'Offline Mode — Saved locally, auto-syncs when online',
    onlineSynced: 'Online & Synced',
    totalIncome: 'Total Expected Salary',
    totalExpense: 'Total Expenses',
    netBalance: 'Net Balance',
    incomeTarget: 'Monthly Income Target',
    expenseTarget: 'Monthly Expense Target',
    editTargets: 'Edit Targets',
    quickAddOT: 'Log Today OT',
    quickAddExpense: 'Add Expense',
    viewPdfLedger: 'View PDF Slip',
    otHours: 'Overtime Hours',
    otPay: 'Overtime Pay',
    nightBill: 'Night Bill',
    tiffinBill: 'Tiffin Bill',
    bonuses: 'Bonuses',
    basicSalary: 'Basic Salary',
    attendanceBonus: 'Attendance Bonus',
    productionBonus: 'Production Bonus',
    otherBonuses: 'Other Bonuses',
    extraIncome: 'Extra Income',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    add: 'Add',
    search: 'Search...',
    yes: 'Yes',
    no: 'No',
    paid: 'Paid',
    due: 'Due',
    markSettled: 'Mark Settled',
    settled: 'Settled',
    active: 'Active',
    present: 'Present',
    leave: 'Leave',
    absent: 'Absent',
    holiday: 'Holiday',
    salarySettings: 'Salary Settings File',
    pdfReport: 'PDF Salary Statement',
    notebook: 'Notebook',
    filesVault: 'Photos & Video Files',
    profile: 'My Profile',
    laborLaw: 'Letters & Labor Law',
    notices: 'Notice Board & Updates',
    support: 'Message / Complaint / Advice',
    creator: 'About Creator',
    settings: 'Settings & Backup',
    books: 'Books',
    booksDesc: 'Stories, poems, songs & riddles',
    manageBooks: 'Manage Books',
    aiChatTitle: 'AI Assistant - Ask Anything',
    aiChatMoreTitle: 'Talk with AI Assistant',
    aiChatMoreDesc: 'Ask about OT, salary, dues, stories or poems',
    addFeatureTab: 'New Features',
    adminPanel: 'Admin Control Panel',
    installApp: 'Install Mobile App',
    blockedTitle: 'Account Suspended',
    blockedBody: 'Your account has been restricted by the administrator. Please contact WhatsApp 01616786681 for assistance.',
    adminSupportBanner: 'Admin Support Mode Active — Viewing & fixing account:',
    exitSupportMode: 'Return to Admin',
    language: 'Language (বাংলা / English)',
  },
} as const;
