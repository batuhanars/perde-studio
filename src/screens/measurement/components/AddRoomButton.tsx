import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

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
 */
export function AddRoomButton({ onPress }: AddRoomButtonProps) {
  return (
    <View className="border-t border-line-softer pb-4 pt-3 px-3.5">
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
