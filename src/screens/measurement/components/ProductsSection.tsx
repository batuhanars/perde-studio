import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Window } from '../../../domain/types';
import { ProductRow } from './ProductRow';

/** "+ Perde Ekle" düğmesinin yüksekliği (tasarım satır 418: `height:46px`). */
const ADD_BUTTON_HEIGHT = 46;

interface ProductsSectionProps {
  win: Window;
  onOpenPicker: () => void;
  onRemoveLayer: (layerId: string) => void;
}

/**
 * Sağ panelin "Perdeler" bölümü (F0-8, F0-9 — contract §7i).
 *
 * Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 407-419): bölüm etiketi,
 * katman satırları, "+ Perde Ekle" düğmesi (46 yüksek, köşe 10, `primary`
 * zemin).
 *
 * Katman sırası ekleme sırasıdır — tasarımda da sıralama kontrolü yok ve
 * F0-8/F0-9 sıralama istemiyor. Genişlik parçalarındaki ↑/↓ buraya
 * kopyalanmadı (o sapmanın gerekçesi sıralamanın imalat föyünün satır sırasını
 * belirlemesiydi; ürün katmanında öyle bir tüketici yok).
 */
export function ProductsSection({ win, onOpenPicker, onRemoveLayer }: ProductsSectionProps) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
        Perdeler
      </AppText>

      {win.productLayers.map((layer) => (
        <ProductRow
          key={layer.id}
          layer={layer}
          segments={win.widthSegments}
          onRemove={() => onRemoveLayer(layer.id)}
        />
      ))}

      <Pressable
        onPress={onOpenPicker}
        style={{ height: ADD_BUTTON_HEIGHT }}
        className="items-center justify-center rounded-[10px] bg-primary"
      >
        <AppText variant="body" className="font-sans-bold text-base text-white">
          + Perde Ekle
        </AppText>
      </Pressable>
    </View>
  );
}
