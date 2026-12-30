import { useState } from 'react';
import { View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { installationDayText, installationSection } from '@shared/domain/installation';
import type { Order } from '@shared/domain/order';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { TimeField } from '../../screens/calendar/TimeField';
import { PhoneButton } from '../../screens/phone/PhoneButton';
import { CALENDAR_TEXT } from '../../screens/phone/calendar/calendarTexts';
import { DeliveryDateBox } from '../../screens/summary/DeliveryDateBox';
import { useAccountReadOnly } from '../../store/authStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHolder } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { AppText } from '../ui/AppText';
import { confirmCompletion, confirmReopenCompletion } from './confirmOrderLock';
import { FormModal } from './FormModal';

interface Picked {
  day: string | null;
  time: string | null;
}

/** Yeni gün seçilirken gün de saat de boş başlar. */
const EMPTY: Picked = { day: null, time: null };

/** Tarih penceresi: seçmeden kapatmak hiçbir şeyi değiştirmez. */
function InstallationDayModal({ initial, onSave, onClose }: { initial: Picked; onSave: (picked: Picked) => void; onClose: () => void }) {
  const [day, setDay] = useState(initial.day);
  const [time, setTime] = useState(initial.time);
  return (
    <FormModal visible title="Montaj Tarihi" onClose={onClose} canSave={day !== null} onSave={() => onSave({ day, time })}>
      <DeliveryDateBox label="Montaj günü" value={day} onChange={setDay} clearable={false} />
      <TimeField label={CALENDAR_TEXT.time} value={time} onChange={setTime} />
      <PhoneButton label="Tarih Henüz Belli Değil" tone="outline" wrap onPress={() => onSave(EMPTY)} />
    </FormModal>
  );
}

/** İş özetinin montaj bölümü (§5); tablet ve telefon aynısını kullanır. `card`: kendi kutusuyla çizilir. */
export function InstallationPanel({ order, card = false }: { order: Order; card?: boolean }) {
  const accountReadOnly = useAccountReadOnly();
  const held = useEditHolder(order.id) !== null;
  const customerArchived = useCustomerStore((state) =>
    state.customers.some((customer) => customer.id === order.customerId && customer.archivedAt !== null)
  );
  const [picker, setPicker] = useState<Picked | null>(null);
  const { state, writable } = installationSection(order, istanbulDayKey(Date.now()), !accountReadOnly, customerArchived);

  if (state === 'none' || (state === 'completed' && !writable && order.installationOn === null)) return null;

  const dayText = installationDayText(order);
  /** Gün beklemeden bitirme yolları. */
  const early = state === 'ready' || state === 'unplanned' || state === 'scheduled';
  const pickNew = () => setPicker(EMPTY);
  const change = () => setPicker({ day: order.installationOn, time: order.installationTime });

  function save({ day, time }: Picked) {
    const text = day === null ? MESSAGES.installationCleared : MESSAGES.installationSet;
    withOrderMessage(order.id, text, () => useMeasurementStore.getState().setInstallationDay(order.id, day, time));
    setPicker(null);
  }

  return (
    <View className={card ? 'gap-2.5 rounded-[14px] border border-line-softer bg-white p-4' : 'gap-2.5'}>
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        Montaj
      </AppText>

      {state === 'ready' && (
        <View className="gap-2.5 rounded-xl border border-ready-border bg-ready-bg p-3">
          <AppText className="font-sans-bold text-[15px] text-ready-text">Bütün ürünler mağazada. Montaj tarihi belirleyin.</AppText>
          <PhoneButton label="Montaj Tarihi Belirle" wrap disabled={held} onPress={pickNew} />
        </View>
      )}
      {state === 'unplanned' && <PhoneButton label="Montaj Tarihi Belirle" tone="outline" wrap disabled={held} onPress={pickNew} />}
      {state === 'scheduled' && (
        <View className="flex-row flex-wrap items-center justify-between gap-2.5">
          <AppText className="font-sans-bold text-[16px]">{`Montaj: ${dayText}`}</AppText>
          <PhoneButton label="Değiştir" tone="outline" disabled={held} onPress={change} />
        </View>
      )}
      {state === 'due' && (
        <View className="gap-2.5 rounded-xl border border-eksik-border bg-eksik-bg p-3">
          <View>
            <AppText className="font-sans-bold text-[16px] text-eksik-text">Montaj yapıldı mı?</AppText>
            <AppText className="font-sans-semibold text-[14px] text-eksik-text">{`Montaj: ${dayText}`}</AppText>
          </View>
          <PhoneButton label="Evet, Yapıldı" wrap disabled={held} onPress={() => confirmCompletion(order, 'installed', true)} />
          <PhoneButton label="Hayır, Yapılmadı" tone="outline" wrap disabled={held} onPress={pickNew} />
        </View>
      )}
      {(state === 'completed' || state === 'readonly') && order.installationOn !== null && (
        <AppText variant="subtitle">{`Montaj: ${dayText}`}</AppText>
      )}

      {writable && early && (
        <PhoneButton label="Montaj Yapıldı" tone="outline" wrap disabled={held} onPress={() => confirmCompletion(order, 'installed', false)} />
      )}
      {writable && (early || state === 'due') && (
        <PhoneButton
          label="Montajsız Teslim Edildi"
          tone="outline"
          wrap
          disabled={held}
          onPress={() => confirmCompletion(order, 'delivered', false)}
        />
      )}
      {writable && state === 'completed' && (
        <PhoneButton label="Tamamlandıyı Geri Al" tone="outline" wrap disabled={held} onPress={() => confirmReopenCompletion(order.id)} />
      )}

      {picker !== null && <InstallationDayModal initial={picker} onSave={save} onClose={() => setPicker(null)} />}
    </View>
  );
}
