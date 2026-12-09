import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import { backupFileName } from '@shared/domain/backup';
import { writeBackupFile } from './backup';
import type { Db } from '@shared/persistence/db';

/**
 * Yedeğin platform katmanı (F1-11 contract Y8): `expo-file-system`,
 * `expo-sharing` ve `expo-document-picker`i import eden TEK dosya. Canlı
 * veritabanı dosyasına (`perde.db`, `-wal`, `-shm`) burada ASLA dokunulmaz (Y1);
 * yalnız `VACUUM INTO` ile üretilen kopya ve seçilen aday dosya.
 * `file://` URI → SQLite'ın beklediği düz yol çevirisi de yalnız burada.
 */

/** Seçilen aday önbellekte hep bu adla durur (aynı anda tek aday). */
const CANDIDATE_NAME = 'restore-candidate.db';

function toPlainPath(uri: string): string {
  return decodeURI(uri.replace(/^file:\/\//, ''));
}

function cacheDirectoryPath(): string {
  return toPlainPath(Paths.cache.uri).replace(/\/+$/, '');
}

function removeIfExists(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Geçici dosya temizliği başarısızsa işlem sonucu değişmez.
  }
}

/** Son üretilen yedek dosyası; teyitten sonra `discardBackupFile` siler (§5a/5). */
let lastBackupFile: File | null = null;

/** Önbellekteki yedek dosyasını siler (teyit sonrası, hata yolunda da). */
export function discardBackupFile(): void {
  if (lastBackupFile !== null) removeIfExists(lastBackupFile);
  lastBackupFile = null;
}

/** Yedek dosyasını önbellekte üretir, paylaşım sayfasını açar, kapanınca döner. */
export async function shareBackup(db: Db, now: Date): Promise<void> {
  discardBackupFile();
  const file = new File(Paths.cache, backupFileName(now));
  removeIfExists(file); // VACUUM INTO hedef varsa hata verir (Y1)
  lastBackupFile = file;
  try {
    writeBackupFile(db, toPlainPath(file.uri), now.toISOString());
    await shareAsync(file.uri, {
      mimeType: 'application/octet-stream',
      UTI: 'public.database',
      dialogTitle: 'Yedeği kaydet',
    });
  } catch (error) {
    discardBackupFile();
    throw error;
  }
}

function candidateFile(): File {
  return new File(Paths.cache, CANDIDATE_NAME);
}

/**
 * Dosya seçici. Vazgeçilirse `null`. Seçilen dosya önbellekte sabit bir ada
 * kopyalanmış olarak döner; seçicinin kendi geçici kopyası silinir.
 */
export async function pickBackupCandidate(): Promise<{ directory: string; name: string; path: string } | null> {
  const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (result.canceled || result.assets.length === 0) return null;

  const picked = new File(result.assets[0].uri);
  const target = candidateFile();
  removeIfExists(target);
  picked.copy(target);
  if (picked.uri !== target.uri) removeIfExists(picked);

  const directory = cacheDirectoryPath();
  return { directory, name: CANDIDATE_NAME, path: `${directory}/${CANDIDATE_NAME}` };
}

/** Aday dosyayı (ve SQLite'ın yanına bırakabileceği günlük dosyalarını) siler. */
export function discardCandidate(): void {
  const target = candidateFile();
  removeIfExists(target);
  for (const suffix of ['-journal', '-wal', '-shm']) {
    removeIfExists(new File(Paths.cache, `${CANDIDATE_NAME}${suffix}`));
  }
}

