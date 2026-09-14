import { useState } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Rect } from './keypadPosition';
import { computeRoomMenuPosition } from './roomMenuPosition';

/** Ekran kenarından bırakılan pay (dp) — `NumericKeypad`in `EDGE_MARGIN`iyle aynı değer, contract §7f. */
const EDGE_MARGIN = 16;
/** Menü genişliği en az bu kadar (contract §7m: "en az 200", içerik daha genişse büyür). */
const MENU_MIN_WIDTH = 200;
/** Menü satırı yüksekliği (contract §7m: "her biri ≥48"). */
const MENU_ROW_HEIGHT = 48;

interface RoomMenuProps {
  /** ⋮ düğmesinin `measureInWindow` ile ölçülen ekran dikdörtgeni. */
  anchorRect: Rect;
  /** "Adı Değiştir" satırına dokununca. */
  onRename: () => void;
  /** "Odayı Sil" satırına dokununca. */
  onDelete: () => void;
  /** Arka perdeye, geri tuşuna ya da bir satıra dokununca — menüyü kapatmak çağıranın işi. */
  onClose: () => void;
}

/**
 * Oda satırındaki ⋮ düğmesinden açılan uygulama içi menü (G10k, contract
 * §7m). Sistem `Alert` KULLANILMAZ — `Alert` ekran ortasında bir onay
 * penceresi gibi durur, açılır menü gibi değil. `NumericKeypad`teki (§7f)
 * aynı iskelet: tam ekran şeffaf `Modal`, dokununca kapanan saydam arka
 * perde (karartma YOK — contract: "arka plan karartılmaz, dokunmayı yutan
 * saydam bir arka perde yeterli"), kutunun kendi boyutu `onLayout`tan
 * ölçülüp konum ONDAN SONRA hesaplanıyor (ölçülene kadar `opacity: 0`, yanlış
 * konumda bir kare gösterip sonra sıçramasın diye).
 *
 * Konum `computeRoomMenuPosition` ile hesaplanır (saf fonksiyon, ayrı
 * testli) — ⋮ düğmesinin `measureInWindow` ile ölçülen dikdörtgeninden
 * (`anchorRect`, çağıran taraf ölçüyor).
 *
 * Donanım geri tuşu `Modal`in `onRequestClose`ine bağlı — yalnız menüyü
 * kapatır, uygulamadan çıkmaz (aynı `NumericKeypad` deseni).
 *
 * Görsel dil tasarımda YOK (bu bir sapma, contract §7m): zemin beyaz, köşe
 * 12, `1px line-strong` kenar, `PanelHandle` ile aynı hafif gölge, iç
 * boşluk 6, satır metni 16/600.
 */
export function RoomMenu({ anchorRect, onRename, onDelete, onClose }: RoomMenuProps) {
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
        <Pressable
          onPress={onClose}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />

        <View
          onLayout={handleMenuLayout}
          className="absolute overflow-hidden rounded-xl border border-line-strong bg-white p-1.5"
          style={{
            minWidth: MENU_MIN_WIDTH,
            left: position?.x ?? 0,
            top: position?.y ?? 0,
            opacity: position ? 1 : 0,
            // `PanelHandle` ile aynı gölge (contract §7m: "PanelHandle ile
            // aynı hafif gölge") — RN'in shadow* stilleri className üzerinden
            // token okuyamaz, bu yüzden inline (bkz. `NumericKeypad` ve
            // `PanelHandle`in aynı gerekçesi).
            shadowColor: '#14201F',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.12,
            shadowRadius: 6,
            elevation: 2,
          }}
        >
          <Pressable
            onPress={onRename}
            accessibilityLabel="Adı Değiştir"
            className="flex-row items-center gap-2.5 rounded-lg px-3"
            style={{ minHeight: MENU_ROW_HEIGHT }}
          >
            <MaterialIcons name="edit" size={20} className="text-text-secondary" />
            <AppText variant="body" className="font-sans-semibold">
              Adı Değiştir
            </AppText>
          </Pressable>

          <Pressable
            onPress={onDelete}
            accessibilityLabel="Odayı Sil"
            className="flex-row items-center gap-2.5 rounded-lg px-3"
            style={{ minHeight: MENU_ROW_HEIGHT }}
          >
            <MaterialIcons name="delete" size={20} className="text-danger-fg" />
            <AppText variant="body" className="font-sans-semibold text-danger-fg">
              Odayı Sil
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
