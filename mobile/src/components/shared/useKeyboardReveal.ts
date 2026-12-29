import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type ScrollView, TextInput, type View } from 'react-native';

import { TOUCH } from '../../theme/layout';

/** Odaklı alanın üstünde bırakılan pay: alanın etiketi bu payın içinde kalır. */
const LABEL_ALLOWANCE = TOUCH.rowMax;
/** Odaklı alanın altında bırakılan pay. */
const BOTTOM_ALLOWANCE = TOUCH.rowMin / 2;
/** Dokunuştan sonra odağın yerleşmesini bekleme (ms). */
const FOCUS_SETTLE_MS = 80;

/**
 * Odaklanan alan klavyenin üstünde görünür kalır (Form Klavye K1 mantığı, `FormModal`dan çıkarıldı; Teslim Revize AN6/29).
 * Klavye yüksekliği `keyboardHeight` olarak döner: çağıran onu kaydırma kabını saran görünümün alt iç boşluğuna yazar
 * (kap klavyenin üstünde biter; kenardan kenara pencerede sistem yeniden boyutlandırmaz); `scrollProps` `ScrollView`e yayılır: odaklı alanı ekran koordinatında ölçüp kabı
 * gerektiği kadar kaydırır. Paket yok, yalnız RN.
 */
export function useKeyboardReveal() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Verilen görünümü kaydırma kabının içine getirir (odaklı metin alanı ya da telefonun açık ölçü alanı). */
  const revealNode = useCallback((node: Pick<View, 'measureInWindow'> | null | undefined) => {
    const scroll = scrollRef.current;
    if (scroll === null || node === null || node === undefined) return;
    node.measureInWindow((_x, inputY, _w, inputH) => {
      // ScrollView örneği çalışma anında NativeMethods taşır; tipi bunu açmıyor.
      (scroll as unknown as View).measureInWindow((_sx, viewTop, _sw, viewH) => {
        const windowBottom = viewTop + viewH;
        const needTop = inputY - LABEL_ALLOWANCE;
        const needBottom = inputY + inputH + BOTTOM_ALLOWANCE;
        let delta = 0;
        if (needBottom > windowBottom) delta = needBottom - windowBottom;
        // Görünür alan etiket + alandan küçükse üst (etiket) öncelikli.
        if (needTop - delta < viewTop) delta = needTop - viewTop;
        if (delta !== 0) scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      });
    });
  }, []);

  const revealFocusedInput = useCallback(() => revealNode(TextInput.State.currentlyFocusedInput()), [revealNode]);

  const revealSoon = useCallback(() => {
    if (settleTimer.current !== null) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(revealFocusedInput, FOCUS_SETTLE_MS);
  }, [revealFocusedInput]);

  useEffect(
    () => () => {
      if (settleTimer.current !== null) clearTimeout(settleTimer.current);
    },
    [],
  );

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      revealSoon();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [revealSoon]);

  const scrollProps = {
    ref: scrollRef,
    scrollEventThrottle: 16,
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      scrollY.current = event.nativeEvent.contentOffset.y;
    },
    onLayout: revealSoon,
    onTouchEnd: revealSoon,
  } as const;

  return { keyboardHeight, scrollProps, revealNode };
}
