import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { formatMeasurement } from '../../../domain/measurement';
import type { WidthSegment } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';
import { useReadOnly } from '../readOnlyContext';
import { NoteMenuButton } from './NoteMenuButton';

interface WidthSegmentRowProps {
  segment: WidthSegment;
  label: string;
  isFirst: boolean;
  isLast: boolean;
  /** Tip etiketine dokunma: `wall` ↔ `glass`, genişlik korunur (§3c). */
  onToggleKind: () => void;
  /** ⋮ menüsünden "Not Ekle" / "Notu Düzenle" (§3h). */
  onOpenNote: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

/** Sıralama/silme düğmelerinin görsel boyutu (contract §7g: "34x34 çizilebilir"). */
const BUTTON_SIZE = 34;
/** `hitSlop` payı — 34'ü F0-10'un en az 44dp etkin hedefine büyütür: (44-34)/2. */
const BUTTON_HIT_SLOP = 5;

/**
 * Sağ panelin "Genişlik Parçaları" satırı (F0-3, G5a, contract §7g).
 * Tasarımdan: yükseklik 44, `row-border` kenar, `row-bg` zemin, köşe 10.
 *
 * **Değer SALT OKUNUR.** Tasarımın kendi ipucu satırı "tuvalden düzenle"
 * diyor — bu F0-10'un panel tarafındaki karşılığı: sağ panel sayı kutusu
 * tutmaz, düzenleme tuvalde G4'ün tuş takımıyla olur. Burada giriş alanı
 * yazılmadı.
 *
 * Sıralama sürükleyerek değil ↑/↓ düğmeleriyle (contract §7g'deki bilinçli
 * sapma — sahada ayakta sürükle-bırak kırılgan, yanlış bırakma parçaları
 * karıştırır ve geri alma yok). Düğmeler görsel olarak 34x34 ama `hitSlop`
 * ile etkin dokunma hedefi en az 44dp. İlk satırda ↑, son satırda ↓
 * görünür ama pasif.
 */
export function WidthSegmentRow({
  segment,
  label,
  isFirst,
  isLast,
  onToggleKind,
  onOpenNote,
  onMoveUp,
  onMoveDown,
  onRemove,
}: WidthSegmentRowProps) {
  const readOnly = useReadOnly();
  return (
    <View
      className="flex-row items-center gap-2 rounded-[10px] border border-row-border bg-row-bg pl-1.5 pr-2"
      style={{ minHeight: TOUCH.rowMin }}
    >
      {!readOnly && (
        <View className="flex-row items-center">
          <Pressable
            onPress={onMoveUp}
            disabled={isFirst}
            hitSlop={BUTTON_HIT_SLOP}
            style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
            className="items-center justify-center rounded-lg"
          >
            <MaterialIcons name="arrow-upward" size={18} className={isFirst ? 'text-line-strong' : 'text-text-label'} />
          </Pressable>
          <Pressable
            onPress={onMoveDown}
            disabled={isLast}
            hitSlop={BUTTON_HIT_SLOP}
            style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
            className="items-center justify-center rounded-lg"
          >
            <MaterialIcons name="arrow-downward" size={18} className={isLast ? 'text-line-strong' : 'text-text-label'} />
          </Pressable>
        </View>
      )}

      {/* Tip etiketi aynı zamanda çevirme düğmesi (§3c): satırın geri kalanı
          salt okunur, yalnız bu alan dokunmaya cevap verir. */}
      <Pressable onPress={onToggleKind} disabled={readOnly} accessibilityLabel={`${label}, tipi değiştir`} className="flex-1 justify-center" style={{ minHeight: TOUCH.rowMin }}>
        <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary" numberOfLines={1}>
          {label}
        </AppText>
      </Pressable>

      <AppText variant="measurement" className="font-num-semibold text-[21px]">
        {formatMeasurement(segment.width)}
      </AppText>

      <NoteMenuButton note={segment.note} onOpenNote={onOpenNote} accessibilityLabel={`${label} seçenekleri`} />

      {!readOnly && (
        <Pressable
          onPress={onRemove}
          hitSlop={BUTTON_HIT_SLOP}
          style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
          className="items-center justify-center rounded-lg"
        >
          <MaterialIcons name="remove" size={18} className="text-text-label" />
        </Pressable>
      )}
    </View>
  );
}
