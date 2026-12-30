import { useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { ActionMenu } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { formatPleatRatio, pleatTypesNewestFirst, type PleatType } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { PleatTypeFormBox } from './PleatTypeFormBox';

type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; pleat: PleatType };

interface PleatRowProps {
  pleat: PleatType;
  onOpenMenu: (anchor: Rect) => void;
}

/** Tasarımdaki personel satırı stili: kenarlıklı kutu, ad solda, değer + ⋮ sağda. */
function PleatRow({ pleat, onOpenMenu }: PleatRowProps) {
  const moreRef = useRef<View>(null);
  return (
    <View className="flex-row items-center gap-3 rounded-xl border border-line-softer px-3" style={{ minHeight: 64 }}>
      <AppText variant="body" className="flex-1 font-sans-bold text-[16.5px]" numberOfLines={1}>
        {pleat.name}
      </AppText>
      <AppText variant="measurement" className="font-num-bold text-[22px] text-primary-dark">
        {formatPleatRatio(pleat.ratio)}
      </AppText>
      <Pressable
        ref={moreRef}
        onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
        accessibilityLabel={`${pleat.name} seçenekleri`}
        className="items-center justify-center rounded-full"
        style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
      >
        <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
      </Pressable>
    </View>
  );
}

/**
 * "Pile Türleri" kartı (Fiyat contract §5c): satırlar (ad · ×katsayı · ⋮
 * Düzenle/Kaldır), altta "+ Pile Türü Ekle", boşken açıklama metni. Kaldır =
 * arşiv (F7), onaylı. Arşivliler listelenmez.
 */
export function PleatTypesCard() {
  const allPleats = useCatalogStore((state) => state.pleatTypes);
  const archivePleatType = useCatalogStore((state) => state.archivePleatType);
  // D-a: en yeni üstte (`sortIndex` azalan).
  const pleats = pleatTypesNewestFirst(allPleats.filter((pleat) => pleat.archivedAt === null));

  const [form, setForm] = useState<FormState>({ kind: 'closed' });
  const [menu, setMenu] = useState<{ pleat: PleatType; anchor: Rect } | null>(null);

  function confirmRemove(pleat: PleatType) {
    Alert.alert('Pile türü kaldırılsın mı?', `${pleat.name} listeden kalkar. Önceki işlerde adı görünmeye devam eder.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => withCatalogMessage('pleatTypes', MESSAGES.pleatDeleted, () => archivePleatType(pleat.id)) },
    ]);
  }

  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Pile Türleri
      </AppText>

      {pleats.length === 0 ? (
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Henüz pile türü eklenmedi. Tül ve fonda önerilen miktar için gerekli.
        </AppText>
      ) : (
        pleats.map((pleat) => (
          <PleatRow key={pleat.id} pleat={pleat} onOpenMenu={(anchor) => setMenu({ pleat, anchor })} />
        ))
      )}

      <Pressable
        onPress={() => setForm({ kind: 'new' })}
        accessibilityLabel="Pile Türü Ekle"
        className="items-center justify-center rounded-xl border-2 border-dashed border-add-border bg-add-bg"
        style={{ height: TOUCH.fieldHeight }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
          + Pile Türü Ekle
        </AppText>
      </Pressable>

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            {
              label: 'Düzenle',
              icon: 'edit',
              onPress: () => {
                setMenu(null);
                setForm({ kind: 'edit', pleat: menu.pleat });
              },
            },
            {
              label: 'Kaldır',
              icon: 'delete',
              danger: true,
              onPress: () => {
                setMenu(null);
                confirmRemove(menu.pleat);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      <PleatTypeFormBox
        visible={form.kind !== 'closed'}
        pleat={form.kind === 'edit' ? form.pleat : null}
        onClose={() => setForm({ kind: 'closed' })}
      />
    </View>
  );
}
