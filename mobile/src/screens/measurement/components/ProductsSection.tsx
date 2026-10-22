import { Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { fabricLabel, type Fabric, type PleatType } from '../../../domain/catalog';
import { layerQuantityUnit, pricingAmountLine } from '../../../domain/pricing';
import type { CurtainSide, ProductLayer, Window } from '../../../domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { glassOrdinal, hasMultipleGlasses, isMechanicalLayer, productLayerLabels, productPanelOrder, productSizeChips } from '../../../domain/product';
import { useReadOnly } from '../readOnlyContext';
import { PanelSectionHeader } from './PanelSectionHeader';
import { ProductRow } from './ProductRow';

/** "+ Perde Ekle" düğmesinin yüksekliği (tasarım satır 418: `height:46px`). */
const ADD_BUTTON_HEIGHT = 46;

interface ProductsSectionProps {
  win: Window;
  /** Perde listesi açık mı (§3c-2); başlık ve "+ Perde Ekle" her zaman görünür. */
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
}

/**
 * Sağ panelin "Perdeler" bölümü (F0-8, F0-9 — contract §7i).
 *
 * Açılıp kapanan başlık (§3c-2), her zaman görünen "+ Perde Ekle" ve açıksa
 * katman satırları. Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 407-419):
 * "+ Perde Ekle" düğmesi 46 yüksek, köşe 10, `primary` zemin.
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
}: ProductsSectionProps) {
  const readOnly = useReadOnly();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const multipleGlasses = hasMultipleGlasses(win.widthSegments);
  const labels = productLayerLabels(win.productLayers);
  return (
    <View className="gap-1.5">
      <PanelSectionHeader
        title="Perdeler"
        count={win.productLayers.length}
        open={open}
        onToggle={onToggleOpen}
        accessibilityLabels={{ open: 'Perdeleri gizle', closed: 'Perdeleri göster' }}
      />

      {!readOnly && (
        <Pressable
          onPress={onOpenPicker}
          style={{ height: ADD_BUTTON_HEIGHT }}
          className="items-center justify-center rounded-[10px] bg-primary"
        >
          <AppText variant="body" className="font-sans-bold text-base text-white">
            + Perde Ekle
          </AppText>
        </Pressable>
      )}

      {open &&
        productPanelOrder(win.productLayers).map(({ layer, index }) => (
          <ProductRow
            key={layer.id}
            layer={layer}
            label={labels[index]}
            sizes={productSizeChips(layer, win)}
            editingAxis={editingProductField?.layerId === layer.id ? editingProductField.axis : null}
            onSelectSize={(axis, rect) => onSelectProductSize(layer.id, axis, rect)}
            onOpenNote={() => onOpenProductNote(layer.id)}
            positionText={multipleGlasses && isMechanicalLayer(layer) ? glassPositionText(win, layer.segmentId) : null}
            onChangeGlass={multipleGlasses && isMechanicalLayer(layer) ? () => onChangeGlass(layer.id) : null}
            onRemove={() => onRemoveLayer(layer.id)}
            pricing={pricingRowModel(layer, fabrics, pleatTypes)}
            onOpenPricing={() => onOpenPricing(layer.id)}
            onSetChainSide={(side) => onSetChainSide(layer.id, side)}
            onEditAttachments={() => onEditAttachments(layer.id)}
          />
        ))}
    </View>
  );
}

/** Her zaman "Cam N" (§3j/4); 2+ camda `segmentId` bir cam olmak zorunda (§3j/1). */
function glassPositionText(win: Window, segmentId: string | null): string {
  const ordinal = segmentId === null ? null : glassOrdinal(win.widthSegments, segmentId);
  return ordinal === null ? '' : `Cam ${ordinal}`;
}

/** Satırın kumaş adı ve tutar satırı. Arşivli kumaş/pile de adını gösterir (F7: `fabrics`/`pleatTypes` arşivlileri de tutar). */
function pricingRowModel(
  layer: ProductLayer,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[]
): { fabricName: string | null; amountLine: string } {
  const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
  const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
  return {
    fabricName: fabric === undefined ? null : fabricLabel(fabric),
    amountLine: pricingAmountLine(layer.pricing, layerQuantityUnit(layer), pleat?.name ?? null),
  };
}
