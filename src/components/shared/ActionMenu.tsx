import type { ComponentProps } from 'react';
import { useState } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';
import { computeActionMenuPosition } from './actionMenuPosition';
import type { Rect } from './keypadPosition';

/** Ekran kenarından bırakılan pay (dp) — `NumericKeypad`in `EDGE_MARGIN`iyle aynı değer, contract §7f. */
const EDGE_MARGIN = 16;
/** Menü genişliği en az bu kadar (contract §7m: "en az 200", içerik daha genişse büyür). */
const MENU_MIN_WIDTH = 200;
/** Menü satırı yüksekliği (contract §7m: "her biri ≥48"). */
const MENU_ROW_HEIGHT = 48;
/** `danger.fg` token'ının değeri (`tailwind.config.js`). */
const DANGER_FG = '#B3453F';

export interface ActionMenuRow {
  /** Satır metni ve — ayrıca belirtilmezse — erişilebilirlik etiketi. */
  label: string;
  /** `@expo/vector-icons` `MaterialIcons` glifi (contract §4b: tek ikon ailesi). */
  icon: ComponentProps<typeof MaterialIcons>['name'];
  /** Satıra dokununca. Menüyü kapatmak çağıranın işi (`onClose` bunun için ayrı). */
  onPress: () => void;
  /** Tehlike tonu (ör. "Sil") — kırmızı ikon + metin. Varsayılan `false`. */
  danger?: boolean;
  /** Ekran okuyucu etiketi — verilmezse `label` kullanılır. */
  accessibilityLabel?: string;
}

interface ActionMenuProps {
  /** ⋮ düğmesinin `measureInWindow` ile ölçülen ekran dikdörtgeni. */
  anchorRect: Rect;
  /** Yukarıdan aşağı sırayla çizilen satırlar. */
  rows: ActionMenuRow[];
  /** Arka perdeye, geri tuşuna ya da bir satıra dokununca — menüyü kapatmak çağıranın işi. */
  onClose: () => void;
}

/**
 * ⋮ düğmesinden açılan, uygulama içi genel amaçlı menü (G10k, contract §7m,
 * promosyonu §10h — Tur 2b). Eskiden oda satırının `RoomMenu`ü (2 satır:
 * "Adı Değiştir" / "Odayı Sil") ve müşteri bilgi kartının `CustomerInfoMenu`ü
 * (1 satır: "Bilgileri Düzenle") aynı iskeletin iki kopyasıydı; grup menüsü
 * (Hızlı Ölçü) üçüncü kullanım yeri olunca Rule of Three aşıldı ve tek
 * bileşene toplandı. İçerik artık `rows` prop'undan geliyor, JSX kabuğu tek
 * yerde yaşıyor.
 *
 * Sistem `Alert` KULLANILMAZ — `Alert` ekran ortasında bir onay penceresi
 * gibi durur, açılır menü gibi değil. `NumericKeypad`teki (§7f) aynı
 * iskelet: tam ekran şeffaf `Modal`, dokununca kapanan saydam arka perde
 * (karartma YOK — contract: "arka plan karartılmaz, dokunmayı yutan saydam
 * bir arka perde yeterli"), kutunun kendi boyutu `onLayout`tan ölçülüp konum
 * ONDAN SONRA hesaplanıyor (ölçülene kadar `opacity: 0`, yanlış konumda bir
 * kare gösterip sonra sıçramasın diye).
 *
 * Konum `computeActionMenuPosition` ile hesaplanır (saf fonksiyon, ayrı
 * testli) — ⋮ düğmesinin `measureInWindow` ile ölçülen dikdörtgeninden
 * (`anchorRect`, çağıran taraf ölçüyor).
 *
 * Donanım geri tuşu `Modal`in `onRequestClose`ine bağlı — yalnız menüyü
 * kapatır, uygulamadan çıkmaz (aynı `NumericKeypad` deseni).
 *
 * Görsel dil tasarımda YOK (bu bir sapma, contract §7m): zemin beyaz, köşe
 * 12, `1px line-strong` kenar, `PanelHandle` ile aynı hafif gölge, iç boşluk
 * 6, satır metni 16/600.
 */
export function ActionMenu({ anchorRect, rows, onClose }: ActionMenuProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [menuSize, setMenuSize] = useState<{ width: number; height: number } | null>(null);

  function handleMenuLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setMenuSize({ width, height });
  }

  const position = menuSize
    ? computeActionMenuPosition(anchorRect, { width: screenWidth, height: screenHeight }, menuSize, EDGE_MARGIN)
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
          {rows.map((row) => (
            <Pressable
              key={row.label}
              onPress={row.onPress}
              accessibilityLabel={row.accessibilityLabel ?? row.label}
              className="flex-row items-center gap-2.5 rounded-lg px-3"
              style={{ minHeight: MENU_ROW_HEIGHT }}
            >
              <MaterialIcons name={row.icon} size={20} className={row.danger ? 'text-danger-fg' : 'text-text-secondary'} />
              <AppText
                variant="body"
                className="font-sans-semibold"
                // `danger` metni inline: `AppText` body varyantının `text-text`i `text-danger-fg` sınıfını eziyordu
                // (Fiyat contract P2 notu 2). Renk `tailwind.config.js` `danger.fg` ile aynı değer.
                style={row.danger ? { color: DANGER_FG } : undefined}
              >
                {row.label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}
