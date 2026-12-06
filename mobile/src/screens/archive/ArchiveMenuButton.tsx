import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu, type ActionMenuRow } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { MaterialIcons } from '../../components/ui/Icon';
import { useAccountReadOnly } from '../../store/authStore';
import { ORDER_MORE_COLUMN_WIDTH } from '../customers/components/orderTableLayout';

/**
 * Arşiv ekranındaki kart ve satırın eylemleri (Teslim D-c/D-f): kayıt id'si
 * alır. `onDelete` yoksa menüde "Kalıcı Olarak Sil" çıkmaz.
 */
export interface ArchiveRecordActions {
  onRestore: (id: string) => void;
  onDelete?: (id: string) => void;
}

interface ArchiveMenuButtonProps {
  /** Erişilebilirlik etiketi öneki: "Ayşe Yılmaz" -> "Ayşe Yılmaz seçenekleri". */
  label: string;
  onRestore: () => void;
  onDelete?: () => void;
}

/**
 * Arşiv ekranındaki kart ve satırın ⋮ düğmesi (Arşiv Arama A-e; Teslim D-d'de
 * Müşteriler ekranından buraya taşındı): "Arşivden Çıkar" onaysız (arşivlemenin
 * geri alınabilir tersi), altında yıkıcı renkte "Kalıcı Olarak Sil" (D-f; onay/engel
 * çağıranın işi). Düğmeyi iç içe `Pressable` yutar; kartın/satırın `onPress`i tetiklenmez.
 */
export function ArchiveMenuButton({ label, onRestore, onDelete }: ArchiveMenuButtonProps) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const readOnly = useAccountReadOnly();

  const rows: ActionMenuRow[] = [
    {
      label: 'Arşivden Çıkar',
      icon: 'unarchive',
      onPress: () => {
        setAnchor(null);
        onRestore();
      },
    },
  ];
  if (onDelete !== undefined) {
    rows.push({
      label: 'Kalıcı Olarak Sil',
      icon: 'delete-forever',
      danger: true,
      onPress: () => {
        setAnchor(null);
        onDelete();
      },
    });
  }

  // Salt okunur hesap: arşivden çıkarma ve silme yazma eylemi, menü çizilmez (yer korunur, W5b).
  if (readOnly) return <View style={{ width: ORDER_MORE_COLUMN_WIDTH, height: ORDER_MORE_COLUMN_WIDTH }} />;

  return (
    <>
      <Pressable
        ref={ref}
        onPress={() => ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))}
        accessibilityLabel={`${label} seçenekleri`}
        className="items-center justify-center rounded-full"
        style={{ width: ORDER_MORE_COLUMN_WIDTH, height: ORDER_MORE_COLUMN_WIDTH }}
      >
        <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
      </Pressable>

      {anchor && <ActionMenu anchorRect={anchor} rows={rows} onClose={() => setAnchor(null)} />}
    </>
  );
}
