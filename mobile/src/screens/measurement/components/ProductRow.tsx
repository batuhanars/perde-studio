import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { CHAIN_SIDE_LABELS, canHaveChain, isMechanicalLayer, type SizeChipValue } from '../../../domain/product';
import { hasOptions } from '../../../domain/productOptions';
import { catalogNoun } from '../../../domain/productTypes';
import type { CurtainSide, ProductLayer } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';
import { TYPE_BADGE } from '../../../theme/typeBadge';
import { useReadOnly } from '../readOnlyContext';
import { MeasurementChip } from './MeasurementChip';
import { NoteMenuButton } from './NoteMenuButton';

/** Silme düğmesinin görsel boyutu (contract §7g: "34x34 çizilebilir"). */
const BUTTON_SIZE = 34;
/** `hitSlop` payı — 34'ü F0-10'un en az 44dp etkin hedefine büyütür: (44-34)/2. */
const BUTTON_HIT_SLOP = 5;

interface ProductRowProps {
  layer: ProductLayer;
  /** Panel etiketi ("Tül", "Sol Fon", "Stor 1" …) — `productLayerLabels`ten. */
  label: string;
  /** Tuş takımıyla şu an düzenlenen eksen; başka alan düzenleniyorsa `null`. */
  editingAxis: 'width' | 'height' | null;
  /** Ölçü çipine dokununca; `rect` çipin ekran dikdörtgeni (tuş takımı oradan konumlanır). */
  onSelectSize: (axis: 'width' | 'height', rect: Rect) => void;
  /**
   * Çiplerin gösterilen değeri (`productSizeChips`): tülde elle girilmemişse
   * pencereden gelir. `height` rustikte yok (`null`): tek `Uzunluk` çipi çizilir.
   */
  sizes: { width: SizeChipValue; height: SizeChipValue | null };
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
  /** Mekanikte zincir yönü seçimi (B-f); seçili olana tekrar dokunmak `null` yazar. Mekanik değilse kullanılmaz. */
  onSetChainSide: (side: CurtainSide | null) => void;
  /** Rustikte "Perdeler" düğmesi (H2/5): atandığı tül/fonları değiştirir. Rustik değilse kullanılmaz. */
  onEditAttachments: () => void;
  /** Seçeneklerin özet metni (`optionsSummary`); seçim yoksa ya da tipin seçeneği yoksa `null` (L5). */
  optionsText: string | null;
  /** "Seçenekler" düğmesi (L5); seçeneği olmayan üründe `null` (düğme çizilmez). Kilitliyken düğme yok, özet görünür. */
  onOpenOptions: (() => void) | null;
}

/**
 * Sağ panelin "Perdeler" satırı (Ölçü Modeli v2 §3f, §3g-2/1): etiket rozeti,
 * **iki dokunulabilir ölçü çipi** (genişlik × yükseklik) ve sil. Ürün ölçüleri
 * tuvalde değil burada girilir (bir camın içine birden çok mekanik girince
 * şekil başına iki 44pt çip sığmıyor); çip dokununca tuş takımı açılır, boşsa
 * kehribar `?`. Tül ve rustiğin ölçüsü isteğe bağlı: boşken nötr `?`; tülde elle
 * girilmemişse pencereden gelen değer soluk görünür (rustikte ön değer yok, H3). Rustikte
 * tek çip, etiketi `Uzunluk` (B-d).
 */
export function ProductRow({ layer, label, editingAxis, onSelectSize, sizes, onOpenNote, positionText, onChangeGlass, onRemove, pricing, onOpenPricing, onSetChainSide, onEditAttachments, optionsText, onOpenOptions }: ProductRowProps) {
  // `measureInWindow` çipin KENDİ ekran konumunu verir; tuş takımı oradan konumlanır.
  // Tülün ölçüsü isteğe bağlı: boşken kehribar değil nötr (§3g-4/1).
  const readOnly = useReadOnly();
  const tone = layer.type === 'tul' || layer.type === 'guneslik' || layer.type === 'rustik' ? 'neutral' : 'amber';
  const widthChipRef = useRef<View>(null);
  const heightChipRef = useRef<View>(null);

  function handleChipPress(axis: 'width' | 'height') {
    const node = axis === 'width' ? widthChipRef.current : heightChipRef.current;
    node?.measureInWindow((x, y, width, height) => onSelectSize(axis, { x, y, width, height }));
  }

  return (
    <View className="gap-1 rounded-[10px] border border-row-border bg-row-bg py-1.5 pl-2.5 pr-1.5">
      <View className="flex-row items-center gap-2" style={{ minHeight: TOUCH.rowMin - 12 }}>
        {/* Etiket + rozet + konum: sığmayan öğe alt satıra iner (B6); ⋮ ve Kaldır sağda sabit, kartta kalır. */}
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <AppText
          variant="label"
          className={`overflow-hidden rounded px-2 py-0.5 text-[13px] font-sans-bold tracking-[0.1em] ${TYPE_BADGE[layer.type].bg} ${TYPE_BADGE[layer.type].fg}`}
        >
          {label}
        </AppText>

        {!layer.included && (
          <AppText
            variant="label"
            className="overflow-hidden rounded bg-surface-alt px-2 py-0.5 text-[12px] font-sans-bold text-text-secondary"
          >
            Dahil değil
          </AppText>
        )}

        {positionText !== null && (
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
            {positionText}
          </AppText>
        )}

        </View>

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
        {sizes.height === null && (
          <AppText variant="body" className="mr-1 text-[14px] font-sans-semibold text-text-secondary">
            Uzunluk
          </AppText>
        )}
        <Pressable
          ref={widthChipRef}
          onPress={() => handleChipPress('width')}
          disabled={readOnly}
          accessibilityLabel={sizes.height === null ? `${label}, uzunluk` : `${label}, genişlik`}
        >
          <MeasurementChip
            value={sizes.width.value}
            fromWindow={sizes.width.fromWindow}
            tone={tone}
            accent="bottom"
            numberSize="md"
            selected={editingAxis === 'width'}
          />
        </Pressable>
        {sizes.height !== null && (
          <>
            <AppText variant="body" className="text-[16px] font-sans-bold text-text-label">
              ×
            </AppText>
            <Pressable
              ref={heightChipRef}
              onPress={() => handleChipPress('height')}
              disabled={readOnly}
              accessibilityLabel={`${label}, yükseklik`}
            >
              <MeasurementChip
                value={sizes.height.value}
                fromWindow={sizes.height.fromWindow}
                tone={tone}
                accent="left"
                numberSize="md"
                selected={editingAxis === 'height'}
              />
            </Pressable>
          </>
        )}
      </View>


      {/* Rustiğin asıldığı perdeler (H2/5); kilitli siparişte salt okunur (düğme çizilmez). */}
      {layer.type === 'rustik' && !readOnly && (
        <Pressable
          onPress={onEditAttachments}
          accessibilityLabel={`${label}, perdeler`}
          className="items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt"
          style={{ minHeight: TOUCH.rowMin - 4 }}
        >
          <AppText variant="body" className="font-sans-bold text-[14px] text-text-secondary">
            Perdeler
          </AppText>
        </Pressable>
      )}

      {/* Zincir yönü (B-f): yalnız seçeneksiz zincirli tipte (tül stor); seçenekli tiplerde Seçenekler penceresinde (Revize T2). Dar satırda sarar. */}
      {isMechanicalLayer(layer) && canHaveChain(layer) && !hasOptions(layer.type) && (
        <View className="flex-row flex-wrap items-center gap-2 pr-1.5">
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
            Zincir
          </AppText>
          {(['left', 'right'] as const).map((side) => {
            const on = layer.chainSide === side;
            return (
              <Pressable
                key={side}
                onPress={() => onSetChainSide(on ? null : side)}
                disabled={readOnly}
                accessibilityRole="button"
                accessibilityLabel={`${label}, zincir ${CHAIN_SIDE_LABELS[side]}`}
                accessibilityState={{ selected: on }}
                className={
                  on
                    ? 'items-center justify-center rounded-[10px] bg-primary px-4'
                    : 'items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-4'
                }
                style={{ minHeight: TOUCH.rowMin - 4, minWidth: 64 }}
              >
                <AppText variant="body" className={on ? 'font-sans-bold text-[14px] text-white' : 'font-sans-bold text-[14px] text-text-secondary'}>
                  {CHAIN_SIDE_LABELS[side]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Seçenekler (L5): düğme + altında özet; kilitliyken düğme yok, özet görünür. */}
      {onOpenOptions !== null && !readOnly && (
        <Pressable
          onPress={onOpenOptions}
          accessibilityLabel={`${label}, seçenekler`}
          className="items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt"
          style={{ minHeight: TOUCH.rowMin - 4 }}
        >
          <AppText variant="body" className="font-sans-bold text-[14px] text-text-secondary">
            Seçenekler
          </AppText>
        </Pressable>
      )}
      {optionsText !== null && (
        <AppText variant="subtitle" className="text-[13px] text-text-secondary" accessibilityLabel={`${label}, seçenekler: ${optionsText}`}>
          {optionsText}
        </AppText>
      )}

      {/* Salt okunur (kilitli sipariş): katalog ve fiyat penceresi hiç açılmaz (daha az kod, L2 kararı).
          Düğme metni tipe göre (M7): tül, fon, güneşlik "Kumaş ve fiyat", mekanik ve duvar kağıdı "Katalog ve fiyat".
          Seçili kumaş satırı yalnız gösterilir, boş düğme hiç çizilmez. */}
      {pricing.fabricName === null ? (
        !readOnly && (
          <Pressable
            onPress={onOpenPricing}
            accessibilityLabel={`${label}, ${catalogNoun(layer.type).pricingButton.toLowerCase()}`}
            className="items-center justify-center rounded-[10px] border border-primary-border bg-primary-light"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[14.5px] text-primary">
              {catalogNoun(layer.type).pricingButton}
            </AppText>
          </Pressable>
        )
      ) : (
        <Pressable
          onPress={onOpenPricing}
          disabled={readOnly}
          accessibilityLabel={`${label}, ${catalogNoun(layer.type).pricingButton.toLowerCase()}`}
          className="justify-center rounded-[10px] border border-line-soft bg-white px-2.5 py-1"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
            {pricing.fabricName}
          </AppText>
          <AppText variant="measurement" className="font-num-semibold text-[16px] text-text">
            {pricing.amountLine}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
