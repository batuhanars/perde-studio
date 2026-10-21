import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

interface PanelSectionHeaderProps {
  title: string;
  count: number;
  /** Eksik ölçü özeti ("18 eksik"); yoksa `null` — eksik ölçü tonunda yazılır. */
  missingText?: string | null;
  /** Sağdaki salt-bilgi ipucu (örn. "tuvalden düzenle"). */
  hint?: string;
  open: boolean;
  onToggle: () => void;
  /** Açıkken / kapalıyken söylenecek erişilebilirlik metni. */
  accessibilityLabels: { open: string; closed: string };
}

/**
 * Sağ panelin açılıp kapanan bölüm başlığı (Ölçü Modeli v2 §3c-2): "BAŞLIK ·
 * sayı [· N eksik]" ve altında ipucu solda, ok sağda (panel dar: ipucu
 * aynı satıra sığmıyor, üst üste biniyordu). Tüm satır dokunma hedefidir
 * (en az 44pt, F0-10). Ok: açıkken yukarı, kapalıyken aşağı.
 */
export function PanelSectionHeader({
  title,
  count,
  missingText = null,
  hint,
  open,
  onToggle,
  accessibilityLabels,
}: PanelSectionHeaderProps) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={open ? accessibilityLabels.open : accessibilityLabels.closed}
      className="flex-row items-center justify-between"
      style={{ minHeight: TOUCH.rowMin }}
    >
      <View className="flex-1">
        <View className="flex-row items-baseline gap-1.5">
          <AppText
            variant="label"
            numberOfLines={1}
            className="shrink text-[12px] font-sans-bold tracking-[0.1em] text-text-label"
          >
            {`${title} · ${count}`}
          </AppText>
          {missingText !== null && (
            <AppText variant="body" numberOfLines={1} className="text-[12px] font-sans-bold text-eksik-text">
              {`· ${missingText}`}
            </AppText>
          )}
        </View>
        {hint !== undefined && (
          <AppText variant="body" className="text-[12px] font-sans-semibold text-hint-muted">
            {hint}
          </AppText>
        )}
      </View>
      <MaterialIcons name={open ? 'keyboard-arrow-up' : 'keyboard-arrow-down'} size={22} className="text-text-label" />
    </Pressable>
  );
}
