import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { ProductLayer, ProductType } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';
import { useReadOnly } from '../readOnlyContext';
import { MeasurementChip } from './MeasurementChip';
import { NoteMenuButton } from './NoteMenuButton';
import { ToggleSwitch } from './ToggleSwitch';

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
  guneslik: 'bg-surface-alt text-text-secondary',
  stor: 'bg-stor-bg text-stor-fg',
  jaluzi: 'bg-surface-alt text-text-secondary',
  plise: 'bg-plise-bg text-plise-fg',
};

interface ProductRowProps {
  layer: ProductLayer;
  /** Panel etiketi ("Tül", "Sol Fon", "Stor 1" …) — `productLayerLabels`ten. */
  label: string;
  /** Tuş takımıyla şu an düzenlenen eksen; başka alan düzenleniyorsa `null`. */
  editingAxis: 'width' | 'height' | null;
  /** Ölçü çipine dokununca; `rect` çipin ekran dikdörtgeni (tuş takımı oradan konumlanır). */
  onSelectSize: (axis: 'width' | 'height', rect: Rect) => void;
  onToggleRustik: () => void;
  /** ⋮ menüsünden "Not Ekle" / "Notu Düzenle" (§3h). */
  onOpenNote: () => void;
  /** Mekanikte, 2+ camlı pencerede: etiketin yanındaki konum metni ("Cam 2", §3j/4). Diğer durumlarda `null`. */
  positionText: string | null;
  /** Mekanikte, 2+ camlı pencerede ⋮ menüsündeki "Camı Değiştir"; diğer durumlarda `null`. */
  onChangeGlass: (() => void) | null;
  onRemove: () => void;
  /** Kumaş adı (seçiliyse) ve ikinci satır metni (`pricingAmountLine`); "Kumaş ve Fiyat" penceresini açar (§5e). */
  pricing: { fabricName: string | null; amountLine: string };
  onOpenPricing: () => void;
}

/**
 * Sağ panelin "Perdeler" satırı (Ölçü Modeli v2 §3f, §3g-2/1): etiket rozeti,
 * **iki dokunulabilir ölçü çipi** (genişlik × yükseklik) ve sil. Ürün ölçüleri
 * tuvalde değil burada girilir (bir camın içine birden çok mekanik girince
 * şekil başına iki 44pt çip sığmıyor); çip dokununca tuş takımı açılır, boşsa
 * kehribar `?`. Tülün ölçüsü yok, çipi de yok. Fon satırında "Rüstik" anahtarı
 * (rüstik yalnız fonda, tülde yok).
 */
export function ProductRow({ layer, label, editingAxis, onSelectSize, onToggleRustik, onOpenNote, positionText, onChangeGlass, onRemove, pricing, onOpenPricing }: ProductRowProps) {
  // `measureInWindow` çipin KENDİ ekran konumunu verir; tuş takımı oradan konumlanır.
  // Tülün ölçüsü isteğe bağlı: boşken kehribar değil nötr (§3g-4/1).
  const readOnly = useReadOnly();
  const tone = layer.type === 'tul' || layer.type === 'guneslik' ? 'neutral' : 'amber';
  const widthChipRef = useRef<View>(null);
  const heightChipRef = useRef<View>(null);

  function handleChipPress(axis: 'width' | 'height') {
    const node = axis === 'width' ? widthChipRef.current : heightChipRef.current;
    node?.measureInWindow((x, y, width, height) => onSelectSize(axis, { x, y, width, height }));
  }

  return (
    <View className="gap-1 rounded-[10px] border border-row-border bg-row-bg py-1.5 pl-2.5 pr-1.5">
      <View className="flex-row items-center gap-2" style={{ minHeight: TOUCH.rowMin - 12 }}>
        <AppText
          variant="label"
          className={`overflow-hidden rounded px-2 py-0.5 text-[13px] font-sans-bold tracking-[0.1em] ${BADGE_CLASSES[layer.type]}`}
        >
          {label}
        </AppText>

        {positionText !== null && (
          <AppText variant="body" className="shrink font-sans-semibold text-[14px] text-text-secondary" numberOfLines={1}>
            {positionText}
          </AppText>
        )}

        <View className="flex-1" />

        <NoteMenuButton
          note={layer.note}
          onOpenNote={onOpenNote}
          accessibilityLabel={`${label} seçenekleri`}
          extraRows={onChangeGlass ? [{ label: 'Camı Değiştir', icon: 'swap-horiz', onPress: onChangeGlass }] : undefined}
        />

        {!readOnly && (
          <Pressable
            onPress={onRemove}
            accessibilityLabel={`${label} sil`}
            hitSlop={BUTTON_HIT_SLOP}
            style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
            className="items-center justify-center rounded-lg"
          >
            <MaterialIcons name="remove" size={18} className="text-text-label" />
          </Pressable>
        )}
      </View>

      <View className="flex-row items-center gap-1">
        <Pressable
          ref={widthChipRef}
          onPress={() => handleChipPress('width')}
          disabled={readOnly}
          accessibilityLabel={`${label}, genişlik`}
        >
          <MeasurementChip value={layer.width} tone={tone} accent="bottom" numberSize="md" selected={editingAxis === 'width'} />
        </Pressable>
        <AppText variant="body" className="text-[16px] font-sans-bold text-text-label">
          ×
        </AppText>
        <Pressable
          ref={heightChipRef}
          onPress={() => handleChipPress('height')}
          disabled={readOnly}
          accessibilityLabel={`${label}, yükseklik`}
        >
          <MeasurementChip value={layer.height} tone={tone} accent="left" numberSize="md" selected={editingAxis === 'height'} />
        </Pressable>
      </View>


      {/* Salt okunur (kilitli sipariş): "Kumaş ve fiyat" penceresi hiç açılmaz (daha az kod, L2 kararı).
          Seçili kumaş satırı yalnız gösterilir, boş düğme hiç çizilmez. */}
      {pricing.fabricName === null ? (
        !readOnly && (
          <Pressable
            onPress={onOpenPricing}
            accessibilityLabel={`${label}, kumaş ve fiyat`}
            className="items-center justify-center rounded-[10px] border border-primary-border bg-primary-light"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[14.5px] text-primary">
              Kumaş ve fiyat
            </AppText>
          </Pressable>
        )
      ) : (
        <Pressable
          onPress={onOpenPricing}
          disabled={readOnly}
          accessibilityLabel={`${label}, kumaş ve fiyat`}
          className="justify-center rounded-[10px] border border-line-soft bg-white px-2.5 py-1"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary" numberOfLines={1}>
            {pricing.fabricName}
          </AppText>
          <AppText variant="measurement" className="font-num-semibold text-[16px] text-text" numberOfLines={1}>
            {pricing.amountLine}
          </AppText>
        </Pressable>
      )}

      {layer.type === 'fon' && (
        <Pressable
          onPress={onToggleRustik}
          disabled={readOnly}
          accessibilityRole="switch"
          accessibilityState={{ checked: layer.hasRustik }}
          className="flex-row items-center justify-between pr-1.5"
          style={{ minHeight: TOUCH.rowMin - 12 }}
        >
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
            Rüstik
          </AppText>
          <ToggleSwitch on={layer.hasRustik} />
        </Pressable>
      )}
    </View>
  );
}
