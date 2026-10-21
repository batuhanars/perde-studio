import { Pressable } from 'react-native';

import { MaterialIcons } from '../../../components/ui/Icon';
import { PANEL_HANDLE } from '../../../theme/layout';

/**
 * Tutamak ölçüleri artık `theme/layout.ts`te tanımlı (G10g-2, contract §7m)
 * — `CanvasHeader` iç boşluğunu bu genişlikten türetiyor, iki dosyada ayrı
 * sabit tutulursa biri değişince öbürü unutulur.
 */
const HANDLE_WIDTH = PANEL_HANDLE.width;
const HANDLE_HEIGHT = PANEL_HANDLE.height;
const HANDLE_TOP = PANEL_HANDLE.top;

interface PanelHandleProps {
  side: 'left' | 'right';
  open: boolean;
  /**
   * Panelin tuvale bakan kenarının satır içindeki x konumu (px, satırın sol
   * kenarından) — panel açıksa o an ölçülen genişliği, kapalıysa 0 (sol
   * panel) ya da satırın tam genişliği (sağ panel). Çağıran taraf
   * (`MeasurementScreen`) bunu `roomListWidth` / `containerWidth -
   * propertiesPanelWidth` olarak hesaplıyor; ikisi de kapalıyken zaten doğru
   * uç değere düşüyor, burada ayrıca dallanmaya gerek kalmıyor.
   */
  edgeX: number;
  onPress: () => void;
}

/**
 * Sol/sağ panel açma-kapama tutamağı (G10e, contract §7m). Tasarımda
 * yalnız sağ panel için vardı ("Panel Kapalı" varyantı, satır 910-913);
 * sol panel aynı desenle aynalandı.
 *
 * **Konum:** panel AÇIKKEN sınırın (panelin tuvale bakan kenarının)
 * üstünde ortalanır — tasarımın kendi `handleStyle`'ı (`left:-18px`,
 * tutamak 36 genişlik) tam bunu yapıyor: yarısı panelde, yarısı tuvalde.
 *
 * **Tasarımdan sapma — KAPALI durum.** Tasarımın `handleStyle`'ı panel
 * genişliği 0'a inince de aynı `left:-18px`i uyguluyor; matematiği
 * çalıştırınca tutamağın 18px'i ekranın DIŞINA taşıyor (sağ panelde ekranın
 * sağından, sol panelde ekranın solundan) — F0-10'un 44dp dokunma hedefini
 * yarıya düşürür. Kapalıyken tutamak **tamamen ekranda** durur: sol panelde
 * `left:0`, sağ panelde `left: satır genişliği - tutamak genişliği`.
 *
 * **İkon yönü** (contract §4b: `‹`/`›` karakteri değil `MaterialIcons`):
 * ok her zaman "bu tutamağa dokunursan panel nereye hareket edecek"i
 * gösterir. Açıkken kapanma yönü (sol panelde sola, sağ panelde sağa —
 * panel o kenara doğru küçülüp kayboluyor), kapalıyken açılma yönü (tam
 * tersi — panel o kenardan büyüyerek geri geliyor).
 *
 * Gölge/kenar tasarımdan (`handleStyle`): `1px solid`, köşe 10, beyaz,
 * `box-shadow:0 2px 6px rgba(20,32,31,.12)`. Kenar rengi contract'ın kendi
 * metninde `line-strong` diye yazıyor (contract > .dc.html öncelik sırası,
 * bkz. contract başlığı) — tasarımın ham HTML'i burada `#D6DCDE` (`line`
 * DEFAULT) kullanıyor, aralarındaki fark contract'ın çelişki sırasına göre
 * contract lehine çözüldü.
 */
export function PanelHandle({ side, open, edgeX, onPress }: PanelHandleProps) {
  const left = open ? edgeX - HANDLE_WIDTH / 2 : side === 'left' ? edgeX : edgeX - HANDLE_WIDTH;

  const icon =
    side === 'left' ? (open ? 'chevron-left' : 'chevron-right') : open ? 'chevron-right' : 'chevron-left';

  const label =
    side === 'left'
      ? open
        ? 'Oda listesini kapat'
        : 'Oda listesini aç'
      : open
        ? 'Özellik panelini kapat'
        : 'Özellik panelini aç';

  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className="items-center justify-center rounded-[10px] border border-line-strong bg-white"
      style={{
        position: 'absolute',
        left,
        top: HANDLE_TOP,
        width: HANDLE_WIDTH,
        height: HANDLE_HEIGHT,
        zIndex: 3,
        // Tasarımın `box-shadow:0 2px 6px rgba(20,32,31,.12)`si; Android
        // hedefi olduğu için `elevation` de veriliyor (bkz. `MeasurementChip`
        // aynı desen).
        shadowColor: '#14201F',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 2,
      }}
    >
      <MaterialIcons name={icon} size={20} className="text-text-secondary" />
    </Pressable>
  );
}
