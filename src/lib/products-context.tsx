import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { useCurrentStore } from '@/hooks/use-current-store';
import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import type { Product } from '@/types/inventory';

type ProductsContextValue = {
  products: Product[] | null;
  isLoading: boolean;
  isRefreshing: boolean;
  refetch: () => Promise<void>;
};

const ProductsContext = createContext<ProductsContextValue | null>(null);

// Shared across every screen (home, stock, movement) so switching tabs doesn't
// re-fetch the full product list from the network every time — it's fetched
// once per store and only refreshed explicitly (pull-to-refresh or after a
// create/edit/delete/movement mutation).
export function ProductsProvider({ children }: PropsWithChildren) {
  const { storeId, isLoading: isStoreLoading } = useCurrentStore();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    api.get<Product[]>(API_ROUTES.products, { params: { storeId } }).then(({ data }) => {
      if (cancelled) return;
      setProducts(data);
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const refetch = useCallback(async () => {
    if (storeId == null) return;
    setIsRefreshing(true);
    try {
      const { data } = await api.get<Product[]>(API_ROUTES.products, { params: { storeId } });
      setProducts(data);
    } finally {
      setIsRefreshing(false);
    }
  }, [storeId]);

  const value = useMemo<ProductsContextValue>(
    () => ({
      products,
      isLoading: isStoreLoading || (storeId != null && products === null),
      isRefreshing,
      refetch,
    }),
    [products, isStoreLoading, storeId, isRefreshing, refetch],
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts must be used within a ProductsProvider');
  return ctx;
}
