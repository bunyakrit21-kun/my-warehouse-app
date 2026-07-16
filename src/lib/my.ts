import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import type { MyData } from '@/types/finance';

// หน้าของพนักงานเอง: ตารางงาน + สลิปเงินเดือน + ทิป (อ่านของ user ตัวเองจาก token)
export async function getMyData(from?: string): Promise<MyData> {
  const { data } = await api.get<MyData>(API_ROUTES.my, { params: from ? { from } : undefined });
  return data;
}
