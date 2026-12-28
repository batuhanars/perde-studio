import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { buildPushPayloadFromRows, type LocalRowEntry } from '@shared/sync/pushPayload'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { notifyError } from '@/lib/notify'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { useCancelledGuard } from '@/composables/useCancelledGuard'

/**
 * Firma verisine yazma (Web D2): yerel satır girdilerini `sync_push` yüküne çevirip gönderir, başarıdan sonra
 * şirket verisi sorgusunu tazeler (tazelenme bitince çözülür; çağıran güncel veriyi görür). Hata her
 * zaman bildirimle söylenir; formun içinde de gösterilsin diye mutation hatayı tutar, girilenler kaybolmaz.
 */
export function useCompanyWrite() {
  const queryClient = useQueryClient()
  const { writeErrorText } = useWriteError()
  const assertNotCancelled = useCancelledGuard() // iptal sipariş yazma kapısı (Teslim Revize BE2)
  return useMutation({
    // Varsayılan, internet yokken yazmayı bekletir ve bağlantı gelince (vazgeçilmiş olsa bile) gönderirdi; hemen söylenir.
    networkMode: 'always',
    mutationFn: async (rows: readonly LocalRowEntry[]): Promise<void> => {
      if (!navigator.onLine) throw new ApiError('network')
      assertNotCancelled(rows)
      const built = buildPushPayloadFromRows(rows)
      if (!built.ok) throw new ApiError('write_rejected', built.detail)
      await api.companyData.push(built.payload)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY }),
    onError: (error) => notifyError(writeErrorText(error)),
  })
}
