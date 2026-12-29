import { TextInput, View } from 'react-native';

import {
  CALENDAR_ENTRY_KIND_LABELS,
  CALENDAR_ENTRY_KINDS,
  ENTRY_NOTE_MAX,
  ENTRY_TITLE_MAX,
  isAppointment,
  type CalendarEntry,
} from '@shared/domain/calendarEntry';
import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { placeholder } from '../../lib/placeholder';
import { TOUCH } from '../../theme/layout';
import { PhoneButton } from '../phone/PhoneButton';
import { CALENDAR_ERROR_TEXT, CALENDAR_TEXT } from '../phone/calendar/calendarTexts';
import { DeliveryDateBox } from '../summary/DeliveryDateBox';
import { BrandField } from './BrandField';
import { CustomerField } from './CustomerField';
import { TimeField } from './TimeField';
import { useEntryActions } from './useEntryActions';
import { useEntryForm } from './useEntryForm';

/** Ağ sözü tablette panelinkidir: "Ürün gelecek" ve "Diğer" randevu değildir. */
const ERROR_TEXT = { ...CALENDAR_ERROR_TEXT, network: 'İnternet bağlantısı yok. Bağlantınızı kontrol edip tekrar deneyin.' };

const INPUT_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-[16.5px] text-text';

/** İkişerli: dördü yan yana "Ürün gelecek" yazısını kesiyor. */
const KIND_ROWS = [CALENDAR_ENTRY_KINDS.slice(0, 2), CALENDAR_ENTRY_KINDS.slice(2)];

interface CalendarEntryModalProps {
  /** `null` = yeni kayıt. */
  entry: CalendarEntry | null;
  day: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}

/** Yapıldı / Geri Al ve Sil (yalnız kayıtlı girdi). */
function ExistingActions({ entry, disabled, onDone }: { entry: CalendarEntry; disabled: boolean; onDone: () => void }) {
  const { busy, failure, toggleDone, confirmDelete } = useEntryActions(entry, onDone);
  return (
    <View className="gap-2 border-t border-line pt-4">
      <View className="flex-row gap-2">
        <PhoneButton
          label={entry.doneAt === null ? CALENDAR_TEXT.markDone : CALENDAR_TEXT.markUndone}
          tone="outline"
          grow
          disabled={busy || disabled}
          onPress={toggleDone}
        />
        <PhoneButton label={CALENDAR_TEXT.delete} tone="danger" grow disabled={busy || disabled} onPress={confirmDelete} />
      </View>
      {failure !== null && <AppText className="font-sans-semibold text-[15px] text-danger-fg">{ERROR_TEXT[failure]}</AppText>}
    </View>
  );
}

/** Tablette takvim kaydı ekle / düzenle: dört tür, alanlar panelinkiyle aynı. */
export function CalendarEntryModal({ entry, day, onClose, onSaved }: CalendarEntryModalProps) {
  const { form, update, clean, busy, failure, submit } = useEntryForm({ entry, day, onSaved });

  return (
    <FormModal
      visible
      title={entry === null ? CALENDAR_TEXT.newEntry : CALENDAR_TEXT.editTitle}
      onClose={() => !busy && onClose()}
      onSave={() => void submit()}
      error={failure === null ? null : ERROR_TEXT[failure]}
      canSave={clean !== null && !busy}
      saveLabel={busy ? CALENDAR_TEXT.saving : CALENDAR_TEXT.save}
    >
      <View className="gap-2">
        <AppText variant="label">{CALENDAR_TEXT.kind}</AppText>
        {KIND_ROWS.map((row) => (
          <View key={row[0]} className="flex-row gap-2">
            {row.map((kind) => (
              <PhoneButton
                key={kind}
                label={CALENDAR_ENTRY_KIND_LABELS[kind]}
                tone={form.kind === kind ? 'primary' : 'outline'}
                grow
                onPress={() => update({ kind })}
              />
            ))}
          </View>
        ))}
      </View>
      <DeliveryDateBox label={CALENDAR_TEXT.day} value={form.day} clearable={false} onChange={(stored) => stored !== null && update({ day: stored })} />
      <TimeField label={CALENDAR_TEXT.time} value={form.time} onChange={(time) => update({ time })} />
      {isAppointment(form.kind) && <CustomerField value={form.customerId} onChange={(customerId) => update({ customerId })} />}
      {form.kind === 'arrival' && <BrandField value={form.brandId} onChange={(brandId) => update({ brandId })} />}
      {!isAppointment(form.kind) && (
        <View className="gap-1.5">
          <AppText variant="label">{form.kind === 'arrival' ? CALENDAR_TEXT.arrivalTitle : CALENDAR_TEXT.title}</AppText>
          <TextInput
            allowFontScaling={false}
            value={form.title ?? ''}
            onChangeText={(title) => update({ title })}
            accessibilityLabel={form.kind === 'arrival' ? CALENDAR_TEXT.arrivalTitle : CALENDAR_TEXT.title}
            maxLength={ENTRY_TITLE_MAX}
            {...placeholder(form.kind === 'arrival' ? CALENDAR_TEXT.arrivalPlaceholder : CALENDAR_TEXT.titlePlaceholder)}
            className={INPUT_CLASS}
            style={{ minHeight: TOUCH.fieldHeight }}
          />
        </View>
      )}
      <View className="gap-1.5">
        <AppText variant="label">{CALENDAR_TEXT.note}</AppText>
        <TextInput
          allowFontScaling={false}
          value={form.note ?? ''}
          onChangeText={(note) => update({ note })}
          accessibilityLabel={CALENDAR_TEXT.note}
          {...placeholder(CALENDAR_TEXT.notePlaceholder)}
          maxLength={ENTRY_NOTE_MAX}
          multiline
          textAlignVertical="top"
          className={`${INPUT_CLASS} py-2.5`}
          style={{ minHeight: TOUCH.fieldHeight * 2 }}
        />
      </View>
      {entry !== null && <ExistingActions entry={entry} disabled={busy} onDone={onClose} />}
    </FormModal>
  );
}
