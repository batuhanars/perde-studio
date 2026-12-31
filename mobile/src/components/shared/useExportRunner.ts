import { useRef, useState } from 'react';

import { AppAlert } from '../../store/alertStore';
import { exportFailureAlert } from './exportFailure';

/**
 * Belge dışa aktarımını çalıştırır (PDF Belge B-c): aynı anda tek iş (çift
 * üretim yok), hata metinleri tek yerde ("Bu cihazda paylaşım kullanılamıyor."
 * / "Belge hazırlanamadı"). Teklif/föy düğmeleri ile sözleşme paneli aynı
 * davranışı paylaşır.
 */
export function useExportRunner() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      // Teknik ayrıntı kullanıcıya gösterilmez, günlüğe yazılır (Revize AA/10).
      console.warn('Belge dışa aktarımı başarısız', error);
      const alert = exportFailureAlert(error);
      AppAlert.alert(alert.title, alert.message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}
