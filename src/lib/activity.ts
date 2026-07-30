import type { SymbolViewProps } from 'expo-symbols';
import type { TFunction } from 'i18next';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { formatCurrency } from '@/lib/format';
import { getDateLocale } from '@/lib/i18n';
import type { RawCashWithdrawal, RawMovement } from '@/types/inventory';

export type ActivityKind = 'MOVE_IN' | 'MOVE_OUT' | 'CASH_OUT';

export type Activity = {
  key: string;
  createdAt: string;
  kind: ActivityKind;
  title: string;
  user: string;
  value: string;
};

export const ACTIVITY_ICON: Record<ActivityKind, SymbolViewProps['name']> = {
  MOVE_IN: { ios: 'arrow.down.circle.fill', android: 'arrow_circle_down', web: 'arrow_circle_down' },
  MOVE_OUT: { ios: 'arrow.up.circle.fill', android: 'arrow_circle_up', web: 'arrow_circle_up' },
  CASH_OUT: { ios: 'banknote.fill', android: 'payments', web: 'payments' },
};

export const ACTIVITY_COLOR: Record<ActivityKind, string> = {
  MOVE_IN: '#1B9C57',
  MOVE_OUT: '#D93025',
  CASH_OUT: '#C9820A',
};

export function activityWhen(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return time;
  const date = d.toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'short' });
  return `${date} · ${time}`;
}

export async function fetchActivities(storeId: number, t: TFunction): Promise<Activity[]> {
  const [mv, cw] = await Promise.all([
    api.get<RawMovement[]>(API_ROUTES.movements, { params: { storeId } }),
    api.get<RawCashWithdrawal[]>(API_ROUTES.cashWithdrawals, { params: { storeId } }),
  ]);
  const acts: Activity[] = [
    ...mv.data.map((m): Activity => ({
      key: `m${m.id}`,
      createdAt: m.created_at,
      kind: m.type,
      title: `${m.type === 'MOVE_IN' ? t('notif.moveIn') : t('notif.moveOut')} · ${m.product_name ?? '-'}`,
      user: m.employee_name ?? m.employee_pin ?? '-',
      value: `${m.type === 'MOVE_IN' ? '+' : '−'}${m.qty} ${m.unit ?? ''}`.trim(),
    })),
    ...cw.data.map((c): Activity => ({
      key: `c${c.id}`,
      createdAt: c.created_at,
      kind: 'CASH_OUT',
      title: `${t('notif.cashOut')}${c.reason ? ` · ${c.reason}` : ''}`,
      user: c.employee_name ?? c.employee_pin ?? '-',
      value: `−${formatCurrency(c.amount, 'TH')}`,
    })),
  ];
  acts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return acts;
}
