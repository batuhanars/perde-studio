import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

interface FormModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  /** `false` iken "Kaydet" pasif (soluk). */
  canSave: boolean;
  /** Alanlar; kaydırılabilir gövdeye girer. */
  children: ReactNode;
}

/**
 * Küçük form kutusu — `NewCustomerBox`un modal kalıbı (Fiyat contract §5b/§5c):
 * uygulama içi kutu (sistem `Alert` değil), köşe 18, başlık şeridi + sağda
 * 48x48 kapatma düğmesi, kaydırılabilir alanlar, altta tam genişlik "Kaydet".
 * Üçüncü kullanım yeri (müşteri kutusu, kumaş formu, pile formu) olduğu için
 * iskelet burada tek yerde; `NewCustomerBox` kendi odak mekaniğiyle (Modal
 * `onShow` gecikmeli odak) olduğu gibi duruyor, bu turda dokunulmadı.
 *
 * **Otomatik odak YOK:** `NewCustomerBox`ta cihazda ölçülen Modal/IME
 * yarışı (hızlı alan değiştirince harf kaybı, `StateWrapperImpl` çökmesi)
 * bu kutuda hiç yeniden üretilmesin diye ilk alan kendiliğinden odaklanmaz,
 * usta dokunur.
 *
 * Klavye açılınca kutu görünür kalır: `KeyboardAvoidingView` Modal içinde
 * çalışmıyor (bkz. `NewCustomerBox`), klavye yüksekliği dış kapsayıcının alt
 * iç boşluğuna yazılır. İçerik yalnız `visible` iken mount edilir (her açılışta
 * taze `TextInput`).
 *
 * **Odaklanan alan görünür kalır** (Form Klavye K1): yatay tablette klavye
 * ekranın yarısından fazlasını kaplar, gövde küçülür ve alttaki alanlar
 * görünür alanın dışında kalırdı. Gövde yeniden ölçülünce (klavye açıldı/kapandı)
 * ve gövdeye dokunulunca `revealFocusedInput` odaklı alanı ekran koordinatında
 * ölçüp `ScrollView`i gerektiği kadar kaydırır; çağıranlar ref/onFocus taşımaz.
 */

/** Odaklı alanın üstünde bırakılan pay: alanın etiketi (`gap-1.5` + etiket satırı) bu payın içinde kalır. */
const LABEL_ALLOWANCE = TOUCH.rowMax;
/** Odaklı alanın altında bırakılan pay. */
const BOTTOM_ALLOWANCE = TOUCH.rowMin / 2;
/** Dokunuştan sonra odağın yerleşmesini bekleme (ms). */
const FOCUS_SETTLE_MS = 80;

export function FormModal({ visible, title, onClose, onSave, canSave, children }: FormModalProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revealFocusedInput = useCallback(() => {
    const scroll = scrollRef.current;
    const input = TextInput.State.currentlyFocusedInput();
    if (scroll === null || input === null || input === undefined) return;
    input.measureInWindow((_x, inputY, _w, inputH) => {
      // ScrollView örneği çalışma anında NativeMethods taşır; tipi bunu açmıyor.
      (scroll as unknown as View).measureInWindow((_sx, viewTop, _sw, viewH) => {
        const needTop = inputY - LABEL_ALLOWANCE;
        const needBottom = inputY + inputH + BOTTOM_ALLOWANCE;
        const viewBottom = viewTop + viewH;
        let delta = 0;
        if (needBottom > viewBottom) delta = needBottom - viewBottom;
        // Görünür alan etiket + alandan küçükse üst (etiket) öncelikli.
        if (needTop - delta < viewTop) delta = needTop - viewTop;
        if (delta !== 0) scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      });
    });
  }, []);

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
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-black/40" style={{ paddingBottom: keyboardHeight }}>
          <View
            className="overflow-hidden rounded-[18px] bg-surface-raised"
            style={{ width: boxWidth, maxHeight: '85%', flexShrink: 1 }}
          >
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">{title}</AppText>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>

            <ScrollView
              ref={scrollRef}
              style={{ flexShrink: 1 }}
              contentContainerClassName="gap-4 p-6"
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              onScroll={(event) => {
                scrollY.current = event.nativeEvent.contentOffset.y;
              }}
              onLayout={revealSoon}
              onTouchEnd={revealSoon}
            >
              {children}
            </ScrollView>

            <View className="gap-3 border-t border-line p-5">
              <Pressable
                onPress={onSave}
                disabled={!canSave}
                accessibilityLabel="Kaydet"
                className={canSave ? 'items-center justify-center rounded-xl bg-primary' : 'items-center justify-center rounded-xl bg-primary/40'}
                style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
              >
                <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                  Kaydet
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}
