import { useDeferredValue, useMemo, useState } from 'react';

import { searchFabrics, type Fabric } from '@shared/domain/catalog';
import { compareTurkish } from '@shared/lib/text';

/** Telefon katalog listesinin araması ve marka süzgeci. `all` bellekte hazır; yazarken liste geriden gelir. */
export function useFabricSearch(all: readonly Fabric[]) {
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);
  const brands = useMemo(() => [...new Set(all.map((fabric) => fabric.brand))].sort(compareTurkish), [all]);
  const results = useMemo(
    () => searchFabrics(all, deferredQuery).filter((fabric) => brand === null || fabric.brand === brand),
    [all, deferredQuery, brand]
  );

  function reset() {
    setQuery('');
    setBrand(null);
  }

  return { query, setQuery, brand, setBrand, brands, results, reset };
}
