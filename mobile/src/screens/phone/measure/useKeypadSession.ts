import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { applyQuickKey } from '@shared/domain/quickMeasure';

export interface KeypadSession<T> {
  target: T | null;
  text: string;
  /** `false` iken görünen metin kayıtlı değerdir; ilk tuş onun yerine yazar. */
  typed: boolean;
}

export interface KeypadOptions<T> {
  disabled: boolean;
  limits: (target: T) => Parameters<typeof applyQuickKey>[2];
  /** Kayıtlı değerin metni; alan artık yoksa `null`. */
  saved: (target: T) => string | null;
  /** Yazılan metin (sondaki virgül atılmış); boş metin alanı boşaltır. */
  write: (target: T, text: string) => void;
}

/**
 * Telefonun tuş takımı oturumu (ölçü ekranı ve ürün sayfası). Yazılan sayı alandan çıkınca, ekrandan ayrılınca ve
 * uygulama arkaya alınınca `write` ile kaydedilir; salt okunura düşünce yazılmadan kapanır.
 */
export function useKeypadSession<T>(options: KeypadOptions<T>) {
  const closed: KeypadSession<T> = { target: null, text: '', typed: false };
  // Art arda iki tuş yeniden çizimden önce gelebilir: güncel durum ref'te, state yalnız çizim için.
  const ref = useRef<KeypadSession<T>>(closed);
  const [session, setSession] = useState<KeypadSession<T>>(closed);
  const latest = useRef(options);
  latest.current = options;

  function update(next: KeypadSession<T>): void {
    ref.current = next;
    setSession(next);
  }

  function write(target: T, text: string): void {
    latest.current.write(target, text.replace(/,$/, ''));
  }

  function commit(): void {
    const { target, text, typed } = ref.current;
    if (target === null || !typed) return;
    update({ target, text, typed: false });
    write(target, text);
  }

  /** Yazılanı kaydetmeden kapatır (alan siliniyor ya da yazım kapandı). */
  function discard(): void {
    update(closed);
  }

  function close(): void {
    commit();
    discard();
  }

  function open(target: T): void {
    commit();
    if (latest.current.disabled) return;
    const text = latest.current.saved(target);
    if (text !== null) update({ target, text, typed: false });
  }

  function press(key: string): void {
    const { target, text, typed } = ref.current;
    if (target === null) return;
    const base = !typed && key !== 'back' ? '' : text;
    update({ target, text: applyQuickKey(base, key, latest.current.limits(target)), typed: true });
  }

  /** Alanı boşaltır, tuş takımı aynı alanda kalır. */
  function clear(): void {
    const { target } = ref.current;
    if (target === null) return;
    update({ target, text: '', typed: false });
    write(target, '');
  }

  /** Yazılan taslağı bırakır: alanın değeri başka yoldan yazılacak. */
  function forgetTyped(): void {
    update({ ...ref.current, typed: false });
  }

  useEffect(() => {
    if (options.disabled) discard();
  }, [options.disabled]);

  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') commitRef.current();
    });
    return () => {
      subscription.remove();
      commitRef.current();
    };
  }, []);

  return {
    session,
    current: () => ref.current,
    open,
    press,
    clear,
    commit,
    close,
    discard,
    forgetTyped,
  };
}
