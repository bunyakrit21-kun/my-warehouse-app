import { AxiosError } from 'axios';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import i18n from '@/lib/i18n';
import type { PayrollDetail, PayrollLine, PayrollPeriod } from '@/types/finance';

function toError(error: unknown): Error {
  if (error instanceof AxiosError && error.response) {
    return new Error(error.response.data?.error ?? i18n.t('common.genericErrorMessage'));
  }
  return error instanceof Error ? error : new Error(i18n.t('common.genericErrorMessage'));
}

export async function getPayrollPeriods(storeId: number): Promise<PayrollPeriod[]> {
  const { data } = await api.get<PayrollPeriod[]>(API_ROUTES.payroll, { params: { storeId } });
  return data;
}

export async function getPayrollDetail(id: number): Promise<PayrollDetail> {
  const { data } = await api.get<PayrollDetail>(API_ROUTES.payrollById(id));
  return data;
}

export async function createPayrollPeriod(body: {
  storeId: number; name: string; startDate: string; endDate: string; tipPool: number;
}): Promise<number> {
  try {
    const { data } = await api.post<{ id: number }>(API_ROUTES.payroll, body);
    return data.id;
  } catch (error) {
    throw toError(error);
  }
}

export type PayrollLineInput = Pick<PayrollLine, 'userId' | 'payType'> & {
  hours: number; monthlyAmount: number; hourlyRate: number; note?: string | null;
};

export async function savePayroll(id: number, action: 'save' | 'finalize', tipPool: number, lines: PayrollLineInput[]): Promise<void> {
  try {
    await api.patch(API_ROUTES.payrollById(id), { action, tipPool, lines });
  } catch (error) {
    throw toError(error);
  }
}

export async function reopenPayroll(id: number): Promise<void> {
  await api.patch(API_ROUTES.payrollById(id), { action: 'reopen' });
}

export async function deletePayroll(id: number): Promise<void> {
  await api.delete(API_ROUTES.payrollById(id));
}

// ทิปแบ่งตามชั่วโมง — คำนวณฝั่ง client ให้ preview (ตรงกับ lib/payroll.ts ของเว็บ)
export function computePreview(lines: { payType: 'monthly' | 'hourly'; hours: number; monthlyAmount: number; hourlyRate: number }[], tipPool: number) {
  const totalHours = lines.reduce((s, l) => s + (Number(l.hours) || 0), 0);
  const pool = Math.max(0, Number(tipPool) || 0);
  return lines.map((l) => {
    const base = l.payType === 'hourly' ? (Number(l.hourlyRate) || 0) * (Number(l.hours) || 0) : (Number(l.monthlyAmount) || 0);
    const tip = totalHours > 0 ? ((Number(l.hours) || 0) / totalHours) * pool : 0;
    return { base: Math.round(base * 100) / 100, tip: Math.round(tip * 100) / 100 };
  });
}
