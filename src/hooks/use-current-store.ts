import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { useAuth } from '@/lib/auth-context';
import type { Store } from '@/types/inventory';

export function useCurrentStore() {
  const { user } = useAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [storeId, setStoreId] = useState<number | null>(
    user?.type === 'staff' ? user.storeId : null,
  );
  const [isLoading, setIsLoading] = useState(user?.type !== 'staff');

  useEffect(() => {
    if (!user || user.type === 'staff') return;

    let cancelled = false;
    api
      .get<Store[]>(API_ROUTES.stores)
      .then(({ data }) => {
        if (cancelled) return;
        setStores(data);
        setStoreId((current) => current ?? (data[0]?.id ?? null));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  return { storeId, stores, isLoading };
}
