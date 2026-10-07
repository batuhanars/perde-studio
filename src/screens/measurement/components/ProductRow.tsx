import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { productSizeText } from '../../../domain/product';
import type { ProductLayer, ProductType } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

/** Silme düğmesinin görsel boyutu (contract §7g: "34x34 çizilebilir"). */
const BUTTON_SIZE = 34;
/** `hitSlop` payı — 34'ü F0-10'un en az 44dp etkin hedefine büyütür: (44-34)/2. */
const BUTTON_HIT_SLOP = 5;

/**
 * Tip rozetinin renkleri (tasarımın kendi rozet setleri, `BULGULAR.md`).
 *
 * **`jaluzi` için tasarımda rozet YOK** — tasarım bu tipi çizmedi. Yeni bir ton
 * uydurmak yerine palette'in nötr çifti kullanıldı (aynı yolu eskiden
 * `toplama` izlemişti). PM isterse tek satır değişir.
 *
 * Sınıf adları tam metin olarak yazılı: NativeWind derleme anında kaynakta
 * gördüğü sınıfları üretir, `bg-${type}-bg` gibi birleştirilmiş adlar boş çıkar.
 */
const BADGE_CLASSES: Record<ProductType, string> = {
  tul: 'bg-tul-bg text-tul-fg',
  fon: 'bg-fon-bg text-fon-fg',
  stor: 'bg-stor-bg text-stor-fg',
  jaluzi: 'bg-surface-alt text-text-secondary',
  plise: 'bg-plise-bg text-plise-fg',
};

interface ProductRowProps {
  layer: ProductLayer;
  /** Panel etiketi ("Tül", "Sol Fon", "Stor 1" …) — `productLayerLabels`ten. */
  label: string;
  onToggleRustik: () => void;
  onRemove: () => void;
}

/**
 * Sağ panelin "Perdeler" satırı (Ölçü Modeli v2 §3f): etiket rozeti, salt
 * okunur "G × Y" ve sil. Ölçü sayı kutusu DEĞİL — düzenleme yeri tuvaldir
 * (F0-10); kehribar renk boş ölçü demektir. Tülün ölçüsü yok, yalnız etiketi
 * görünür. Fon satırında "Rüstik" anahtarı (rüstik yalnız fonda, tülde yok).
 */
export function ProductRow({ layer, label, onToggleRustik, onRemove }: ProductRowProps) {
  const sizeText = productSizeText(layer);
  const isEmpty = layer.type !== 'tul' && (layer.width === null || layer.height === null);

  return (
    <View className="gap-1 rounded-[10px] border border-row-border bg-row-bg py-1.5 pl-2.5 pr-1.5">
      <View className="flex-row items-center gap-2" style={{ minHeight: TOUCH.rowMin - 12 }}>
        <AppText
          variant="label"
          className={`overflow-hidden rounded px-2 py-0.5 text-[13px] font-sans-bold tracking-[0.1em] ${BADGE_CLASSES[layer.type]}`}
        >
          {label}
        </AppText>

        <View className="flex-1">
          {sizeText !== null && (
            <AppText
              variant="measurement"
              className={
                isEmpty
                  ? 'text-right font-num-semibold text-[18px] text-eksik-text'
                  : 'text-right font-num-semibold text-[18px] text-text-secondary'
              }
              numberOfLines={1}
            >
              {sizeText}
            </AppText>
          )}
        </View>

        <Pressable
          onPress={onRemove}
          accessibilityLabel={`${label} sil`}
          hitSlop={BUTTON_HIT_SLOP}
          style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
          className="items-center justify-center rounded-lg"
        >
          <MaterialIcons name="remove" size={18} className="text-text-label" />
        </Pressable>
      </View>

      {layer.type === 'fon' && (
        <Pressable
          onPress={onToggleRustik}
          accessibilityRole="switch"
          accessibilityState={{ checked: layer.hasRustik }}
          className="flex-row items-center justify-between pr-1.5"
          style={{ minHeight: TOUCH.rowMin - 12 }}
        >
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
            Rüstik
          </AppText>
          <View
            className={
              layer.hasRustik
                ? 'h-6 w-11 justify-center rounded-full bg-primary px-0.5'
                : 'h-6 w-11 justify-center rounded-full bg-line px-0.5'
            }
          >
            <View
              className={layer.hasRustik ? 'h-5 w-5 self-end rounded-full bg-white' : 'h-5 w-5 self-start rounded-full bg-white'}
            />
          </View>
        </Pressable>
      )}
    </View>
  );
}
