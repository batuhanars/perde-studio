import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  CALENDAR_ENTRY_KIND_LABELS,
  ENTRY_NOTE_MAX,
  ENTRY_TITLE_MAX,
  type CalendarEntry,
  type CalendarEntryKind,
} from '@shared/domain/calendarEntry';
import { installationOtherTitle } from '@shared/domain/installation';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { placeholder } from '../../../lib/placeholder';
import { useCustomerStore } from '../../../store/customerStore';
import { TOUCH } from '../../../theme/layout';
import { InstallationJobField } from '../../calendar/InstallationJobField';
import { TimeField } from '../../calendar/TimeField';
import { useEntryForm } from '../../calendar/useEntryForm';
import { useInstallationEntry } from '../../calendar/useInstallationEntry';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { CALENDAR_ERROR_TEXT, CALENDAR_TEXT } from './calendarTexts';
import { CustomerPickerModal } from './CustomerPickerModal';

/**
 * Telefonda yalnız randevu eklenir; ürün gelişi ve diğer panelden girilir. "Diğer" yalnız açık işi olmayan montajda
 * çıkar (TM1); kayıtlı ölçü "Montaj"a çevrilemez.
 */
function kindsFor(entry: CalendarEntry | null, current: CalendarEntryKind): CalendarEntryKind[] {
  const kinds: CalendarEntryKind[] = entry === null || entry.kind === 'install' ? ['measure', 'install'] : ['measure'];
  return current === 'other' ? [...kinds, 'other'] : kinds;
}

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
  // Yeni montaj takvim kaydı olmaz: işin montaj günü yazılır.
  const installing = entry === null && form.kind === 'install';
  const installation = useInstallationEntry({ customerId: form.customerId, day: form.day, time: form.time, onSaved });

  return (
    <BottomSheet title={entry === null ? CALENDAR_TEXT.add : CALENDAR_TEXT.editTitle} onClose={() => !busy && onClose()}>
      <View className="gap-1.5">
        <AppText variant="label">{CALENDAR_TEXT.kind}</AppText>
        <View className="flex-row gap-2">
          {kindsFor(entry, form.kind).map((kind) => (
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
      {form.kind === 'other' ? (
        <PhoneTextField
          label={CALENDAR_TEXT.title}
          value={form.title ?? ''}
          onChangeText={(title) => update({ title })}
          maxLength={ENTRY_TITLE_MAX}
        />
      ) : (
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
      )}
      {installing && customer !== undefined && (
        <InstallationJobField
          jobs={installation.jobs}
          selected={installation.selected}
          onSelect={installation.select}
          onAddAsOther={() => update({ kind: 'other', title: installationOtherTitle(customer.name), customerId: null })}
        />
      )}
      <DeliveryDateBox
        label={CALENDAR_TEXT.day}
        value={form.day}
        clearable={false}
        onChange={(stored) => stored !== null && update({ day: stored })}
      />
      <TimeField
        label={CALENDAR_TEXT.time}
        value={installing ? installation.time : form.time}
        onChange={(time) => {
          installation.touchTime();
          update({ time });
        }}
      />
      {!installing && (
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
      )}
      {!installing && failure !== null && <AppText className="font-sans-semibold text-[14px] text-danger-fg">{CALENDAR_ERROR_TEXT[failure]}</AppText>}
      <PhoneButton
        label={busy ? CALENDAR_TEXT.saving : CALENDAR_TEXT.save}
        disabled={installing ? !installation.canSave : clean === null || busy}
        onPress={() => (installing ? installation.save() : void submit())}
      />
      {picking && (
        <CustomerPickerModal
          allowNew={!installing}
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
