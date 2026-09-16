import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { formatOrderNumber } from '../../../domain/order';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { MissingSummary } from './MissingSummary';

/** Şerit yüksekliği (tasarım satır 35-52: `height:68px`, contract §7m G10d). */
const TOP_BAR_HEIGHT = 68;

interface TopBarProps {
  /**
   * Geri düğmesi → müşteri detayına döner (contract §8). **iPad'de TEK çıkış
   * yolu** (§5b: donanım geri tuşu yok) — `MeasurementScreen` bunu
   * `router.back()` ile besliyor, çünkü bu ekrana her zaman müşteri
   * detayından `router.push` ile gelinir.
   */
  onBack: () => void;
}

/**
 * Üst bar (G10d, contract §7m — §7c'yi kısmen ezer; Tur 1c-3 gerçek sipariş
 * bağlamına bağladı, contract §8).
 *
 * **Sol blok artık GERÇEK müşteri/sipariş.** Faz 0'ın temsili sabiti
 * ("Kazım Yıldırım", `demoOrderContext.ts`) ve onunla gelen
 * `useEnsureDemoOrderSelected` köprüsü Tur 1c-3'te tamamen kalktı — ikisi de
 * yalnız gerçek sipariş bağlamı gelene kadarki geçici doldurmaydı. Müşteri
 * adı 22px (G10g'de düzeltilen boyut korunur). Alt satır
 * "Sipariş #N · Ölçü alınıyor · <oda adı>" — oda seçili değilken (oda hiç
 * yokken ya da seçim boşken) oda adı eki düşer, aynı Faz 0'daki davranış.
 *
 * **Geri düğmesi 48x48** (`TOUCH.closeButton`, contract §8: "§7b ile aynı" —
 * `CustomerDetailTopBar`la birebir aynı görsel dil). §5b: iPad'de donanım
 * geri tuşu YOK, bu düğme TEK çıkış yolu; route `gestureEnabled` KAPATMAZ
 * (`app/measurement.tsx`), kenardan kaydırma bu düğmenin yanında durur.
 *
 * **Sağ blok yalnız "N ölçü eksik" hapı** (`MissingSummary`, seçili oda
 * varken görünür). "Siparişi Tamamla" için boş bırakılan yer HÂLÂ boş
 * (contract §8: kilitleme/özet turuna ait, yer tutucu konmaz).
 */
export function TopBar({ onBack }: TopBarProps) {
  // `.find()` eşleşen öğenin kendi referansını döner (ya da `null`) — yeni
  // dizi/obje üretmiyor, contract §7c-4'ün sonsuz render dersi burada da geçerli.
  const order = useMeasurementStore(
    (state) => state.orders.find((candidate) => candidate.id === state.selectedOrderId) ?? null
  );
  const customer = useCustomerStore(
    (state) => state.customers.find((candidate) => candidate.id === order?.customerId) ?? null
  );
  const selectedRoom = useMeasurementStore(
    (state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null
  );

  const subtitle =
    order === null
      ? 'Ölçü alınıyor'
      : selectedRoom === null
        ? `Sipariş ${formatOrderNumber(order.number)} · Ölçü alınıyor`
        : `Sipariş ${formatOrderNumber(order.number)} · Ölçü alınıyor · ${selectedRoom.name}`;

  return (
    <View
      className="flex-row items-center gap-3 border-b border-line-strong bg-surface px-5"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <Pressable
        onPress={onBack}
        accessibilityLabel="Geri"
        className="items-center justify-center rounded-xl border border-line bg-surface-raised"
        style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
      </Pressable>

      <View className="flex-1 justify-center gap-px pr-3">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          {customer?.name ?? ''}
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[13px] text-text-muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>

      {selectedRoom !== null && (
        <View className="flex-row items-center gap-3">
          <MissingSummary />
        </View>
      )}
    </View>
  );
}
