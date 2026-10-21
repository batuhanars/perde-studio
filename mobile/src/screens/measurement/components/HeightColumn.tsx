import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import type { CurtainSide, Measurement } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';
import { HEIGHT_EDGE_GAP, HEIGHT_RULER_GAP, HEIGHT_RULER_WIDTH } from '../../../theme/windowWidth';
import { MeasurementChip } from './MeasurementChip';

interface HeightColumnProps {
  /** Pencerenin hangi kenarında durduğu; cetvel çizgisi gövdeye bakan yanda. */
  side: CurtainSide;
  value: Measurement;
  /** Sütunun kapladığı yükseklik (pencere gövdesinin yüksekliği). */
  bodyHeight: number;
  /** Bu kenarın yüksekliği tuş takımıyla şu an düzenleniyor mu. */
  editing: boolean;
  onSelect: (rect: Rect) => void;
}

/**
 * Pencerenin bir kenarındaki yükseklik sütunu (F0-4, Ölçü Modeli v2 §3d).
 *
 * Pencere başına İKİ yükseklik var — sol ve sağ kenar; zemin/tavan düz
 * olmadığı için perdeci ikisini ayrı yazıyor. Bu yüzden pencerenin iki
 * yanında birer sütun durur (`side`), her biri tek kutu taşır.
 *
 * **Anatomi tasarımdan** (`Perde Olcu Ekrani.dc.html` satır 146-160): gövdenin
 * dışında 1px dikey cetvel çizgisi + ölçü kutusu; kutu gövdenin boyunca
 * ortalanır, cetvel çizgisi boydan boya kaplar, "bu sayı bu dikey aralığın
 * boyu" demek için. Sol sütun sağ sütunun aynadaki görüntüsüdür.
 *
 * **Tasarımdan sapma — sayı yatay yazılıyor.** Tasarım `writing-mode:
 * vertical-rl` ile sayıyı dik yazıyor; RN'de bunun karşılığı `transform:
 * rotate` ve döndürülmüş bir düğümün `measureInWindow` ölçüsü döndürmeden
 * ÖNCEKİ dikdörtgeni verir. Tuş takımının konumu bu ölçümden hesaplandığı
 * için (contract §7f: "konum hesaplanır, elle eşleştirilmez") döndürme, tuş
 * takımını yanlış yere açardı. Sayı yatay kaldı; karşılığında kutu 44 yerine
 * 52 geniş ve sayı 26 yerine 22 punto (yatayda genişlik kısıt).
 */
export function HeightColumn({ side, value, bodyHeight, editing, onSelect }: HeightColumnProps) {
  // Kutunun kendi ekran konumu lazım (measureInWindow) — `WindowFrame`in
  // genişlik çiplerindeki ile aynı desen.
  const chipRef = useRef<View>(null);

  // Gövde henüz ölçülmediyse (ilk kare, `onLayout` gelmedi) çizilmez:
  // kutu `minHeight` yüzünden sıfır yükseklikli kabın dışına taşar ve bir
  // kare boyunca yanlış yerde görünürdü.
  if (bodyHeight <= 0) return null;

  function handlePress() {
    chipRef.current?.measureInWindow((x, y, width, height) => {
      onSelect({ x, y, width, height });
    });
  }

  const ruler = <View style={{ width: HEIGHT_RULER_WIDTH, height: bodyHeight }} className="bg-dashed-line" />;
  const chip = (
    <Pressable
      ref={chipRef}
      onPress={handlePress}
      style={{ height: bodyHeight, minHeight: TOUCH.rowMin, justifyContent: 'center' }}
    >
      <MeasurementChip value={value} accent="left" numberSize="md" selected={editing} />
    </Pressable>
  );

  return side === 'right' ? (
    <View style={{ height: bodyHeight, flexDirection: 'row', marginLeft: HEIGHT_EDGE_GAP }}>
      {ruler}
      <View style={{ marginLeft: HEIGHT_RULER_GAP, height: bodyHeight }}>{chip}</View>
    </View>
  ) : (
    <View style={{ height: bodyHeight, flexDirection: 'row', marginRight: HEIGHT_EDGE_GAP }}>
      <View style={{ marginRight: HEIGHT_RULER_GAP, height: bodyHeight }}>{chip}</View>
      {ruler}
    </View>
  );
}
