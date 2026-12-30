import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';
import { useKeyboardReveal } from './useKeyboardReveal';
import { MessageHost } from './MessageHost';

interface FormModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Verilmezse alt düğme çizilmez (salt okunur ayrıntı). */
  onSave?: () => void;
  /** Kaydet düğmesinin üstünde, kaydırmadan görünen hata. */
  error?: string | null;
  /** `false` iken "Kaydet" pasif (soluk). */
  canSave: boolean;
  /** Alanlar; kaydırılabilir gövdeye girer. */
  children: ReactNode;
  /** Alt düğmenin yazısı (varsayılan "Kaydet"; Markaları Birleştir "Birleştir" der). */
  saveLabel?: string;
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

export function FormModal({ visible, title, onClose, onSave, error, canSave, children, saveLabel = 'Kaydet' }: FormModalProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const { keyboardHeight, scrollProps } = useKeyboardReveal();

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
              {...scrollProps}
              style={{ flexShrink: 1 }}
              contentContainerClassName="gap-4 p-6"
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>

            {onSave !== undefined && (
              <View className="gap-3 border-t border-line p-5">
                {error != null && (
                  <AppText accessibilityLiveRegion="polite" className="font-sans-semibold text-[15px] text-danger-fg">
                    {error}
                  </AppText>
                )}
                <Pressable
                  onPress={onSave}
                  disabled={!canSave}
                  accessibilityLabel={saveLabel}
                  className={canSave ? 'items-center justify-center rounded-xl bg-primary' : 'items-center justify-center rounded-xl bg-primary/40'}
                  style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
                >
                  <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                    {saveLabel}
                  </AppText>
                </Pressable>
              </View>
            )}
          </View>
          <MessageHost inModal />
        </View>
      )}
    </Modal>
  );
}
