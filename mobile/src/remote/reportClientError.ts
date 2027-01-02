import { getClient } from './client';
import { collectDeviceInfo } from './deviceInfo';

const reported = new Set<string>();

/** Takılan senkron yönetici kayıtlarına düşsün. Aynı hata uygulama açıkken bir kez gider; başarısızlığı sessizdir. */
export async function reportSyncError(message: string): Promise<void> {
  if (reported.has(message)) return;
  reported.add(message);
  try {
    const { error } = await getClient().rpc('report_client_error', {
      p_source: 'tablet',
      p_version: collectDeviceInfo().appVersion,
      p_kind: 'SyncError',
      p_message: message,
    });
    if (error) reported.delete(message);
  } catch {
    reported.delete(message); // sonraki turda yeniden denenir
  }
}
