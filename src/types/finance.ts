// ---- Cash closing / shift handoff / day management ----
export type ClosingShift = {
  id: number;
  name: string;
  start_time: string;
  end_time: string | null;
  color: string;
};

export type ClosingWithdrawal = {
  id: number;
  amount: string;
  reason: string;
  employeeName: string | null;
  createdAt: string;
};

// GET /api/cash-closings/current-expected
export type ClosingExpected = {
  businessDate: string;
  shift: ClosingShift | null;
  shifts: ClosingShift[];
  openingFloat: number;
  drawerFloat: number;
  suggestDayClose: boolean;
  withdrawals: ClosingWithdrawal[];
  withdrawalsTotal: number;
  openingFrom: { closedByName: string | null; shiftName: string | null; createdAt: string } | null;
  openingIsNewDay: boolean;
};

// POST /api/cash-closings body
export type ClosingSubmit = {
  storeId: number;
  shiftId: number | null;
  cashSales: number;
  countedAmount: number;
  countMethod: 'quick' | 'detailed';
  denominationBreakdown?: Record<string, number> | null;
  discrepancyReason?: string | null;
  discrepancyNote?: string | null;
  pin: string;
  isDayClose: boolean;
  keptInDrawer?: number;
};

// POST /api/cash-closings response
export type ClosingResult = {
  success: boolean;
  id: number;
  expectedAmount: number;
  difference: number;
  isDayClose: boolean;
  keptInDrawer: number | null;
  cashOut: number | null;
  closedByName: string;
};

export type UnclosedDay = { businessDate: string; hasPartialClose: boolean };

// GET /api/cash-closings/today-status
export type ShiftTodayStatus = {
  id: number;
  name: string;
  startTime: string;
  endTime: string | null;
  color: string | null;
  isCurrent: boolean;
  scheduledStaff: string[];
  closing: {
    id: number;
    countedAmount: number;
    shiftCash: number;
    difference: number;
    closedByName: string | null;
    createdAt: string;
  } | null;
};

// GET /api/cash-closings/overview
export type OverviewClosing = {
  id: number;
  businessDate: string;
  shiftId: number | null;
  openingFloat: string;
  withdrawalsTotal: string;
  countedAmount: string;
  difference: string;
  isDayClose: boolean;
  scheduleMismatch: boolean;
  countMethod: 'quick' | 'detailed';
  createdAt: string;
  closedByName: string | null;
  shiftName: string | null;
};
export type ClosedDayMarker = { businessDate: string; reason: string | null };
export type ClosingOverview = {
  month: string;
  shifts: ClosingShift[];
  closings: OverviewClosing[];
  schedule: { workDate: string; shiftId: number; name: string }[];
  closedDays: ClosedDayMarker[];
};

// ---- Accounting (ledger) ----
export type Account = {
  id: number;
  name: string;
  accountType: string;
  icon: string | null;
  currentBalance: string;
  isDefaultCash: boolean;
  isSystem: boolean;
};
export type TransactionCategory = {
  id: number;
  name: string;
  type: 'income' | 'expense';
  icon: string | null;
  isSystem: boolean;
};
export type LedgerTransaction = {
  id: number;
  type: 'income' | 'expense' | 'transfer';
  amount: string;
  note: string | null;
  businessDate: string;
  source: 'manual' | 'cash_closing' | 'cash_closing_dayclose' | 'cash_withdrawal' | 'payroll';
  createdAt: string;
  accountName: string | null;
  transferToAccountName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryType: string | null;
  createdByName: string | null;
};

// ---- Payroll & tips ----
export type PayrollPeriod = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  tipPool: string;
  status: 'draft' | 'paid';
  paidAt: string | null;
  createdAt: string;
  totalBase: string;
  totalTip: string;
};
export type PayrollLine = {
  userId: number;
  name: string;
  duty: string | null;
  payType: 'monthly' | 'hourly';
  hours: string;
  monthlyAmount: string;
  hourlyRate: string;
  basePay: string;
  tipAmount: string;
  note: string | null;
};
export type PayrollDetail = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  tipPool: number;
  status: 'draft' | 'paid';
  lines: PayrollLine[];
};

// ---- Schedule ----
export type ScheduleShift = {
  id: number;
  name: string;
  start_time: string;
  end_time: string | null;
  color: string;
  sort_order: number;
};
export type ScheduleEntry = {
  id: number;
  work_date: string;
  shift_id: number;
  user_id: number;
  user_name: string;
  checked_in_at: string | null;
  duty: string | null;
  user_duty: string | null;
};
export type ScheduleEmployee = { id: number; name: string; duty: string | null };
export type ScheduleData = {
  shifts: ScheduleShift[];
  entries: ScheduleEntry[];
  employees: ScheduleEmployee[];
};

// ---- Staff self-view (/api/my) ----
export type MyScheduleItem = {
  id: number;
  workDate: string;
  shiftName: string;
  startTime: string;
  endTime: string | null;
  color: string | null;
  duty: string | null;
  checkedInAt: string | null;
};
export type MyPayslip = {
  id: number;
  periodName: string;
  status: string;
  startDate: string;
  endDate: string;
  payType: 'monthly' | 'hourly';
  hours: string;
  monthlyAmount: string;
  hourlyRate: string;
  basePay: string;
  tipAmount: string;
};
export type MyData = {
  name: string;
  schedule: MyScheduleItem[];
  payslips: MyPayslip[];
};

// ---- Store member (for staff management) ----
export type StoreMember = {
  id: number;
  name: string;
  role: string;
  duty: string | null;
};
