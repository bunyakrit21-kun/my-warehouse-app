import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import type { ScheduleData } from '@/types/finance';

export async function getSchedule(storeId: number, weekStart: string, days = 7): Promise<ScheduleData> {
  const { data } = await api.get<ScheduleData>(API_ROUTES.schedule, { params: { storeId, weekStart, days } });
  return data;
}

export async function assignShift(storeId: number, workDate: string, shiftId: number, userId: number, duty?: string): Promise<{ id: number; duty: string | null }> {
  const { data } = await api.post<{ success: boolean; id: number; duty: string | null }>(API_ROUTES.schedule, { storeId, workDate, shiftId, userId, duty });
  return { id: data.id, duty: data.duty };
}

export async function updateEntry(storeId: number, id: number, patch: { checkedIn?: boolean; duty?: string }): Promise<void> {
  await api.patch(API_ROUTES.schedule, { storeId, id, ...patch });
}

export async function removeEntry(storeId: number, id: number): Promise<void> {
  await api.delete(API_ROUTES.schedule, { data: { storeId, id } });
}
