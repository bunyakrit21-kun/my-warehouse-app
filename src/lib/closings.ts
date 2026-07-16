import { AxiosError } from 'axios';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import i18n from '@/lib/i18n';
import type {
  ClosingExpected, ClosingOverview, ClosingResult, ClosingSubmit,
  ShiftTodayStatus, UnclosedDay,
} from '@/types/finance';

function toError(error: unknown): Error {
  if (error instanceof AxiosError && error.response) {
    return new Error(error.response.data?.error ?? i18n.t('common.genericErrorMessage'));
  }
  return error instanceof Error ? error : new Error(i18n.t('common.genericErrorMessage'));
}

export async function getClosingExpected(storeId: number): Promise<ClosingExpected> {
  const { data } = await api.get<ClosingExpected>(API_ROUTES.closingCurrentExpected, { params: { storeId } });
  return data;
}

export async function submitClosing(body: ClosingSubmit): Promise<ClosingResult> {
  try {
    const { data } = await api.post<ClosingResult>(API_ROUTES.cashClosings, body);
    return data;
  } catch (error) {
    throw toError(error);
  }
}

export async function getUnclosedDays(storeId: number): Promise<UnclosedDay[]> {
  const { data } = await api.get<{ days: UnclosedDay[] }>(API_ROUTES.closingUnclosed, { params: { storeId } });
  return data.days ?? [];
}

export async function getTodayStatus(storeId: number): Promise<{ businessDate: string; shifts: ShiftTodayStatus[] }> {
  const { data } = await api.get<{ businessDate: string; shifts: ShiftTodayStatus[] }>(
    API_ROUTES.closingTodayStatus, { params: { storeId } },
  );
  return data;
}

export async function getClosingOverview(storeId: number, month: string): Promise<ClosingOverview> {
  const { data } = await api.get<ClosingOverview>(API_ROUTES.closingOverview, { params: { storeId, month } });
  return data;
}

export async function backfillClosing(storeId: number, businessDate: string, cashSales: number): Promise<void> {
  try {
    await api.post(API_ROUTES.closingBackfill, { storeId, businessDate, cashSales });
  } catch (error) {
    throw toError(error);
  }
}

export async function markClosedDay(storeId: number, businessDate: string, reason?: string): Promise<void> {
  try {
    await api.post(API_ROUTES.closingClosedDay, { storeId, businessDate, reason });
  } catch (error) {
    throw toError(error);
  }
}

export async function unmarkClosedDay(storeId: number, businessDate: string): Promise<void> {
  await api.delete(API_ROUTES.closingClosedDay, { data: { storeId, businessDate } });
}

export async function updateClosing(
  id: number,
  body: { countedAmount?: number; countMethod?: string; discrepancyReason?: string | null; discrepancyNote?: string | null; businessDate?: string; password?: string; acknowledge?: boolean },
): Promise<void> {
  try {
    await api.patch(API_ROUTES.cashClosingById(id), body);
  } catch (error) {
    throw toError(error);
  }
}

export async function deleteClosing(id: number, password: string): Promise<void> {
  try {
    await api.delete(API_ROUTES.cashClosingById(id), { data: { password } });
  } catch (error) {
    throw toError(error);
  }
}
