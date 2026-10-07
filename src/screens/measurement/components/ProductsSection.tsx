import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Window } from '../../../domain/types';
import { productLayerLabels } from '../../../domain/product';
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
  onToggleRustik: (layerId: string) => void;
  onRemoveLayer: (layerId: string) => void;
}

/**
 * Sağ panelin "Perdeler" bölümü (F0-8, F0-9 — contract §7i).
 *
 * Açılıp kapanan başlık (§3c-2), her zaman görünen "+ Perde Ekle" ve açıksa
 * katman satırları. Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 407-419):
 * "+ Perde Ekle" düğmesi 46 yüksek, köşe 10, `primary` zemin.
 *
 * Katman sırası ekleme sırasıdır — tasarımda da sıralama kontrolü yok ve
 * F0-8/F0-9 sıralama istemiyor. Genişlik parçalarındaki ↑/↓ buraya
 * kopyalanmadı (o sapmanın gerekçesi sıralamanın imalat föyünün satır sırasını
 * belirlemesiydi; ürün katmanında öyle bir tüketici yok).
 */
export function ProductsSection({ win, open, onToggleOpen, onOpenPicker, onToggleRustik, onRemoveLayer }: ProductsSectionProps) {
  return (
    <View className="gap-1.5">
      <PanelSectionHeader
        title="Perdeler"
        count={win.productLayers.length}
        open={open}
        onToggle={onToggleOpen}
        accessibilityLabels={{ open: 'Perdeleri gizle', closed: 'Perdeleri göster' }}
      />

      <Pressable
        onPress={onOpenPicker}
        style={{ height: ADD_BUTTON_HEIGHT }}
        className="items-center justify-center rounded-[10px] bg-primary"
      >
        <AppText variant="body" className="font-sans-bold text-base text-white">
          + Perde Ekle
        </AppText>
      </Pressable>

      {open &&
        win.productLayers.map((layer, index) => (
          <ProductRow
            key={layer.id}
            layer={layer}
            label={productLayerLabels(win.productLayers)[index]}
            onToggleRustik={() => onToggleRustik(layer.id)}
            onRemove={() => onRemoveLayer(layer.id)}
          />
        ))}
    </View>
  );
}
