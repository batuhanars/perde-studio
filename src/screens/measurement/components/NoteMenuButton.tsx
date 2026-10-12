import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu, type ActionMenuRow } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { MaterialIcons } from '../../../components/ui/Icon';
import { noteMenuLabel } from '../../../domain/note';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { useReadOnly } from '../readOnlyContext';

interface NoteMenuButtonProps {
  /** Hedefin mevcut notu — madde "Not Ekle" / "Notu Düzenle" olsun diye. */
  note: string | null;
  /** Maddeye dokununca; menü kapandıktan bir çerçeve sonra çağrılır. */
  onOpenNote: () => void;
  accessibilityLabel: string;
  /** Nottan sonra gelen ek maddeler (ör. mekanik satırında "Camı Değiştir", §3i-E2); her biri menü kapandıktan bir çerçeve sonra çalışır. */
  extraRows?: ActionMenuRow[];
}

/**
 * Parça satırı, ürün satırı ve panel başlığındaki ⋮ düğmesi + tek maddelik
 * menü (§3h): "Not Ekle" / "Notu Düzenle". `RoomRow`daki desen: ⋮'nin
 * `measureInWindow` dikdörtgeni `ActionMenu`ye verilir. Menü bir native Dialog
 * olduğundan, `NoteSheet` (bir başka Modal) menü KAPANDIKTAN bir çerçeve sonra
 * açılır — G10l-1'in anlattığı pencere odağı yarışı (klavye açılmaması) bu
 * yüzden önce menünün kapanmasını bekler.
 */
export function NoteMenuButton({ note, onOpenNote, accessibilityLabel, extraRows = [] }: NoteMenuButtonProps) {
  const readOnly = useReadOnly();
  const commitEditingRoomName = useMeasurementStore((state) => state.commitEditingRoomName);
  const buttonRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);

  function handlePress() {
    // Açık oda adı düzenlemesi kapanır (G10l-2, tek çıkış noktası).
    commitEditingRoomName();
    // Salt okunur (kilitli sipariş): menü yok, not varsa doğrudan gösterilir (L2).
    if (readOnly) {
      onOpenNote();
      return;
    }
    buttonRef.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  }

  function handleMenuPress() {
    setAnchor(null);
    requestAnimationFrame(onOpenNote);
  }

  // Salt okunur ve not yok: gösterecek bir şey yok, düğme hiç çizilmez (L2).
  if (readOnly && note === null) return null;

  return (
    <>
      <Pressable
        ref={buttonRef}
        onPress={handlePress}
        accessibilityLabel={accessibilityLabel}
        hitSlop={5}
        className="items-center justify-center rounded-lg"
        style={{ width: TOUCH.rowMin - 10, height: TOUCH.rowMin - 10 }}
      >
        <MaterialIcons name="more-vert" size={18} className="text-text-muted" />
      </Pressable>

      {anchor && (
        <ActionMenu
          anchorRect={anchor}
          rows={[
            { label: noteMenuLabel(note), icon: 'edit', onPress: handleMenuPress },
            ...extraRows.map((row) => ({
              ...row,
              onPress: () => {
                setAnchor(null);
                requestAnimationFrame(row.onPress);
              },
            })),
          ]}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  );
}
