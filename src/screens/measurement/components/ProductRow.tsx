import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { positionLabel, productTypeLabel } from '../../../domain/product';
import type { ProductLayer, ProductType, WidthSegment } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

/** Sıralama/silme düğmelerinin görsel boyutu (contract §7g: "34x34 çizilebilir"). */
const BUTTON_SIZE = 34;
/** `hitSlop` payı — 34'ü F0-10'un en az 44dp etkin hedefine büyütür: (44-34)/2. */
const BUTTON_HIT_SLOP = 5;

/**
 * Tip rozetinin renkleri (tasarımın kendi rozet setleri, `BULGULAR.md`).
 *
 * **`toplama` için tasarımda rozet YOK** — tasarım bu tipi hiç çizmedi
 * (altıncı tipe "Aksesuar" demiş ve rozet vermemiş). Yeni bir ton uydurmak
 * yerine palette'in nötr çifti kullanıldı (contract §7i).
 *
 * Sınıf adları tam metin olarak yazılı: NativeWind derleme anında kaynakta
 * gördüğü sınıfları üretir, `bg-${type}-bg` gibi birleştirilmiş adlar boş çıkar.
 */
const BADGE_CLASSES: Record<ProductType, string> = {
  tul: 'bg-tul-bg text-tul-fg',
  fon: 'bg-fon-bg text-fon-fg',
  stor: 'bg-stor-bg text-stor-fg',
  plise: 'bg-plise-bg text-plise-fg',
  kornis: 'bg-kornis-bg text-kornis-fg',
  toplama: 'bg-surface-alt text-text-secondary',
};

interface ProductRowProps {
  layer: ProductLayer;
  segments: readonly WidthSegment[];
  onRemove: () => void;
}

/**
 * Sağ panelin "Perdeler" satırı (F0-8, F0-9 — contract §7i).
 *
 * Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 410-417): `1px row-border`
 * kenar, köşe 10, `row-bg` zemin, solda tip rozeti.
 *
 * Tasarımın satırındaki **kumaş · miktar × fiyat** alanları Faz 0'da yok
 * (kapsam dışı); yerlerine **konum** yazar — F0-9'un çıktısı kullanıcıya
 * burada görünür.
 *
 * Konum `null` ise kehribar `?`: katmanın bağlı olduğu genişlik parçası
 * silinmiş demektir. Katman silinmedi ve konumu tahmin edilmedi (contract
 * §7i); usta yeniden konumlandırana kadar tuvale de çizilmez.
 *
 * Silme düğmesi tasarımda yok — ekleme varsa silme de olmalı; genişlik
 * parçası satırıyla aynı 34x34 + `hitSlop` deseni kullanıldı.
 */
export function ProductRow({ layer, segments, onRemove }: ProductRowProps) {
  const unplaced = layer.position === null;

  return (
    <View
      className="flex-row items-center gap-2 rounded-[10px] border border-row-border bg-row-bg py-1.5 pl-2.5 pr-1.5"
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText
        variant="label"
        className={`overflow-hidden rounded px-2 py-0.5 text-[13px] font-sans-bold tracking-[0.1em] ${BADGE_CLASSES[layer.type]}`}
      >
        {productTypeLabel(layer.type)}
      </AppText>

      <AppText
        variant="body"
        className={
          unplaced
            ? 'flex-1 font-sans-semibold text-[14px] text-eksik-text'
            : 'flex-1 font-sans-semibold text-[14px] text-text-secondary'
        }
        numberOfLines={1}
      >
        {positionLabel(layer.position, segments)}
      </AppText>

      <Pressable
        onPress={onRemove}
        hitSlop={BUTTON_HIT_SLOP}
        style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
        className="items-center justify-center rounded-lg"
      >
        <MaterialIcons name="remove" size={18} className="text-text-label" />
      </Pressable>
    </View>
  );
}
