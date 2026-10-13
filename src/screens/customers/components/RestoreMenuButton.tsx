import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { MaterialIcons } from '../../../components/ui/Icon';
import { ORDER_MORE_COLUMN_WIDTH } from './orderTableLayout';

interface RestoreMenuButtonProps {
  /** Erişilebilirlik etiketi öneki: "Ayşe Yılmaz" -> "Ayşe Yılmaz seçenekleri". */
  label: string;
  onRestore: () => void;
}

/**
 * Arşiv görünümündeki kart ve satırın ⋮ düğmesi (Arşiv Arama A-e): tek satırlı
 * `ActionMenu`, "Arşivden Çıkar", onaysız (arşivlemenin geri alınabilir tersi).
 * Düğmeyi iç içe `Pressable` yutar; kartın/satırın `onPress`i tetiklenmez.
 */
export function RestoreMenuButton({ label, onRestore }: RestoreMenuButtonProps) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);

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

      {anchor && (
        <ActionMenu
          anchorRect={anchor}
          rows={[
            {
              label: 'Arşivden Çıkar',
              icon: 'unarchive',
              onPress: () => {
                setAnchor(null);
                onRestore();
              },
            },
          ]}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  );
}
