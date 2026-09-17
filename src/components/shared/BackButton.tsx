import { Pressable } from 'react-native';

import { TOUCH } from '../../theme/layout';
import { MaterialIcons } from '../ui/Icon';

interface BackButtonProps {
  /** Dokununca çağrılır — nereye dönüleceğine çağıran karar verir (`router.back()` vb.). */
  onPress: () => void;
}

/**
 * Üst bar geri düğmesi (48x48, `TOUCH.closeButton`) — ölçü ekranının
 * `TopBar`ı ve müşteri detayının `CustomerDetailTopBar`ı aynı görsel dili
 * birebir kopyalıyordu; Hızlı Ölçü ve mod seçimi ekranları üçüncü/dördüncü
 * kullanım yeri olacağı için tek bileşene çıkarıldı (Tur 2b promosyonu,
 * contract §10h).
 *
 * Saf sunum bileşeni — hangi ekrandan çağrıldığını bilmez, yalnız `onPress`
 * alır.
 */
export function BackButton({ onPress }: BackButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Geri"
      className="items-center justify-center rounded-xl border border-line bg-surface-raised"
      style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
    >
      <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
    </Pressable>
  );
}
