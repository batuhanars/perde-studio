import { useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

interface StatusFilterButtonProps {
  status: CustomerStatusFilter;
  onStatusChange: (status: CustomerStatusFilter) => void;
  /** Yanındaki öğelerle aynı boy (dp). */
  height: number;
}

/**
 * "Durum" seçicisi: `DateRangeChip`in eşi. Dokununca altında Tümü / Açık / Tamamlandı / İptal listesi açılır; seçiliyken
 * koyulaşıp durumu yazar, "×" temizler.
 */
export function StatusFilterButton({ status, onStatusChange, height }: StatusFilterButtonProps) {
  const button = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const selected = status !== 'all';
  const label = CUSTOMER_STATUS_FILTERS.find((option) => option.value === status)?.label ?? '';

  function open() {
    Keyboard.dismiss();
    // `measure` (kök görünüme göre): `measureInWindow` Android'de durum çubuğu payını düşüyor, liste düğmeye biniyordu.
    button.current?.measure((_x, _y, width, measuredHeight, pageX, pageY) => setAnchor({ x: pageX, y: pageY, width, height: measuredHeight }));
  }

  return (
    <View
      ref={button}
      collapsable={false}
      className={
        selected
          ? 'flex-row items-center rounded-xl bg-primary'
          : 'flex-row items-center rounded-xl border-[1.5px] border-line-strong bg-white'
      }
      style={{ height }}
    >
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={selected ? `Durum: ${label}` : 'Durum'}
        className={selected ? 'justify-center self-stretch px-5' : 'flex-row items-center gap-1 self-stretch pl-5 pr-3'}
      >
        <AppText variant="body" className={selected ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text'}>
          {selected ? label : 'Durum'}
        </AppText>
        {!selected && <MaterialIcons name="expand-more" size={20} className="text-text-secondary" />}
      </Pressable>
      {selected && (
        <Pressable
          onPress={() => onStatusChange('all')}
          accessibilityLabel="Durum filtresini temizle"
          className="items-center justify-center self-stretch pr-3"
          style={{ width: TOUCH.rowMin }}
        >
          <MaterialIcons name="close" size={20} className="text-white" />
        </Pressable>
      )}

      {anchor !== null && (
        <ActionMenu
          anchorRect={anchor}
          align="left"
          rows={CUSTOMER_STATUS_FILTERS.map((option) => ({
            label: option.label,
            icon: option.value === status ? 'radio-button-checked' : 'radio-button-unchecked',
            accessibilityLabel: option.value === status ? `${option.label}, seçili` : option.label,
            onPress: () => {
              setAnchor(null);
              onStatusChange(option.value);
            },
          }))}
          onClose={() => setAnchor(null)}
        />
      )}
    </View>
  );
}
