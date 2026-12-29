import { useEffect, useState } from 'react';

import { isValidReminderDays } from '@shared/domain/deliveryReminders';
import { reminderPermissionGranted, requestReminderPermission, syncReminders } from '../../notifications/reminderScheduler';
import { useCatalogStore } from '../../store/catalogStore';

/**
 * Teslim hatırlatmasının gün sayısı (Teslim Revize AK): boşken bildirim kurulmaz, `0` geçerli. Geçersiz değer
 * kaydedilmez; değer ilk girilince bildirim izni istenir.
 */
export function useReminderDays() {
  const days = useCatalogStore((state) => state.settings.deliveryReminderDays);
  const setDeliveryReminderDays = useCatalogStore((state) => state.setDeliveryReminderDays);
  const [denied, setDenied] = useState(false);
  const [invalid, setInvalid] = useState(false);

  // Ayar doluyken izin sonradan kapatılmış olabilir: açılışta bir kez bakılır (izin istenmez).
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

  return { days, denied, invalid, save };
}
