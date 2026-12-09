import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { NumericKeypad } from '../../components/shared/NumericKeypad';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { isValidReminderDays } from '@shared/domain/deliveryReminders';
import { reminderPermissionGranted, requestReminderPermission, syncReminders } from '../../notifications/reminderScheduler';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { RuleField } from './QuantityRulesCard';

const FIELD_LABEL = 'Teslim tarihinden kaç gün önce bildirim gelsin?';
export const PERMISSION_DENIED_TEXT = 'Bildirim izni kapalı. Tablet ayarlarından açabilirsiniz.';
export const INVALID_DAYS_TEXT = 'Gün sayısı tam sayı olmalı (0 ya da daha büyük).';

/**
 * "Bildirimler" kartı (Teslim Revize AK): teslim tarihi yaklaşınca perdecinin kendisine gelen bildirimin kaç gün
 * önce geleceği. Perdecinin ayarı, başta boş: boşken bildirim kurulmaz. "Sil" alanı boşaltır, `0` yapmaz; `0` geçerli
 * (teslim günü). Tam sayı ve `>= 0` değilse kaydedilmez. Değer ilk girilince bildirim izni istenir; reddedilirse
 * uyarı + `Ayarları Aç`. Saat sabit 09.00.
 */
export function NotificationsCard() {
  const days = useCatalogStore((state) => state.settings.deliveryReminderDays);
  const setDeliveryReminderDays = useCatalogStore((state) => state.setDeliveryReminderDays);
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);
  const [denied, setDenied] = useState(false);
  const [invalid, setInvalid] = useState(false);

  // Ayar doluyken izin sonradan kapatılmış olabilir: kart açılınca bir kez bakılır (izin istenmez).
  useEffect(() => {
    if (days === null) {
      setDenied(false);
      return;
    }
    let cancelled = false;
    void reminderPermissionGranted().then((granted) => {
      if (!cancelled) setDenied(!granted);
    });
    return () => {
      cancelled = true;
    };
  }, [days]);

  async function save(value: number | null) {
    if (value !== null && !isValidReminderDays(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDeliveryReminderDays(value);
    if (value === null) {
      setDenied(false);
      void syncReminders();
      return;
    }
    const granted = await requestReminderPermission();
    setDenied(!granted);
    void syncReminders();
  }

  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Bildirimler
      </AppText>

      <RuleField label={FIELD_LABEL} unitSuffix="gün" value={days} onOpen={setKeypadRect} />

      <AppText variant="subtitle" className="text-[13.5px]">
        {days === null ? 'Boş bırakılırsa bildirim gelmez.' : "Bildirim saat 09.00'da gelir."}
      </AppText>

      {invalid && (
        <AppText variant="body" className="font-sans-semibold text-[14px] text-eksik-dark">
          {INVALID_DAYS_TEXT}
        </AppText>
      )}

      {denied && (
        <View className="flex-row items-center gap-3 rounded-xl border border-eksik-border bg-eksik-bg-alt px-4 py-2.5">
          <AppText variant="body" className="min-w-0 flex-1 font-sans-semibold text-[14.5px] text-eksik-dark">
            {PERMISSION_DENIED_TEXT}
          </AppText>
          <Pressable
            onPress={() => void Linking.openSettings()}
            accessibilityLabel="Ayarları Aç"
            className="items-center justify-center rounded-[10px] border border-eksik-border bg-white px-4"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[14.5px] text-eksik-dark">
              Ayarları Aç
            </AppText>
          </Pressable>
        </View>
      )}

      {keypadRect !== null && (
        <NumericKeypad
          fieldLabel={FIELD_LABEL}
          currentValue={days}
          fieldRect={keypadRect}
          onSubmit={(value) => void save(value)}
          onClose={() => setKeypadRect(null)}
          unitSuffix="gün"
        />
      )}
    </View>
  );
}
