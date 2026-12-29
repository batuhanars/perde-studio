import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  CALENDAR_ENTRY_KIND_LABELS,
  ENTRY_NOTE_MAX,
  normalizeCalendarEntry,
  type CalendarEntry,
  type CalendarEntryInput,
} from '@shared/domain/calendarEntry';
import { newId } from '@shared/lib/id';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCalendarStore, type CalendarSaveError } from '../../../store/calendarStore';
import { useCustomerStore } from '../../../store/customerStore';
import { TOUCH } from '../../../theme/layout';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { CALENDAR_ERROR_TEXT, CALENDAR_TEXT } from './calendarTexts';
import { CustomerPickerModal } from './CustomerPickerModal';
import { TimeField } from './TimeField';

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
  // Kimlik form açılırken üretilir: yanıtı kaybolan gönderim tekrarlanınca ikinci kayıt açılmaz.
  const [id] = useState(() => entry?.id ?? newId());
  const [form, setForm] = useState<CalendarEntryInput>(() => ({
    kind: entry?.kind ?? 'measure',
    day: entry?.day ?? day,
    time: entry?.time ?? null,
    customerId: entry?.customerId ?? null,
    brandId: null,
    title: null,
    note: entry?.note ?? null,
  }));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CalendarSaveError | null>(null);
  const running = useRef(false);
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === form.customerId));
  const clean = normalizeCalendarEntry(form);
  const update = (patch: Partial<CalendarEntryInput>) => setForm((current) => ({ ...current, ...patch }));

  async function submit() {
    if (clean === null || running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    const result = await useCalendarStore.getState().save(id, clean);
    running.current = false;
    setBusy(false);
    setFailure(result);
    if (result !== null) return;
    useCalendarStore.getState().setNotice(entry === null ? CALENDAR_TEXT.added : CALENDAR_TEXT.saved);
    onSaved(clean.day);
  }

  return (
    <BottomSheet title={entry === null ? CALENDAR_TEXT.add : CALENDAR_TEXT.editTitle} onClose={() => !running.current && onClose()}>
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
