export const API_BASE_URL = 'https://diam-web.vercel.app';

export const AUTH_ROUTES = {
  login: '/api/mobile/auth/login',
  loginPin: '/api/mobile/auth/login-pin',
  refresh: '/api/mobile/auth/refresh',
  me: '/api/auth/me',
} as const;

export const API_ROUTES = {
  // stores & inventory
  stores: '/api/stores',
  storeById: (id: number | string) => `/api/stores/${id}`,
  products: '/api/products',
  productById: (id: string) => `/api/products/${id}`,
  movements: '/api/movements',
  movementsHistory: '/api/movements/history',
  movementById: (id: number | string) => `/api/movements/${id}`,
  employeesVerify: '/api/employees/verify',
  cashWithdrawals: '/api/cash-withdrawals',
  cashWithdrawalById: (id: number | string) => `/api/cash-withdrawals/${id}`,

  // cash closing / shift handoff / day management
  cashClosings: '/api/cash-closings',
  cashClosingById: (id: number | string) => `/api/cash-closings/${id}`,
  closingCurrentExpected: '/api/cash-closings/current-expected',
  closingHistory: '/api/cash-closings/history',
  closingOverview: '/api/cash-closings/overview',
  closingTodayStatus: '/api/cash-closings/today-status',
  closingOverdue: '/api/cash-closings/overdue',
  closingUnclosed: '/api/cash-closings/unclosed',
  closingBackfill: '/api/cash-closings/backfill',
  closingClosedDay: '/api/cash-closings/closed-day',

  // accounting (ledger)
  accounts: '/api/accounts',
  accountById: (id: number | string) => `/api/accounts/${id}`,
  categories: '/api/categories',
  categoryById: (id: number | string) => `/api/categories/${id}`,
  transactions: '/api/transactions',
  transactionById: (id: number | string) => `/api/transactions/${id}`,

  // payroll & tips
  payroll: '/api/payroll',
  payrollById: (id: number | string) => `/api/payroll/${id}`,

  // schedule & members
  schedule: '/api/schedule',
  members: '/api/admin/members',
  memberById: (id: number | string) => `/api/admin/members/${id}`,

  // staff self-view
  my: '/api/my',

  // reports & dashboard
  dashboardStats: '/api/dashboard/stats',
  reports: '/api/reports',
} as const;
