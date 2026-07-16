export type Store = {
  id: number;
  name: string;
  business_type: string;
};

export type Product = {
  id: string;
  name: string;
  category: string;
  zone: string;
  stock: number;
  minStock: number;
  unit: string;
  image: string;
  isFresh: boolean;
  parLevel: number | null;
  createdAt: string;
};

export type MovementType = 'MOVE_IN' | 'MOVE_OUT';

export type Movement = {
  id: number;
  time: string;
  type: MovementType;
  itemName: string | null;
  qty: number;
  unit?: string;
  note: string | null;
  user: string | null;
};

// Shape returned by GET /api/movements (unlike /api/movements/history, this route
// does not alias its columns — callers must map it via formatMovement).
export type RawMovement = {
  id: number;
  created_at: string;
  type: MovementType;
  qty: number;
  note: string | null;
  employee_pin: string | null;
  product_name: string | null;
  unit: string | null;
  employee_name: string | null;
};

export type CashWithdrawal = {
  id: number;
  time: string;
  amount: number;
  reason: string;
  user: string;
};

export type RawCashWithdrawal = {
  id: number;
  amount: number;
  reason: string;
  employee_pin: string | null;
  created_at: string;
  employee_name: string | null;
};
