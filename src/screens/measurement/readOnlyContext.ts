import { createContext, useContext } from 'react';

/**
 * Ölçü ekranı salt okunur mu (Sipariş Kilit L2, contract L-e). Karar TEK yerde,
 * `MeasurementScreen`de seçili siparişin kilidinden türer ve bu bağlamla ağaca
 * bir kez verilir; bileşenler ekleme/silme/⋮/geri al düğmelerini gizlemek ve
 * ölçü kutularına dokunmayı etkisizleştirmek için buna bakar. Asıl koruma
 * store'dadır (L1); bu yalnız UI'nın "yazdım ama olmadı" yaşatmamasını sağlar.
 */
export const ReadOnlyContext = createContext(false);

export function useReadOnly(): boolean {
  return useContext(ReadOnlyContext);
}
