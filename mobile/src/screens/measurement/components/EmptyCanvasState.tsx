import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { BrandWatermark } from '../../../components/shared/BrandWatermark';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useReadOnly } from '../readOnlyContext';

/** Buton yüksekliği (contract §7m "G10h": sol paneldeki "Oda Ekle" ile aynı — 54). */
const ADD_ROOM_BUTTON_HEIGHT = 54;
/** İkon ile "Oda Ekle" ile açıklama metni arasındaki dikey boşluk (contract: "altında 12 boşluk"). */
const TEXT_BUTTON_GAP = 12;

interface EmptyCanvasStateProps {
  /**
   * "Oda Ekle" düğmesinin genişliği — sol paneldeki "Oda Ekle"yle AYNI ORAN
   * (contract §7m "G10h": `LAYOUT.roomList`), sabit piksel DEĞİL. Kararı
   * `MeasurementScreen` verir (tek `containerWidth` ölçümü, `clampWidth` ile);
   * bu component yalnız görünümü taşır.
   */
  buttonWidth: number;
  /** Görüntü alanının genişliğini ölçmek için — `MeasurementScreen`in `containerWidth`'i buradan besleniyor. */
  onLayout: (event: LayoutChangeEvent) => void;
  onAddRoom: () => void;
}

/**
 * Hiç oda yokken üst barın altındaki TÜM alan (G10h, contract §7m "G10h",
 * sahibi kararı 2026-09-14): *"Hiç oda yoksa sağ ve sol sidebar olmasın,
 * sadece header olsun; Pencere Ekle vs. olmasın çünkü ortada oda yok.
 * Ortada Oda Ekle butonu olsun."*
 *
 * Karar TEK yerde `rooms.length === 0`'dan türüyor (`MeasurementScreen`);
 * bu component yalnız o kararın GÖRÜNÜMÜ — kendi başına bir durum tutmaz.
 * Sol/sağ panel, iki tutamak, tuval başlık şeridi ("Pencere Ekle",
 * geri/ileri, "Ölçüler cm"), zoom kutusu, ızgara, "N ölçü eksik" hiç
 * RENDER EDİLMEZ (gizli ama yer kaplayan öğe bırakılmaz) — `MeasurementScreen`
 * bu component'i onların YERİNE koyuyor, üstlerine değil.
 *
 * **Izgara yok:** ızgara çizim alanının işareti, çizilecek bir şey
 * yokken göstermek yanlış sinyal verir (contract).
 *
 * **Tasarımda boş durum yok** (11 varyantın hepsinde oda var — kural 8: yeni
 * görsel dil uydurulmaz). Buton görsel dili sol paneldeki "Oda Ekle"den
 * birebir alındı (`AddRoomButton`, `Perde Olcu Ekrani.dc.html` satır 74):
 * aynı `add-border`/`add-bg` token'ları, aynı kesikli kenarlık, aynı metin
 * rengi. Tek fark ikon — `+` yerine `MaterialIcons` `add` (contract §4b:
 * Unicode karakter ikon olarak kullanılmaz; sol paneldeki `AddRoomButton`
 * hâlâ `+` kullanıyor, o G10h'nin kapsamı dışında, PM'e ayrıca not düşüldü).
 */
export function EmptyCanvasState({ buttonWidth, onLayout, onAddRoom }: EmptyCanvasStateProps) {
  const readOnly = useReadOnly();
  return (
    <BrandWatermark onLayout={onLayout}>
      <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
        Henüz oda eklenmedi.
      </AppText>

      {/* Salt okunur (kilitli sipariş): oda eklenmez (L2). */}
      {!readOnly && (
        <>
          <View style={{ height: TEXT_BUTTON_GAP }} />

          <Pressable
            onPress={onAddRoom}
            accessibilityLabel="Oda Ekle"
            className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-add-border bg-add-bg"
            style={{ height: ADD_ROOM_BUTTON_HEIGHT, width: buttonWidth }}
          >
            <MaterialIcons name="add" size={20} className="text-primary-dark" />
            <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
              Oda Ekle
            </AppText>
          </Pressable>
        </>
      )}
    </BrandWatermark>
  );
}
