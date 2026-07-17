import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { useAuth } from '@/lib/auth-context';
import type { Store } from '@/types/inventory';
import { getStoresCache, setStoresCache } from '@/lib/stores-cache';

export function useCurrentStore() {
  const { user } = useAuth();
  const [stores, setStores] = useState<Store[]>(getStoresCache() ?? []);
  const [fetchedStoreId, setFetchedStoreId] = useState<number | null>(getStoresCache()?.[0]?.id ?? null);
  const [isFetching, setIsFetching] = useState(false);

  useEffect(() => {
    if (!user || user.type === 'staff') return;

    // มีแคชแล้ว → ใช้เลย ไม่ยิงซ้ำ
    const cached = getStoresCache();
    if (cached) {
      setStores(cached);
      setFetchedStoreId((current) => current ?? (cached[0]?.id ?? null));
      return;
    }

    let cancelled = false;
    setIsFetching(true);
    api
      .get<Store[]>(API_ROUTES.stores)
      .then(({ data }) => {
        setStoresCache(data);
        if (cancelled) return;
        setStores(data);
        setFetchedStoreId((current) => current ?? (data[0]?.id ?? null));
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const storeId = user?.type === 'staff' ? user.storeId : fetchedStoreId;
  const isLoading = user == null || (user.type !== 'staff' && isFetching && stores.length === 0);

  return { storeId, stores, isLoading };
}
