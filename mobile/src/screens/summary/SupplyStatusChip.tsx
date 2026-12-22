import { createContext, useContext, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionMenu } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { useAccountReadOnly } from '../../store/authStore';
import { SUPPLY_STATUSES, supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus';

/**
 * İptal sipariş (Teslim Revize BE2): Sipariş Özeti `true` verir; durum çipleri ve "Tümünü Sipariş Verildi Yap"
 * pasif/gizli, durum metni salt okunur görünür. Store yazmayı zaten reddeder, bu yalnız ekranı doğru gösterir.
 */
export const SupplyFrozenContext = createContext(false);

/**
 * Durum tonları (Teslim Revize AK): yeni palet yok, var olan tema setleri. `in_shop` DOLU zeminli (`bg-primary` + beyaz metin ve ok, Teslim Revize AL1b: perdecinin aradığı durum bir bakışta ayrılsın), `not_ordered` kehribar (`eksik`), ara iki durum nötr. Metin her zaman yazılı, yalnız renge dayanılmaz.
 */
const TONE: Record<SupplyStatus, { box: string; text: string }> = {
  not_ordered: { box: 'border-eksik-border bg-eksik-bg', text: 'text-eksik-dark' },
  ordered: { box: 'border-line-strong bg-surface-alt', text: 'text-text-secondary' },
  in_production: { box: 'border-line-strong bg-surface-alt', text: 'text-text-secondary' },
  in_shop: { box: 'border-primary bg-primary', text: 'text-white' },
};

/**
 * Satırın durum çipi: dokununca dört seçenekli çapalı menü (`ActionMenu`). Kilitli siparişte de çalışır, çağıran
 * `disabled` vermez; çip bir `Pressable` olduğundan dokunuşu yutar, satırın düzenleme formunu açmaz.
 */
export function SupplyStatusChip({ status, onSelect, label }: { status: SupplyStatus; onSelect: (status: SupplyStatus) => void; label: string }) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const tone = TONE[status];
  const readOnly = useAccountReadOnly() || useContext(SupplyFrozenContext); // salt okunur hesap / iptal sipariş: durum görünür, değişmez (W5b, BE2)

  return (
    <>
      <Pressable
        ref={ref}
        onPress={() => ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))}
        accessibilityLabel={`${label}, ürün durumu: ${supplyStatusLabel(status)}`}
        hitSlop={8}
        disabled={readOnly}
        className={`mt-1 flex-row items-center self-start rounded-md border py-1 pl-2.5 pr-1 ${tone.box}`}
      >
        <AppText variant="body" className={`shrink font-sans-bold text-[12px] ${tone.text}`} numberOfLines={1}>
          {supplyStatusLabel(status)}
        </AppText>
        {/* Çip açılır menü açar: `›` değil `▾` (Teslim Revize AL1). İkon metin rengiyle. */}
        {!readOnly && <MaterialIcons name="arrow-drop-down" size={18} className={tone.text} />}
      </Pressable>
      {anchor !== null && (
        <ActionMenu
          anchorRect={anchor}
          rows={SUPPLY_STATUSES.map((option) => ({
            label: supplyStatusLabel(option),
            icon: option === status ? 'radio-button-checked' : 'radio-button-unchecked',
            onPress: () => {
              setAnchor(null);
              onSelect(option);
            },
          }))}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  );
}
