import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import type { CurtainSide, ProductLayer, Window } from '../../../domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { glassOrdinal, hasMultipleGlasses, isMechanicalLayer, isPairStart, isPaired, PAIR_PART_LABELS, productLayerLabels, productPanelOrder, productSizeChips } from '../../../domain/product';
import { hasOptions, optionsSummary } from '../../../domain/productOptions';
import { useReadOnly } from '../readOnlyContext';
import { PanelSectionHeader } from './PanelSectionHeader';
import { pricingRowModel } from './pricingRowModel';
import { ProductPairRow, ProductRow } from './ProductRow';

/** "+ Perde Ekle" düğmesinin yüksekliği (tasarım satır 418: `height:46px`). */
const ADD_BUTTON_HEIGHT = 46;

interface ProductsSectionProps {
  win: Window;
  /** Ürün listesi açık mı (§3c-2); başlık ve "+ Ürün Ekle" her zaman görünür. */
  open: boolean;
  onToggleOpen: () => void;
  onOpenPicker: () => void;
  /** Şu an tuş takımıyla düzenlenen ürün alanı (panel keypad'i `PropertiesPanel`de). */
  editingProductField: { layerId: string; axis: 'width' | 'height' } | null;
  onSelectProductSize: (layerId: string, axis: 'width' | 'height', rect: Rect) => void;
  onOpenProductNote: (layerId: string) => void;
  onChangeGlass: (layerId: string) => void;
  onRemoveLayer: (layerId: string) => void;
  onSetChainSide: (layerId: string, side: CurtainSide | null) => void;
  /** Satırdaki fiyat satırına dokununca "Kumaş ve Fiyat" penceresi (§5e). */
  onOpenPricing: (layerId: string) => void;
  /** Rustikte "Perdeler" düğmesi (H2/5). */
  onEditAttachments: (layerId: string) => void;
  /** "Seçenekler" düğmesi (Teslim Revize L5). */
  onOpenOptions: (layerId: string) => void;
}

/**
 * Sağ panelin "Ürünler" bölümü (F0-8, F0-9 — contract §7i; Teslim Revize L2: "Perdeler"
 * artık "Ürünler", tül ve mekanikten başka duvar kağıdı da var).
 *
 * Açılıp kapanan başlık (§3c-2), her zaman görünen "+ Ürün Ekle" ve açıksa
 * katman satırları. Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 407-419):
 * "+ Ürün Ekle" düğmesi 46 yüksek, köşe 10, `primary` zemin.
 *
 * Panel EN YENİ ÜSTTE çizer (Teslim Revize B-e): görünüm sırası saklanan sıranın
 * tersi; saklanan sıra, numaralar (`Tül 1` eski olandır), özet ve PDF değişmez.
 * Saklanan katman sırası ekleme sırasıdır — tasarımda da sıralama kontrolü yok ve
 * F0-8/F0-9 sıralama istemiyor. Genişlik parçalarındaki ↑/↓ buraya
 * kopyalanmadı (o sapmanın gerekçesi sıralamanın imalat föyünün satır sırasını
 * belirlemesiydi; ürün katmanında öyle bir tüketici yok).
 */
export function ProductsSection({
  win,
  open,
  onToggleOpen,
  onOpenPicker,
  editingProductField,
  onSelectProductSize,
  onOpenProductNote,
  onChangeGlass,
  onRemoveLayer,
  onSetChainSide,
  onOpenPricing,
  onEditAttachments,
  onOpenOptions,
}: ProductsSectionProps) {
  const readOnly = useReadOnly();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const multipleGlasses = hasMultipleGlasses(win.widthSegments);
  const labels = productLayerLabels(win.productLayers);
  return (
    <View className="gap-1.5">
      <PanelSectionHeader
        title="Ürünler"
        count={win.productLayers.length}
        open={open}
        onToggle={onToggleOpen}
        accessibilityLabels={{ open: 'Ürünleri gizle', closed: 'Ürünleri göster' }}
      />

      {!readOnly && (
        <Pressable
          onPress={onOpenPicker}
          style={{ height: ADD_BUTTON_HEIGHT }}
          className="items-center justify-center rounded-[10px] bg-primary"
        >
          <AppText variant="body" className="font-sans-bold text-base text-white">
            + Ürün Ekle
          </AppText>
        </Pressable>
      )}

      {open &&
        panelUnits(win.productLayers).map((unit) => {
          const modelOf = (item: { layer: ProductLayer; index: number }) => ({
            layer: item.layer,
            label: labels[item.index],
            sizes: productSizeChips(item.layer, win),
            editingAxis: editingProductField?.layerId === item.layer.id ? editingProductField.axis : null,
            onSelectSize: (axis: 'width' | 'height', rect: Rect) => onSelectProductSize(item.layer.id, axis, rect),
            onOpenNote: () => onOpenProductNote(item.layer.id),
            onChangeGlass: multipleGlasses && isMechanicalLayer(item.layer) ? () => onChangeGlass(item.layer.id) : null,
            pricing: pricingRowModel(item.layer, fabrics, pleatTypes, variants),
            onOpenPricing: () => onOpenPricing(item.layer.id),
          });
          const head = unit[0];
          const headLayer = head.layer;
          if (unit.length === 2 && isPaired(headLayer)) {
            // Bitişik bölme çifti tek kart (Revize T3/3): başlık, seçenekler, silme tek.
            return (
              <ProductPairRow
                key={headLayer.pairId}
                title={labels[head.index].replace(` · ${PAIR_PART_LABELS[headLayer.pairPart]}`, '')}
                parts={unit.map((item) => ({ ...modelOf(item), partName: isPaired(item.layer) ? PAIR_PART_LABELS[item.layer.pairPart] : '' }))}
                positionText={multipleGlasses ? glassPositionText(win, headLayer.segmentId) : null}
                onRemove={() => onRemoveLayer(headLayer.id)}
                optionsText={optionsSummary(headLayer)}
                onOpenOptions={hasOptions(headLayer.type) ? () => onOpenOptions(headLayer.id) : null}
              />
            );
          }
          const model = modelOf(head);
          return (
            <ProductRow
              key={headLayer.id}
              layer={headLayer}
              label={model.label}
              sizes={model.sizes}
              editingAxis={model.editingAxis}
              onSelectSize={model.onSelectSize}
              onOpenNote={model.onOpenNote}
              positionText={multipleGlasses && isMechanicalLayer(headLayer) ? glassPositionText(win, headLayer.segmentId) : null}
              onChangeGlass={model.onChangeGlass}
              onRemove={() => onRemoveLayer(headLayer.id)}
              pricing={model.pricing}
              onOpenPricing={model.onOpenPricing}
              onSetChainSide={(side) => onSetChainSide(headLayer.id, side)}
              onEditAttachments={() => onEditAttachments(headLayer.id)}
              optionsText={optionsSummary(headLayer)}
              onOpenOptions={hasOptions(headLayer.type) ? () => onOpenOptions(headLayer.id) : null}
            />
          );
        })}
    </View>
  );
}

/** Her zaman "Cam N" (§3j/4); 2+ camda `segmentId` bir cam olmak zorunda (§3j/1). */
function glassPositionText(win: Window, segmentId: string | null): string {
  const ordinal = segmentId === null ? null : glassOrdinal(win.widthSegments, segmentId);
  return ordinal === null ? '' : `Cam ${ordinal}`;
}

/** Panel sırasını (`productPanelOrder`) kart birimlerine böler: başlangıç bölmesi ve hemen ardındaki eşi tek birim, diğerleri tek başına (Revize T3/3). */
function panelUnits(layers: readonly ProductLayer[]): { layer: ProductLayer; index: number }[][] {
  const ordered = productPanelOrder(layers);
  const units: { layer: ProductLayer; index: number }[][] = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const item = ordered[i];
    const next = ordered[i + 1];
    if (isPairStart(item.layer) && next !== undefined && isPaired(item.layer) && isPaired(next.layer) && next.layer.pairId === item.layer.pairId) {
      units.push([item, next]);
      i += 1;
    } else {
      units.push([item]);
    }
  }
  return units;
}
