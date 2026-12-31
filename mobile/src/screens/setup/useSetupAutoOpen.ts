import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { enteredFromNotification } from '../../notifications/notificationEntry';

/** Kurulum açılmadıysa yeniden deneme aralığı (ms). */
const SETUP_RETRY_MS = 500;

/**
 * İlk kurulumu yalnız açılış ekranı öne geldiğinde açar; bildirimle gelinen sayfa kesilmez.
 * Kökteki yönlendirme bitmeden açılan sayfa onun `replace`ine ezilir (bkz. `canOpenReminderRoute`): yol beklenir.
 */
export function useSetupAutoOpen(shouldOpen: boolean, homePath: '/today' | '/customers'): void {
  const router = useRouter();
  const pathname = usePathname();
  const openSetup = shouldOpen && !enteredFromNotification() && pathname === homePath;
  useFocusEffect(
    useCallback(() => {
      if (!openSetup) return;
      // Bildirime dokunuş açılışta bir tur sonra işlenir.
      const open = () => {
        if (!enteredFromNotification()) router.navigate('/setup' as never);
      };
      const timer = setTimeout(open, 0);
      // Açılınca ana ekran odağı bırakır ve deneme durur; `navigate` aynı sayfayı ikinci kez açmaz.
      const retry = setInterval(open, SETUP_RETRY_MS);
      return () => {
        clearTimeout(timer);
        clearInterval(retry);
      };
    }, [openSetup, router])
  );
}
