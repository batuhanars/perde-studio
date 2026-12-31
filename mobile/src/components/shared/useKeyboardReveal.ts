import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, type ScrollView, TextInput, type View } from 'react-native';

import { TOUCH } from '../../theme/layout';

/** Odaklı alanın üstünde bırakılan pay: alanın etiketi bu payın içinde kalır. */
const LABEL_ALLOWANCE = TOUCH.rowMax;
/** Odaklı alanın altında bırakılan pay. */
const BOTTOM_ALLOWANCE = TOUCH.rowMin / 2;
/** Dokunuştan sonra odağın yerleşmesini bekleme (ms). */
const FOCUS_SETTLE_MS = 80;
/** Bundan alçak ekran klavyesi olmaz (dp). */
const MIN_KEYBOARD_HEIGHT = 120;
/** Boy bilinmiyorken klavyeye ayrılan pay (pencere yüksekliğinin oranı). */
const FALLBACK_KEYBOARD_RATIO = 0.4;
/** Yatay tablette klavye ekranın daha büyük bölümünü kaplar (ölçüldü: 800 dp'de %46). */
const FALLBACK_KEYBOARD_RATIO_LANDSCAPE = 0.5;

/**
 * Android klavyesi bazen önce ince bir şeritle açılır, sonra tam boya çıkar; React Native yalnız ilk boyu bildirir
 * (ölçüldü: 24 dp, sonra 312 dp) ve Kaydet klavyenin altında kalır. Gerçek olamayacak kadar küçük boy yerine tahmin döner.
 */
export function usableKeyboardHeight(reported: number, window: { width: number; height: number }): number {
  if (reported >= MIN_KEYBOARD_HEIGHT) return reported;
  const ratio = window.width > window.height ? FALLBACK_KEYBOARD_RATIO_LANDSCAPE : FALLBACK_KEYBOARD_RATIO;
  return Math.round(window.height * ratio);
}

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
      setKeyboardHeight(usableKeyboardHeight(event.endCoordinates.height, Dimensions.get('window')));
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
