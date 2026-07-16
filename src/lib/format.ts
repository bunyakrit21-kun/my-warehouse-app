import { getDateLocale } from '@/lib/i18n';

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  TH: 'THB', VN: 'VND', TW: 'TWD', US: 'USD', CN: 'CNY',
};

export function formatCurrency(amount: number, country = 'TH'): string {
  const currency = CURRENCY_BY_COUNTRY[country] ?? 'THB';
  try {
    return new Intl.NumberFormat(getDateLocale(), { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ฿`;
  }
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString(getDateLocale(), { day: 'numeric', month: 'short' });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
}

export function todayBusinessMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
