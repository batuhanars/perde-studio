import { useState } from 'react';
import { Linking, View } from 'react-native';

import { isValidReminderDays } from '@shared/domain/deliveryReminders';
import { parseNum } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { INVALID_DAYS_TEXT, PERMISSION_DENIED_TEXT } from '../../settings/NotificationsCard';
import { useReminderDays } from '../../settings/useReminderDays';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { CardTitle } from './CardTitle';

/** Teslim hatırlatmasının gün sayısı; boş kaydedilirse bildirim gelmez. */
export function AccountReminder() {
  const { days, denied, invalid, save } = useReminderDays();
  const readOnly = useAccountReadOnly();
  const stored = days === null ? '' : String(days);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? stored;

  function submit() {
    // Yazılmış ama sayı olmayan metin ayarı boşaltmasın: geçersiz sayılır.
    const value = text.trim() === '' ? null : (parseNum(text) ?? Number.NaN);
    void save(value);
    if (value === null || isValidReminderDays(value)) setDraft(null); // geçersiz metin düzeltilsin diye kalır
  }

  return (
    <View className="gap-2 rounded-[14px] border border-line-softer bg-white p-4">
      <CardTitle icon="reminder">Teslim hatırlatması</CardTitle>
      <PhoneTextField label="Kaç gün önce bildirim gelsin?" value={text} onChangeText={setDraft} keyboardType="number-pad" editable={!readOnly} />
      <AppText variant="subtitle">{days === null ? 'Boş bırakılırsa bildirim gelmez.' : "Bildirim saat 09.00'da gelir."}</AppText>
      {invalid && <AppText className="font-sans-semibold text-[14px] text-eksik-dark">{INVALID_DAYS_TEXT}</AppText>}
      {!readOnly && text !== stored && <PhoneButton label="Kaydet" onPress={submit} />}
      {denied && (
        <>
          <AppText className="font-sans-semibold text-[14px] text-eksik-dark">{PERMISSION_DENIED_TEXT}</AppText>
          <PhoneButton label="Ayarları Aç" tone="outline" onPress={() => void Linking.openSettings()} />
        </>
      )}
    </View>
  );
}
