import { activeFabrics, type Fabric, type PleatType, type ProductVariant, isPaidVariant } from '@shared/domain/catalog';
import { formatMeasurement } from '@shared/domain/measurement';
import type { PushRecord } from '../../../notifications/pushState';

/** Ayarlar satırlarının sağdaki kısa özetleri (saf, testli). */

export function catalogRowValue(fabrics: readonly Fabric[]): string {
  const count = activeFabrics(fabrics).length;
  return count === 0 ? 'Boş' : `${count} ürün`;
}

/** Pile, Pay ve Türler: pile türü yoksa ya da pay girilmemişse "Eksik" (`0` pay girilmiş sayılır). */
export function priceRowValue(pleatTypes: readonly PleatType[], allowanceCm: number | null): string | null {
  return pleatTypes.some((pleat) => pleat.archivedAt === null) && allowanceCm !== null ? null : 'Eksik';
}

export function notificationsRowValue(choice: PushRecord['choice'], permission: string | null): string {
  if (choice !== 'on') return 'Kapalı';
  return permission === 'denied' ? 'İzin kapalı' : 'Açık';
}

export function pinRowValue(status: string): string | null {
  if (status === 'on') return 'Açık';
  return status === 'off' ? 'Kapalı' : null;
}

export function allowanceRowValue(cm: number | null): string {
  return cm === null ? 'Girilmedi' : `${formatMeasurement(cm)} cm`;
}

/** Perde türleri: jaluzi türleri ve tutarı girilmiş plise türleri. */
export function variantsRowValue(variants: readonly ProductVariant[]): string | null {
  const count = variants.filter(
    (variant) => variant.archivedAt === null && (variant.productType === 'jaluzi' || (variant.productType === 'plise' && isPaidVariant(variant)))
  ).length;
  return count === 0 ? null : `${count} tür`;
}
