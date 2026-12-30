import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { canCompleteJob } from '@shared/domain/jobPage';
import { HOLD_NOTE_MAX, HOLD_NOTE_PLACEHOLDER, isOrderOnHold, ON_HOLD_LABEL, type Order } from '@shared/domain/order';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { useAccountReadOnly } from '../../store/authStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHolder } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { FormModal } from './FormModal';

function StripButton({ label, onPress, primary = false }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`items-center justify-center rounded-[10px] border border-plise-fg px-4 ${primary ? 'bg-primary' : 'bg-white'}`}
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText variant="body" className={`font-sans-bold text-[14.5px] ${primary ? 'text-white' : 'text-text'}`}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Beklemede (BO §1): `strip` bekleyen işte not + "Notu Değiştir" / "Devam Et" çizer, `button` açık işte "Beklemeye Al".
 * Ekran ikisini ayrı yere koyar. Yetki, tutuş, salt okunur ve arşiv kuralı diğer iş eylemleriyle aynı.
 */
export function HoldPanel({ order, part }: { order: Order; part: 'strip' | 'button' }) {
  const accountReadOnly = useAccountReadOnly();
  const blocked = useEditHolder(order.id) !== null;
  const customerArchived = useCustomerStore((state) =>
    state.customers.some((customer) => customer.id === order.customerId && customer.archivedAt !== null)
  );
  const holdOrder = useMeasurementStore((state) => state.holdOrder);
  const setHoldNote = useMeasurementStore((state) => state.setHoldNote);
  const resumeOrder = useMeasurementStore((state) => state.resumeOrder);
  // `null` = pencere kapalı; `editing` açılışta sabitlenir.
  const [form, setForm] = useState<{ editing: boolean; note: string } | null>(null);

  const held = isOrderOnHold(order);
  const canAct = !accountReadOnly && !blocked && canCompleteJob(order, customerArchived);
  if (part === 'strip' ? !held : held || !canAct) return null;

  function save() {
    if (form === null) return;
    const { editing, note } = form;
    if (editing) withOrderMessage(order.id, MESSAGES.holdNoteSaved, () => setHoldNote(order.id, note));
    else withOrderMessage(order.id, MESSAGES.orderHeld, () => holdOrder(order.id, new Date().toISOString(), note));
    setForm(null);
  }

  return (
    <>
      {part === 'strip' ? (
        <View className="flex-row flex-wrap items-center gap-3 border-b border-plise-fg bg-plise-bg px-5 py-2">
          <AppText variant="body" className="min-w-[60%] flex-1 font-sans-semibold text-[15px] text-plise-fg">
            {order.onHoldNote === null ? ON_HOLD_LABEL : `${ON_HOLD_LABEL}: ${order.onHoldNote}`}
          </AppText>
          {canAct && (
            <View className="flex-row flex-wrap gap-2">
              <StripButton label="Notu Değiştir" onPress={() => setForm({ editing: true, note: order.onHoldNote ?? '' })} />
              <StripButton label="Devam Et" primary onPress={() => withOrderMessage(order.id, MESSAGES.orderResumed, () => resumeOrder(order.id))} />
            </View>
          )}
        </View>
      ) : (
        <Pressable
          onPress={() => setForm({ editing: false, note: '' })}
          accessibilityRole="button"
          accessibilityLabel="Beklemeye Al"
          className="flex-grow items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-text-secondary">
            Beklemeye Al
          </AppText>
        </Pressable>
      )}

      <FormModal
        visible={form !== null}
        title={form?.editing === true ? 'Notu Değiştir' : 'Beklemeye Al'}
        saveLabel={form?.editing === true ? 'Kaydet' : 'Beklemeye Al'}
        onClose={() => setForm(null)}
        onSave={save}
        canSave
      >
        <View className="gap-1.5">
          <AppText variant="label">Not (isteğe bağlı)</AppText>
          <TextInput
            allowFontScaling={false}
            accessibilityLabel="Not (isteğe bağlı)"
            value={form?.note ?? ''}
            onChangeText={(note) => setForm((current) => (current === null ? null : { ...current, note }))}
            maxLength={HOLD_NOTE_MAX}
            {...placeholder(HOLD_NOTE_PLACEHOLDER)}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
            style={{ height: TOUCH.fieldHeight }}
          />
          <AppText variant="subtitle">Bekleyen iş teslim hatırlatmalarında ve teslim listelerinde görünmez.</AppText>
        </View>
      </FormModal>
    </>
  );
}
