import { useState } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
// G10k'nin ⋮ menü KONUM matematiği (saf fonksiyon) yeniden kullanılıyor —
// kopyası yazılmadı. Menünün kendi JSX kabuğu (Modal + saydam arka perde +
// ölçülüp-sonra-konumlanan kutu) BİLİNÇLİ olarak `RoomMenu`den AYRI: bu
// ikinci kullanım yeri ve içerik farklı (`RoomMenu` iki sabit satır —
// "Adı Değiştir"/"Odayı Sil" — taşıyor; bu tek satır taşıyor, ikinci satır
// gelirse bile [§9-5 "Silme"] farklı kalabilir). Vault Rule of Three
// (`principles/code-style.md`: "İki yerde tekrar var diye util'e çıkarmak
// her zaman doğru değil... 2'de bekle, 3.de çıkar") — üçüncü bir ⋮ menüsü
// çıkarsa (ör. Tur 1c'nin sipariş satırı) JSX kabuğu `components/shared/`e
// taşınıp ortaklaştırılmalı; konum matematiği zaten ortak, kopyalanmadı.
import type { Rect } from '../../measurement/components/keypadPosition';
import { computeRoomMenuPosition } from '../../measurement/components/roomMenuPosition';

const EDGE_MARGIN = 16;
const MENU_MIN_WIDTH = 200;
const MENU_ROW_HEIGHT = 48;

interface CustomerInfoMenuProps {
  /** ⋮ düğmesinin `measureInWindow` ile ölçülen ekran dikdörtgeni. */
  anchorRect: Rect;
  /** "Bilgileri Düzenle" satırına dokununca. */
  onEdit: () => void;
  /** Arka perdeye, geri tuşuna ya da bir satıra dokununca. */
  onClose: () => void;
}

/**
 * Bilgi kartındaki ⋮ menüsü (Sipariş Akışı Tur 1b, contract §7b: "Bilgi
 * kartında more-vert → tek satırlı menü 'Bilgileri Düzenle' (G10k kalıbı)").
 * Tur 1b'de tek satır — silme §9-5'e bağlı (açık soru), menüye konmadı.
 *
 * Görsel dil ve konumlama `RoomMenu` ile BİREBİR aynı (G10k, contract §7m):
 * tam ekran şeffaf `Modal`, karartma yok, kutunun boyutu `onLayout`tan
 * ölçülüp konum ONDAN SONRA hesaplanıyor.
 */
export function CustomerInfoMenu({ anchorRect, onEdit, onClose }: CustomerInfoMenuProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [menuSize, setMenuSize] = useState<{ width: number; height: number } | null>(null);

  function handleMenuLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setMenuSize({ width, height });
  }

  const position = menuSize
    ? computeRoomMenuPosition(anchorRect, { width: screenWidth, height: screenHeight }, menuSize, EDGE_MARGIN)
    : null;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Pressable onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />

        <View
          onLayout={handleMenuLayout}
          className="absolute overflow-hidden rounded-xl border border-line-strong bg-white p-1.5"
          style={{
            minWidth: MENU_MIN_WIDTH,
            left: position?.x ?? 0,
            top: position?.y ?? 0,
            opacity: position ? 1 : 0,
            shadowColor: '#14201F',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.12,
            shadowRadius: 6,
            elevation: 2,
          }}
        >
          <Pressable
            onPress={onEdit}
            accessibilityLabel="Bilgileri Düzenle"
            className="flex-row items-center gap-2.5 rounded-lg px-3"
            style={{ minHeight: MENU_ROW_HEIGHT }}
          >
            <MaterialIcons name="edit" size={20} className="text-text-secondary" />
            <AppText variant="body" className="font-sans-semibold">
              Bilgileri Düzenle
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
