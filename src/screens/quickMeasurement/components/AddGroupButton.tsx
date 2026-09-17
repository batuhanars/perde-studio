import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';

interface AddGroupButtonProps {
  onPress: () => void;
}

/**
 * "+ Grup Ekle" (Sipariş Akışı Tur 2d, contract §10f) — `WidthSegmentsSection`in
 * "+ Parça Ekle" düğmesiyle aynı görsel dil (kesikli kenar), farklı renk
 * token'ları (contract'ın kendi hex'leri `dashed-line`/`text.secondary`
 * token'larıyla birebir örtüşüyor, yeni renk açılmadı).
 */
export function AddGroupButton({ onPress }: AddGroupButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Grup Ekle"
      className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-dashed-line bg-white"
      style={{ height: 52 }}
    >
      <AppText variant="body" className="font-sans-bold text-base text-text-secondary">
        + Grup Ekle
      </AppText>
    </Pressable>
  );
}
