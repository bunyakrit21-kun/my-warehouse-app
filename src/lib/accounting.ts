import { AxiosError } from 'axios';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import i18n from '@/lib/i18n';
import type { Account, LedgerTransaction, TransactionCategory } from '@/types/finance';

function toError(error: unknown): Error {
  if (error instanceof AxiosError && error.response) {
    return new Error(error.response.data?.error ?? i18n.t('common.genericErrorMessage'));
  }
  return error instanceof Error ? error : new Error(i18n.t('common.genericErrorMessage'));
}

export async function getAccounts(storeId: number): Promise<Account[]> {
  const { data } = await api.get<Account[]>(API_ROUTES.accounts, { params: { storeId } });
  return data;
}

export async function getCategories(storeId: number): Promise<TransactionCategory[]> {
  const { data } = await api.get<TransactionCategory[]>(API_ROUTES.categories, { params: { storeId } });
  return data;
}

export async function getTransactions(storeId: number, from?: string, to?: string): Promise<LedgerTransaction[]> {
  const { data } = await api.get<LedgerTransaction[]>(API_ROUTES.transactions, { params: { storeId, from, to } });
  return data;
}

export async function createTransaction(body: {
  storeId: number; accountId: number; type: 'income' | 'expense' | 'transfer';
  amount: number; categoryId?: number | null; transferToAccountId?: number | null; note?: string | null;
}): Promise<void> {
  try {
    await api.post(API_ROUTES.transactions, body);
  } catch (error) {
    throw toError(error);
  }
}
