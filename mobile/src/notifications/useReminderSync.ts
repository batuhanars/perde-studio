import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onReloadedFromDb } from '../persistence/startPersistence';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { syncReminders } from './reminderScheduler';

/** Store değişiminden sonra yeniden kurma gecikmesi (art arda yazımları tek kuruluma indirir). */
export const REMINDER_SYNC_DELAY_MS = 1000;

/**
 * Teslim bildirimlerinin tetikleri (Teslim Revize AK): kalıcılık açıldıktan sonra, yedekten geri yüklemeden sonra,
 * uygulama öne gelince ve ilgili veri değişince (1 sn gecikmeli). Yalnız bildirimi etkileyen veri izlenir (siparişler,
 * müşteriler, gün ayarı); ölçü ekranındaki seçim gibi arayüz durumları kurulum başlatmaz. Listenin imzası aynıysa
 * `syncReminders` zaten bir şey yapmaz.
 */
export function useReminderSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    void syncReminders();

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncReminders();
    });
    const offReload = onReloadedFromDb(() => void syncReminders());

    const read = () =>
      [useMeasurementStore.getState().orders, useCustomerStore.getState().customers, useCatalogStore.getState().settings.deliveryReminderDays] as const;
    let previous = read();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      const next = read();
      if (next[0] === previous[0] && next[1] === previous[1] && next[2] === previous[2]) return;
      previous = next;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void syncReminders();
      }, REMINDER_SYNC_DELAY_MS);
    };
    const unsubscribes = [useMeasurementStore.subscribe(onChange), useCustomerStore.subscribe(onChange), useCatalogStore.subscribe(onChange)];

    return () => {
      appState.remove();
      offReload();
      for (const unsubscribe of unsubscribes) unsubscribe();
      if (timer !== null) clearTimeout(timer);
    };
  }, [enabled]);
}
