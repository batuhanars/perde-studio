import { usePathname, useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { useMeasurementStore } from '../store/measurementStore';
import { loadNotifications } from './reminderScheduler';
import { canOpenReminderRoute, reminderTapRoute } from './reminderTapTarget';

/**
 * Bildirime dokununca ilgili siparişin özetini açar (Teslim Revize AK, AK5). Soğuk açılışta (uygulama bildirimle
 * başladıysa) son yanıt okunur ve temizlenir, sıcak açılışta dinleyici çalışır; ikisi de hedefi BEKLEYEN duruma yazar.
 * Hedef, yönlendirici hazır ve kök yönlendirme (`/` → `/customers`) bitince (`canOpenReminderRoute`) tek seferde
 * `push` edilir: altında müşteriler kalır. `enabled` kalıcılık kapısı açıldıktan SONRA `true` olur (sipariş listesi
 * dolu). Aynı bildirim iki kez işlenmez. Hata uygulamayı düşürmez.
 */
export function useReminderTap(enabled: boolean): void {
  const router = useRouter();
  const pathname = usePathname();
  const navigationReady = useRootNavigationState()?.key != null;
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    try {
      const notifications = loadNotifications();
      const handled = new Set<string>();
      const accept = (response: import('expo-notifications').NotificationResponse) => {
        const key = `${response.notification.request.identifier}:${response.notification.date}`;
        if (handled.has(key)) return;
        handled.add(key);
        const route = reminderTapRoute(useMeasurementStore.getState().orders, response.notification.request.content.data);
        if (route !== null) setPending(route);
      };
      const last = notifications.getLastNotificationResponse();
      if (last !== null) {
        accept(last);
        notifications.clearLastNotificationResponse();
      }
      const subscription = notifications.addNotificationResponseReceivedListener(accept);
      return () => subscription.remove();
    } catch (error) {
      console.warn('Bildirim dokunması dinlenemedi', error);
    }
  }, [enabled]);

  useEffect(() => {
    if (!canOpenReminderRoute(pending, navigationReady, pathname)) return;
    setPending(null);
    router.push(pending as never);
  }, [pending, navigationReady, pathname, router]);
}
