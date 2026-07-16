import { AxiosError } from 'axios';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import i18n from '@/lib/i18n';

export type VerifiedEmployee = {
  name: string;
  role: string;
};

export async function verifyEmployeePin(pin: string, storeId: number): Promise<VerifiedEmployee> {
  try {
    const { data } = await api.post<VerifiedEmployee>(API_ROUTES.employeesVerify, { pin, storeId });
    return data;
  } catch (error) {
    if (error instanceof AxiosError && error.response) {
      throw new Error(error.response.data?.error ?? i18n.t('common.pinInvalid'));
    }
    throw error;
  }
}
