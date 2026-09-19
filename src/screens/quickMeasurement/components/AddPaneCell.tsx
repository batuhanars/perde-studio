import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';

interface AddPaneCellProps {
  width: number;
  /** Seri giriş açıkken bu hücre AKTİF görünür (contract §10f: "zemin #EAF4F3, kenar 2 #0E7C73"). */
  active: boolean;
  onPress: () => void;
}

const CELL_HEIGHT = 52;

/**
 * Göz ızgarasının son hücresi, "+ Genişlik" (Sipariş Akışı Tur 2d, contract
 * §10f) — seri girişi başlatır. Seri açıkken (`active`) tuş takımının
 * "üstünde durduğu" hücre gibi vurgulanır; kapanınca normal kesikli görünüme
 * döner.
 *
 * **Artık kendi dikdörtgenini ÖLÇMÜYOR** (Tur 2d-d, contract §10l/5 — kural
 * değişti): seri girişin tuş takımı konumu bu hücrenin nerede olduğundan
 * bağımsız, sabit (ekranın sağ kenarı, üst barın hemen altı — bkz.
 * `seriesKeypadPosition.ts`). Eski `measureInWindow` çağrısı bu yüzden
 * kalktı — hücre artık yalnız bir dokunma tetikleyicisi.
 */
export function AddPaneCell({ width, active, onPress }: AddPaneCellProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Genişlik Ekle"
      className={
        active
          ? 'items-center justify-center rounded-[10px] border-[2px] border-primary bg-primary-light'
          : 'items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-add-border bg-add-bg'
      }
      style={{ width, height: CELL_HEIGHT }}
    >
      <AppText variant="body" className="font-sans-bold text-[15px] text-primary-dark">
        + Genişlik
      </AppText>
    </Pressable>
  );
}
