import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { formatBackupDate } from '@shared/domain/backup';
import { inspectBackup, restoreFromFile, writeLastBackupAt } from '../../persistence/backup';
import { discardBackupFile, discardCandidate, pickBackupCandidate, shareBackup } from '../../persistence/backupFiles';
import { openDbFile } from '../../persistence/expoDb';
import { getAppDb, reloadFromDb } from '../../persistence/startPersistence';
import { useBackupStore } from '../../store/backupStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { isReadOnlyMode } from '../../store/writeGate';

/**
 * Yedek Al / Geri Yükle akışları (F1-11 contract §5). Alert metinleri ve sıra
 * burada; ekran component'leri yalnız çağırır. Akışlar hook'tan ayrı saf async
 * fonksiyonlar: React'siz test edilir.
 */

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** `Alert`i söz olarak sarar; seçilen düğmenin `value`su döner. */
export function ask<T>(title: string, message: string | undefined, buttons: { text: string; value: T; style?: 'cancel' | 'destructive' }[]): Promise<T> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      buttons.map((button) => ({ text: button.text, style: button.style, onPress: () => resolve(button.value) })),
      { cancelable: false },
    );
  });
}

/** §5a. */
export async function runTakeBackup(now: Date = new Date()): Promise<void> {
  try {
    const db = getAppDb();
    await shareBackup(db, now);
    const saved = await ask('Yedek dosyası kaydedildi mi?', "Dosyayı Drive'a ya da bilgisayara kaydettiysen Evet'e dokun. Drive'a yüklediysen önce dosyayı Drive'da gör: internet yoksa yükleme bekler, yedek henüz tabletin dışında değildir.", [
      { text: 'Hayır', value: false },
      { text: 'Evet', value: true },
    ]);
    if (saved) {
      const at = now.toISOString();
      writeLastBackupAt(db, at);
      useBackupStore.getState().setLastBackupAt(at);
    }
  } catch (error) {
    Alert.alert('Yedek alınamadı.', errorMessage(error));
  } finally {
    discardBackupFile();
  }
}

/** §5c. `onRestored`: panel kapanır ve müşteri listesine dönülür (çağıranın işi). */
export async function runRestoreBackup(onRestored: () => void): Promise<void> {
  if (isReadOnlyMode()) return; // salt okunur: Geri Yükle de bir yazma eylemi (W5b); Yedek Al açık kalır
  try {
    const candidate = await pickBackupCandidate();
    if (candidate === null) return;

    const candidateDb = openDbFile(candidate.directory, candidate.name);
    let inspection;
    try {
      inspection = inspectBackup(candidateDb);
    } finally {
      candidateDb.close();
    }

    if (!inspection.ok) {
      const messages = {
        'not-backup': 'Bu dosya bir Perde yedeği değil.',
        corrupt: 'Yedek dosyası bozuk, açılamadı.',
        'newer-version': 'Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulama güncellenmeli.',
      } as const;
      Alert.alert(messages[inspection.reason]);
      return;
    }

    const customerCount = useCustomerStore.getState().customers.length;
    const orderCount = useMeasurementStore.getState().orders.length;
    const current = customerCount === 0 && orderCount === 0 ? 'kayıt yok' : `${customerCount} müşteri, ${orderCount} sipariş`;
    const confirmed = await ask(
      'Yedekten geri yüklensin mi?',
      `Yedek tarihi: ${formatBackupDate(inspection.snapshotAt)}\n` +
        `Yedekte: ${inspection.customerCount} müşteri, ${inspection.orderCount} sipariş\n` +
        `Tablette şu an: ${current}\n\n` +
        'Tabletteki bütün kayıtlar bu yedektekilerle değiştirilir. Yedekten sonra girilen kayıtlar silinir.',
      [
        { text: 'Vazgeç', value: false, style: 'cancel' },
        { text: 'Geri Yükle', value: true, style: 'destructive' },
      ],
    );
    if (!confirmed) return;

    try {
      restoreFromFile(getAppDb(), candidate.path, inspection.snapshotAt);
    } catch (error) {
      Alert.alert('Geri yüklenemedi.', `Tabletteki kayıtlar değişmedi.\n${errorMessage(error)}`);
      return;
    }

    reloadFromDb();
    useBackupStore.getState().setLastBackupAt(inspection.snapshotAt);
    onRestored();
    Alert.alert('Yedek geri yüklendi.');
  } catch (error) {
    Alert.alert('Geri yüklenemedi.', errorMessage(error));
  } finally {
    discardCandidate();
  }
}

export type BackupBusy = 'backup' | 'restore' | null;

/** Ekranların kullandığı yüz. `onRestored`: panel kapatma (varsa). */
export function useBackupActions(onRestored?: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState<BackupBusy>(null);
  const running = useRef(false);

  async function run(kind: Exclude<BackupBusy, null>, work: () => Promise<void>) {
    if (running.current) return; // çift dokunuşla iki işlem başlamaz (§6b/5)
    running.current = true;
    setBusy(kind);
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return {
    busy,
    takeBackup: () => run('backup', () => runTakeBackup()),
    restoreBackup: () =>
      run('restore', () =>
        runRestoreBackup(() => {
          onRestored?.();
          // Açık kalan müşteri detayı artık var olmayan kaydı göstermesin (Y3).
          if (router.canDismiss()) router.dismissAll();
          router.replace('/customers');
        }),
      ),
  };
}
