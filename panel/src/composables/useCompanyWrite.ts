import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { buildPushPayloadFromRows, type LocalRowEntry } from '@shared/sync/pushPayload'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { useCancelledGuard } from '@/composables/useCancelledGuard'

/**
 * Firma verisine yazma (Web D2): yerel satır girdilerini `sync_push` yüküne çevirip gönderir, başarıdan sonra
 * şirket verisi sorgusunu tazeler (tazelenme bitince çözülür; çağıran güncel veriyi görür). Hata formun
 * içinde gösterilsin diye mutation hatayı tutar; girilenler kaybolmaz.
 */
export function useCompanyWrite() {
  const queryClient = useQueryClient()
  const assertNotCancelled = useCancelledGuard() // iptal sipariş yazma kapısı (Teslim Revize BE2)
  return useMutation({
    mutationFn: async (rows: readonly LocalRowEntry[]): Promise<void> => {
      assertNotCancelled(rows)
      const built = buildPushPayloadFromRows(rows)
      if (!built.ok) throw new ApiError('write_rejected', built.detail)
      await api.companyData.push(built.payload)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY }),
  })
}
