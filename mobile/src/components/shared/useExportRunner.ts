import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { ShareUnavailableError } from '../../documents/exportDocument';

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
      if (error instanceof ShareUnavailableError) Alert.alert(error.message);
      else Alert.alert('Belge hazırlanamadı', error instanceof Error ? error.message : String(error));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}
