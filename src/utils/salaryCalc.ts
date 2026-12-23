import { roundMoney } from '../i18n';
import { ExpenseEntry, LoanEntry, SalaryConfig, ShopDueEntry, WorkLog } from '../types';

export interface MonthlySalarySummary {
  monthKey: string;
  totalDaysLogged: number;
  presentDays: number;
  leaveDays: number;
  absentDays: number;
  holidayDays: number;
  totalOtHours: number;
  totalOtPay: number;
  nightBillCount: number;
  totalNightBill: number;
  tiffinBillCount: number;
  totalTiffinBill: number;
  basicSalary: number;
  attendanceBonus: number;
  productionBonus: number;
  otherBonusesTotal: number;
  totalExtraIncome: number;
  grandTotalIncome: number;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function calculateDailyEntryPay(log: WorkLog, config: SalaryConfig): number {
  const ot = roundMoney((Number(log.otHours) || 0) * (Number(config.otRatePerHour) || 0));
  const night = log.nightBill ? roundMoney(Number(config.nightBillAmount) || 0) : 0;
  const tiffin = log.tiffinBill ? roundMoney(Number(config.tiffinBillAmount) || 0) : 0;
  const extra = roundMoney(Number(log.extraIncome) || 0);
  return roundMoney(ot + night + tiffin + extra);
}

export function calculateMonthlySummary(
  logs: WorkLog[],
  config: SalaryConfig,
  monthKey: string
): MonthlySalarySummary {
  const monthLogs = logs.filter((l) => l.date.startsWith(monthKey));

  let presentDays = 0;
  let leaveDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let totalOtHours = 0;
  let nightBillCount = 0;
  let tiffinBillCount = 0;
  let totalExtraIncome = 0;

  for (const log of monthLogs) {
    if (log.status === 'present') presentDays++;
    else if (log.status === 'leave') leaveDays++;
    else if (log.status === 'absent') absentDays++;
    else if (log.status === 'holiday') holidayDays++;

    totalOtHours = roundMoney(totalOtHours + (Number(log.otHours) || 0));
    if (log.nightBill) nightBillCount++;
    if (log.tiffinBill) tiffinBillCount++;
    totalExtraIncome = roundMoney(totalExtraIncome + (Number(log.extraIncome) || 0));
  }

  const totalOtPay = roundMoney(totalOtHours * (Number(config.otRatePerHour) || 0));
  const totalNightBill = roundMoney(nightBillCount * (Number(config.nightBillAmount) || 0));
  const totalTiffinBill = roundMoney(tiffinBillCount * (Number(config.tiffinBillAmount) || 0));
  const basicSalary = roundMoney(Number(config.basicSalary) || 0);
  const attendanceBonus = roundMoney(Number(config.attendanceBonus) || 0);
  const productionBonus = roundMoney(Number(config.productionBonus) || 0);
  const otherBonusesTotal = roundMoney(
    (config.otherBonuses || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0)
  );

  const grandTotalIncome = roundMoney(
    basicSalary +
      totalOtPay +
      totalNightBill +
      totalTiffinBill +
      attendanceBonus +
      productionBonus +
      otherBonusesTotal +
      totalExtraIncome
  );

  return {
    monthKey,
    totalDaysLogged: monthLogs.length,
    presentDays,
    leaveDays,
    absentDays,
    holidayDays,
    totalOtHours,
    totalOtPay,
    nightBillCount,
    totalNightBill,
    tiffinBillCount,
    totalTiffinBill,
    basicSalary,
    attendanceBonus,
    productionBonus,
    otherBonusesTotal,
    totalExtraIncome,
    grandTotalIncome,
  };
}

export function calculateMonthExpenses(expenses: ExpenseEntry[], monthKey: string): number {
  return roundMoney(
    expenses
      .filter((e) => e.date.startsWith(monthKey))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
}

export function calculateOutstandingDues(dues: ShopDueEntry[]): number {
  return roundMoney(
    dues
      .filter((d) => !d.isSettled)
      .reduce(
        (sum, d) => sum + Math.max(0, (Number(d.amount) || 0) - (Number(d.paidAmount) || 0)),
        0
      )
  );
}

export function calculateLoanTotals(loans: LoanEntry[]) {
  let givenActive = 0;
  let takenActive = 0;
  for (const loan of loans) {
    if (loan.isSettled) continue;
    const amt = Number(loan.amount) || 0;
    if (loan.type === 'given') givenActive = roundMoney(givenActive + amt);
    else takenActive = roundMoney(takenActive + amt);
  }
  return { givenActive, takenActive };
}

export interface DateRangeSummary {
  fromDate: string;
  toDate: string;
  totalDaysLogged: number;
  presentDays: number;
  leaveDays: number;
  absentDays: number;
  holidayDays: number;
  totalOtHours: number;
  totalOtPay: number;
  nightBillCount: number;
  totalNightBill: number;
  tiffinBillCount: number;
  totalTiffinBill: number;
  basicSalary: number;
  attendanceBonus: number;
  productionBonus: number;
  otherBonusesTotal: number;
  monthlyBaseAndBonuses: number;
  totalExtraIncome: number;
  dailyWorkIncome: number;
  grandTotalIncome: number;
}

export function calculateDateRangeSummary(
  logs: WorkLog[],
  config: SalaryConfig,
  fromDate: string,
  toDate: string,
  includeMonthlySalary: boolean
): DateRangeSummary {
  const rangeLogs = logs.filter((l) => l.date >= fromDate && l.date <= toDate);

  let presentDays = 0;
  let leaveDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let totalOtHours = 0;
  let nightBillCount = 0;
  let tiffinBillCount = 0;
  let totalExtraIncome = 0;

  for (const log of rangeLogs) {
    if (log.status === 'present') presentDays++;
    else if (log.status === 'leave') leaveDays++;
    else if (log.status === 'absent') absentDays++;
    else if (log.status === 'holiday') holidayDays++;

    totalOtHours = roundMoney(totalOtHours + (Number(log.otHours) || 0));
    if (log.nightBill) nightBillCount++;
    if (log.tiffinBill) tiffinBillCount++;
    totalExtraIncome = roundMoney(totalExtraIncome + (Number(log.extraIncome) || 0));
  }

  const totalOtPay = roundMoney(totalOtHours * (Number(config.otRatePerHour) || 0));
  const totalNightBill = roundMoney(nightBillCount * (Number(config.nightBillAmount) || 0));
  const totalTiffinBill = roundMoney(tiffinBillCount * (Number(config.tiffinBillAmount) || 0));
  const dailyWorkIncome = roundMoney(totalOtPay + totalNightBill + totalTiffinBill + totalExtraIncome);

  const basicSalary = roundMoney(Number(config.basicSalary) || 0);
  const attendanceBonus = roundMoney(Number(config.attendanceBonus) || 0);
  const productionBonus = roundMoney(Number(config.productionBonus) || 0);
  const otherBonusesTotal = roundMoney(
    (config.otherBonuses || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0)
  );
  const monthlyBaseAndBonuses = roundMoney(
    basicSalary + attendanceBonus + productionBonus + otherBonusesTotal
  );

  const grandTotalIncome = includeMonthlySalary
    ? roundMoney(monthlyBaseAndBonuses + dailyWorkIncome)
    : dailyWorkIncome;

  return {
    fromDate,
    toDate,
    totalDaysLogged: rangeLogs.length,
    presentDays,
    leaveDays,
    absentDays,
    holidayDays,
    totalOtHours,
    totalOtPay,
    nightBillCount,
    totalNightBill,
    tiffinBillCount,
    totalTiffinBill,
    basicSalary,
    attendanceBonus,
    productionBonus,
    otherBonusesTotal,
    monthlyBaseAndBonuses,
    totalExtraIncome,
    dailyWorkIncome,
    grandTotalIncome,
  };
}

export function calculateDateRangeExpenses(
  expenses: ExpenseEntry[],
  fromDate: string,
  toDate: string
): number {
  return roundMoney(
    expenses
      .filter((e) => e.date >= fromDate && e.date <= toDate)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
}

export function calculateDateRangeShopDues(
  dues: ShopDueEntry[],
  fromDate: string,
  toDate: string
) {
  let totalAdded = 0;
  let totalPaid = 0;
  let totalRemaining = 0;
  let count = 0;

  for (const d of dues) {
    if (d.date < fromDate || d.date > toDate) continue;
    const amt = Number(d.amount) || 0;
    const paid = Number(d.paidAmount) || 0;
    if (amt === 0 && !d.items) continue;
    count++;
    totalAdded = roundMoney(totalAdded + amt);
    totalPaid = roundMoney(totalPaid + (d.isSettled ? amt : paid));
    if (!d.isSettled) {
      totalRemaining = roundMoney(totalRemaining + Math.max(0, amt - paid));
    }
  }

  return { totalAdded, totalPaid, totalRemaining, count };
}

export function calculateDateRangeLoans(
  loans: LoanEntry[],
  fromDate: string,
  toDate: string
) {
  let givenTotal = 0;
  let takenTotal = 0;
  let givenActive = 0;
  let takenActive = 0;
  let count = 0;

  for (const ln of loans) {
    if (ln.date < fromDate || ln.date > toDate) continue;
    const amt = Number(ln.amount) || 0;
    if (amt === 0 && ln.isSettled && !ln.note) continue;
    count++;
    if (ln.type === 'given') {
      givenTotal = roundMoney(givenTotal + amt);
      if (!ln.isSettled) givenActive = roundMoney(givenActive + amt);
    } else {
      takenTotal = roundMoney(takenTotal + amt);
      if (!ln.isSettled) takenActive = roundMoney(takenActive + amt);
    }
  }

  return { givenTotal, takenTotal, givenActive, takenActive, count };
}

