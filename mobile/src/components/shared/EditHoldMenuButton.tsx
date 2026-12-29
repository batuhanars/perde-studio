import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useEditHoldStore } from '../../store/editHoldStore';
import { MaterialIcons } from '../ui/Icon';
import { ActionMenu } from './ActionMenu';
import type { Rect } from './keypadPosition';

const BUTTON_SIZE = 48;

/**
 * İş Özeti başlığındaki ⋮ menüsü (Web D1 §2b; ölçü ekranından 2026-12-29'da kalktı, sahibi): tutuş bu tabletteyken "Düzenlemeye Aç" (tutuşu bırakır; panel
 * düzenleyebilir). Tutuş bu tablette değilse (başkasında, tamamlanmış, ağ yok, bırakılmış) hiçbir şey çizilmez.
 */
export function EditHoldMenuButton({ orderId }: { orderId: string }) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const mine = useEditHoldStore((state) => state.mine[orderId] === true);
  if (!mine) return null;

  return (
    <>
      <Pressable
        ref={ref}
        onPress={() => ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))}
        accessibilityLabel="İş seçenekleri"
        className="items-center justify-center rounded-full"
        style={{ width: BUTTON_SIZE, height: BUTTON_SIZE }}
      >
        <MaterialIcons name="more-vert" size={22} className="text-text-muted" />
      </Pressable>
      {anchor !== null && (
        <ActionMenu
          anchorRect={anchor}
          onClose={() => setAnchor(null)}
          rows={[
            {
              label: 'Düzenlemeye Aç',
              icon: 'lock-open',
              onPress: () => {
                setAnchor(null);
                void useEditHoldStore.getState().release(orderId);
              },
            },
          ]}
        />
      )}
    </>
  );
}
