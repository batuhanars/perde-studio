import { ShareUnavailableError } from '../../documents/exportDocument';

/** Dışa aktarım hatasında kullanıcıya gösterilen ikinci satır (teknik hata metni gösterilmez, Revize AA/10). */
export const EXPORT_FAILURE_RETRY = 'Lütfen tekrar deneyin.';

export interface ExportFailureAlert {
  title: string;
  message?: string;
}

/**
 * Hata uyarısının metni, tek yerde. Paylaşım uyarısı (`ShareUnavailableError`) kendi mesajıyla; diğer hatalarda
 * "Belge hazırlanamadı" + "Lütfen tekrar deneyin." — `error.message` kullanıcıya gösterilmez, günlüğe yazılır (çağıran).
 */
export function exportFailureAlert(error: unknown): ExportFailureAlert {
  if (error instanceof ShareUnavailableError) return { title: error.message };
  return { title: 'Belge hazırlanamadı', message: EXPORT_FAILURE_RETRY };
}
