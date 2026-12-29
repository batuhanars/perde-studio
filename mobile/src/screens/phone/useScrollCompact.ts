import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Parmak titremesi yön sayılmasın diye en az yol (dp). */
const TURN = 10;

/** Aşağı kaydırınca `true`, yukarı kaydırınca ya da listenin başında `false`. */
export function useScrollCompact() {
  const [compact, setCompact] = useState(false);
  const anchor = useRef(0);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    const moved = y - anchor.current;
    if (y > 0 && Math.abs(moved) < TURN) return;
    anchor.current = y;
    setCompact(y > 0 && moved > 0);
  }, []);
  return { compact, onScroll };
}
