import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH, withBottomInset } from '../../../theme/layout';

/** Bu bölmenin kendi TASARIM alt boşluğu (`pb-4` = 16dp) — inset bunun ÜSTÜNE eklenir. */
const BASE_BOTTOM_PADDING = 16;

interface AddRoomButtonProps {
  onPress: () => void;
}

/**
 * Oda ekleme — tek dokunuş, hiçbir şey sormaz (contract §7b, sahibi kararı
 * 2026-09-10). Metin girişi, hazır kod çipi, modal yok; oda anında `Oda N`
 * adıyla oluşur ve seçili olur. İsimlendirme sonradan, listedeki kendi
 * satırından yapılır (`RoomRow`, G10d — oda başlık şeridi kalktığı için
 * yer değişti, mekanizma aynı: yeni satır otomatik odaklanır).
 *
 * Görünüm design/dc/Perde Olcu Ekrani.dc.html satır 73-76'dan (PM ölçtü):
 * sol panelin altında ayrı bölme, üstünde ince ayırıcı; buton tam genişlik,
 * kesikli kenarlıklı, "+" ve "Oda Ekle" yan yana. `border-line-softer`
 * ayırıcı için tasarımın #E6EBEC'ine en yakın mevcut token (bkz. `add-*`
 * için tailwind.config.js — o iki ton palette'te olmadığı için yeni açıldı,
 * adı odaya bağlanmadı çünkü aynı kesikli görsel dil başka "ekle"
 * alanlarında da kullanılabilir).
 *
 * **Alt boşluk cihazın güvenli alanını hesaba katar** (contract §12a: bu
 * buton sol panelin dibinde, ~27 px'i sistem gezinme çubuğunun altında
 * kalıyor ve dokunuş kısmen uygulamaya ulaşmıyordu). Kök neden ve tek
 * düzeltme `theme/layout.ts`teki `withBottomInset` — `ZoomControls` ve
 * `CustomerRail`in kullanıcı bloğu da aynı fonksiyonu çağırıyor.
 */
export function AddRoomButton({ onPress }: AddRoomButtonProps) {
  const insetBottom = useSafeAreaInsets().bottom;

  return (
    <View
      className="border-t border-line-softer pt-3 px-3.5"
      style={{ paddingBottom: withBottomInset(BASE_BOTTOM_PADDING, insetBottom) }}
    >
      <Pressable
        onPress={onPress}
        className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-add-border bg-add-bg"
        style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
      >
        <AppText variant="body" className="font-sans-bold text-lg text-primary-dark">
          +
        </AppText>
        <AppText variant="body" className="font-sans-bold text-primary-dark">
          Oda Ekle
        </AppText>
      </Pressable>
    </View>
  );
}
