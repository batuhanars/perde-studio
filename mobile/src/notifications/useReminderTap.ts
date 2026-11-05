import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useMeasurementStore } from '../store/measurementStore';
import { loadNotifications } from './reminderScheduler';
import { reminderTapRoute } from './reminderTapTarget';

/**
 * Bildirime dokununca ilgili siparişin özetini açar (Teslim Revize AK). Soğuk açılışta (uygulama bildirimle
 * başladıysa) son yanıt okunur, sıcak açılışta dinleyici çalışır. `enabled` kalıcılık kapısı açıldıktan SONRA
 * `true` olur (sipariş listesi dolu) ve yönlendirici hazır olana kadar bekler. Hata uygulamayı düşürmez.
 */
export function useReminderTap(enabled: boolean): void {
  const router = useRouter();
  const navigationReady = useRootNavigationState()?.key != null;

  useEffect(() => {
    if (!enabled || !navigationReady) return;
    try {
      const notifications = loadNotifications();
      const handled = new Set<string>();
      const open = (response: import('expo-notifications').NotificationResponse) => {
        const key = `${response.notification.request.identifier}:${response.notification.date}`;
        if (handled.has(key)) return;
        handled.add(key);
        const route = reminderTapRoute(useMeasurementStore.getState().orders, response.notification.request.content.data);
        if (route !== null) router.push(route as never);
      };
      const last = notifications.getLastNotificationResponse();
      if (last !== null) {
        open(last);
        notifications.clearLastNotificationResponse();
      }
      const subscription = notifications.addNotificationResponseReceivedListener(open);
      return () => subscription.remove();
    } catch (error) {
      console.warn('Bildirim dokunması dinlenemedi', error);
    }
  }, [enabled, navigationReady, router]);
}
