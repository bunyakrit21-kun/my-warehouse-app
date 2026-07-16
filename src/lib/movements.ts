import { getDateLocale } from '@/lib/i18n';
import type { CashWithdrawal, Movement, RawCashWithdrawal, RawMovement } from '@/types/inventory';

function formatTime(isoDate: string) {
  return new Date(isoDate).toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
}

export function formatMovement(raw: RawMovement): Movement {
  return {
    id: raw.id,
    time: formatTime(raw.created_at),
    type: raw.type,
    itemName: raw.product_name ?? '-',
    qty: raw.qty,
    unit: raw.unit ?? '',
    note: raw.note,
    user: raw.employee_name ?? raw.employee_pin ?? '-',
  };
}

export function formatCashWithdrawal(raw: RawCashWithdrawal): CashWithdrawal {
  return {
    id: raw.id,
    time: formatTime(raw.created_at),
    amount: raw.amount,
    reason: raw.reason,
    user: raw.employee_name ?? raw.employee_pin ?? '-',
  };
}
