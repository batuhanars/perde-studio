import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * Yazdığını yalnız alandan çıkışta (blur) kaydeden alanlar için (Tablet Canlı B2-6): ekran kapanırken blur gelmeyebilir,
 * Android arkadaki süreci öldürebilir. `commit` sökülürken ve uygulama arkaya alınırken son haliyle çağrılır.
 * `commit` idempotent olmalı: kaydedilecek bir şey yoksa hiçbir şey yazmaz.
 */
export function useCommitOnLeave(commit: () => void): void {
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') latest.current();
    });
    return () => {
      subscription.remove();
      latest.current();
    };
  }, []);
}
