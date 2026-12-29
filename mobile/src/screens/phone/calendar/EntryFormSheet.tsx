import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CALENDAR_ENTRY_KIND_LABELS, ENTRY_NOTE_MAX, type CalendarEntry } from '@shared/domain/calendarEntry';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { placeholder } from '../../../lib/placeholder';
import { useCustomerStore } from '../../../store/customerStore';
import { TOUCH } from '../../../theme/layout';
import { TimeField } from '../../calendar/TimeField';
import { useEntryForm } from '../../calendar/useEntryForm';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { CALENDAR_ERROR_TEXT, CALENDAR_TEXT } from './calendarTexts';
import { CustomerPickerModal } from './CustomerPickerModal';

/** Telefonda yalnız randevu eklenir; ürün gelişi ve diğer panelden girilir. */
const KINDS = ['measure', 'install'] as const;

interface EntryFormSheetProps {
  /** `null` = yeni randevu. */
  entry: CalendarEntry | null;
  /** Yeni kaydın günü. */
  day: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}

/** Randevu ekle / düzenle. Hata formu kapatmaz, yazılan kaybolmaz. */
export function EntryFormSheet({ entry, day, onClose, onSaved }: EntryFormSheetProps) {
  const { form, update, clean, busy, failure, submit } = useEntryForm({ entry, day, onSaved });
  const [picking, setPicking] = useState(false);
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === form.customerId));

  return (
    <BottomSheet title={entry === null ? CALENDAR_TEXT.add : CALENDAR_TEXT.editTitle} onClose={() => !busy && onClose()}>
      <View className="gap-1.5">
        <AppText variant="label">{CALENDAR_TEXT.kind}</AppText>
        <View className="flex-row gap-2">
          {KINDS.map((kind) => (
            <PhoneButton
              key={kind}
              label={CALENDAR_ENTRY_KIND_LABELS[kind]}
              tone={form.kind === kind ? 'primary' : 'outline'}
              grow
              onPress={() => update({ kind })}
            />
          ))}
        </View>
      </View>
      <View className="gap-1.5">
        <AppText variant="label">{CALENDAR_TEXT.customer}</AppText>
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={CALENDAR_TEXT.pickCustomer}
          className="flex-row items-center gap-2 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
          style={{ minHeight: TOUCH.fieldHeight }}
        >
          <AppText className={`flex-1 text-base ${customer === undefined ? 'text-text-label' : 'font-sans-bold'}`}>
            {customer?.name ?? CALENDAR_TEXT.pickCustomer}
          </AppText>
          <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
        </Pressable>
      </View>
      <DeliveryDateBox
        label={CALENDAR_TEXT.day}
        value={form.day}
        clearable={false}
        onChange={(stored) => stored !== null && update({ day: stored })}
      />
      <TimeField label={CALENDAR_TEXT.time} value={form.time} onChange={(time) => update({ time })} />
      <PhoneTextField
        label={CALENDAR_TEXT.note}
        {...placeholder(CALENDAR_TEXT.notePlaceholder)}
        value={form.note ?? ''}
        onChangeText={(note) => update({ note })}
        multiline
        maxLength={ENTRY_NOTE_MAX}
        textAlignVertical="top"
        style={{ minHeight: TOUCH.fieldHeight * 2, paddingVertical: 10 }}
      />
      {failure !== null && <AppText className="font-sans-semibold text-[14px] text-danger-fg">{CALENDAR_ERROR_TEXT[failure]}</AppText>}
      <PhoneButton label={busy ? CALENDAR_TEXT.saving : CALENDAR_TEXT.save} disabled={clean === null || busy} onPress={() => void submit()} />
      {picking && (
        <CustomerPickerModal
          onClose={() => setPicking(false)}
          onPick={(customerId) => {
            update({ customerId });
            setPicking(false);
          }}
        />
      )}
    </BottomSheet>
  );
}
