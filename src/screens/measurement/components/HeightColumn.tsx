import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import type { HeightPoint } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';
import { CHIP_MIN_OUTER_WIDTH, MeasurementChip } from './MeasurementChip';

/** Pencere gövdesinin sağ kenarıyla cetvel çizgisi arası (tasarım satır 148: `right:-62px` → +11). */
const EDGE_GAP = 11;
/** Cetvel çizgisi kalınlığı (tasarım satır 149: `width:1px`). */
const RULER_WIDTH = 1;
/** Cetvel çizgisiyle kutu arası (tasarım satır 148: `gap:6px`). */
const RULER_GAP = 6;

/**
 * Sütunun toplam genişliği — `WindowFrame` çizim alanını buna göre ayırır.
 *
 * **Oran değil sabit dp:** içinde F0-10'un en az 44dp'lik dokunma hedefi var;
 * parmak ucu boyutu ekran genişliğiyle küçülmez. `TOUCH` sabitleriyle aynı
 * sınıf. Kutuyu çizen `MeasurementChip` olduğu için genişliği de oradan
 * geliyor, burada ikinci kez yazılmıyor.
 */
export const HEIGHT_COLUMN_WIDTH = EDGE_GAP + RULER_WIDTH + RULER_GAP + CHIP_MIN_OUTER_WIDTH;

interface HeightColumnProps {
  /** Pencerenin yükseklik noktaları — sırası genişlik parçalarının sırasıdır. */
  heightPoints: readonly HeightPoint[];
  /** Sütunun kapladığı yükseklik (pencere gövdesinin yüksekliği). */
  bodyHeight: number;
  /** Tuş takımıyla şu an düzenlenen parçanın id'si; başka alan düzenleniyorsa `null`. */
  editingSegmentId: string | null;
  onSelectHeight: (segmentId: string, rect: Rect) => void;
}

/**
 * Pencerenin sağındaki yükseklik sütunu (F0-4, contract §7e).
 *
 * **Anatomi tasarımdan** (`Perde Olcu Ekrani.dc.html` satır 146-160): gövdenin
 * sağ dışında, her ölçü için 1px dikey cetvel çizgisi + ölçü kutusu. Gövdenin
 * boyu nokta sayısına bölünür, her kutu kendi bandının ortasında durur; cetvel
 * çizgisi bandı boydan boya kaplar, "bu sayı bu dikey aralığın boyu" demek için.
 *
 * **Nokta sayısı = parça sayısı** (F0-4: "yükseklik parça başına ayrı",
 * isterler §5: `yukseklik_noktasi (parca_ref, …)`). Tasarım her pencerede
 * SABİT iki kutu çiziyor — üç parçalı pencerede bile — ve panelde serbest
 * "+ Yükseklik Ekle" düğmesi var; ikisi de `parca_ref` modeliyle çelişiyor,
 * o yüzden alınmadı. Tasarımın iki kutusu bu modelde "üç parçanın üçüncü
 * yüksekliği henüz girilmemiş" durumudur ve `?` olarak görünür.
 *
 * **Tasarımdan sapma — sayı yatay yazılıyor.** Tasarım `writing-mode:
 * vertical-rl` ile sayıyı dik yazıyor; RN'de bunun karşılığı `transform:
 * rotate` ve döndürülmüş bir düğümün `measureInWindow` ölçüsü döndürmeden
 * ÖNCEKİ dikdörtgeni verir. Tuş takımının konumu bu ölçümden hesaplandığı
 * için (contract §7f: "konum hesaplanır, elle eşleştirilmez") döndürme, tuş
 * takımını yanlış yere açardı. Sayı yatay kaldı; karşılığında kutu 44 yerine
 * 52 geniş ve sayı 26 yerine 22 punto (yatayda genişlik kısıt).
 */
export function HeightColumn({ heightPoints, bodyHeight, editingSegmentId, onSelectHeight }: HeightColumnProps) {
  // Her kutunun kendi ekran konumu lazım (measureInWindow) — `WindowFrame`in
  // genişlik çiplerindeki ile aynı desen, id'ye göre haritalanan ref deposu.
  const chipRefs = useRef<Record<string, View | null>>({});

  // Gövde henüz ölçülmediyse (ilk kare, `onLayout` gelmedi) çizilmez:
  // bandı 0 olan kutular `minHeight` yüzünden sıfır yükseklikli kabın
  // dışına taşar ve bir kare boyunca yanlış yerde görünürdü.
  if (heightPoints.length === 0 || bodyHeight <= 0) return null;

  const bandHeight = bodyHeight / heightPoints.length;

  function handlePress(segmentId: string) {
    const node = chipRefs.current[segmentId];
    node?.measureInWindow((x, y, width, height) => {
      onSelectHeight(segmentId, { x, y, width, height });
    });
  }

  return (
    <View style={{ height: bodyHeight, flexDirection: 'row', marginLeft: EDGE_GAP }}>
      <View style={{ width: RULER_WIDTH, height: bodyHeight }} className="bg-dashed-line" />
      <View style={{ marginLeft: RULER_GAP, height: bodyHeight }}>
        {heightPoints.map((point) => (
          <Pressable
            key={point.id}
            ref={(node) => {
              chipRefs.current[point.segmentId] = node;
            }}
            onPress={() => handlePress(point.segmentId)}
            style={{
              // Bant yüksekliği nokta sayısıyla küçülür; kutunun kendisi
              // F0-10 gereği en az 44dp kalır, bu yüzden çok noktalı bir
              // pencerede kutular üst üste biner. Genişlik çiplerinde kabul
              // edilen ödünleşimin aynısı: kağıttaki gerçek pencereler üç
              // parçalı (görüşme §4), sıkışma gerçek veride yaşanmıyor.
              height: bandHeight,
              minHeight: TOUCH.rowMin,
              justifyContent: 'center',
            }}
          >
            <MeasurementChip
              value={point.height}
              accent="left"
              numberSize="md"
              selected={point.segmentId === editingSegmentId}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
