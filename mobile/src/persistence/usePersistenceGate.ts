import { useEffect, useState } from 'react';

import { startPersistence } from './startPersistence';

export type PersistenceGate = 'loading' | 'ready' | { error: unknown };

/**
 * `_layout` kapısı (contract §6a). Kalıcılığı bir kez başlatır; `'ready'`
 * olana kadar route'lar mount edilmez. Hata durumunda `{ error }` döner,
 * store'lar boş başlatılmaz (K10). `startPersistence` idempotent olduğundan
 * StrictMode'un çift effect'i ikinci abonelik açmaz.
 */
export function usePersistenceGate(): PersistenceGate {
  const [gate, setGate] = useState<PersistenceGate>('loading');

  useEffect(() => {
    const result = startPersistence();
    setGate(result.ok ? 'ready' : { error: result.error });
  }, []);

  return gate;
}
