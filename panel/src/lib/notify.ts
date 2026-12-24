import { toast } from 'vue-sonner'

/** Hata metni başarı iletisinden uzun kalır: okunup ne yapılacağına karar verilir. */
const ERROR_MS = 8000
/** Tek kimlik: aynı hatayı iki katman bildirirse (yazma + sayfa) ekranda tek ileti kalır. */
const ERROR_ID = 'write-error'

/** İşlem sonucu: her ekleme, düzenleme ve silme bununla bildirilir. */
export function notifySuccess(message: string): void {
  toast.dismiss(ERROR_ID)
  toast.success(message)
}

export function notifyError(message: string): void {
  toast.error(message, { id: ERROR_ID, duration: ERROR_MS })
}
