import { formatMeasurement, segmentLabel } from '@shared/domain/measurement';
import type { QuickField } from '@shared/domain/quickMeasure';
import type { Window } from '@shared/domain/types';

/** Tuş takımının açık olduğu yer. */
export interface ActiveField {
  windowId: string;
  field: QuickField;
}

export function fieldValue(win: Window, field: QuickField): number | null {
  if (field.kind === 'done') return null;
  if (field.kind === 'height') return field.side === 'left' ? win.leftHeight : win.rightHeight;
  return win.widthSegments.find((segment) => segment.id === field.segmentId)?.width ?? null;
}

/** Kayıtlı değer, tuş takımında düzenlenebilir metin olarak (boş alan boş metin). */
export function fieldText(win: Window, field: QuickField): string {
  const value = fieldValue(win, field);
  return value === null ? '' : formatMeasurement(value);
}

/** "Salon, Pencere 2: Cam". */
export function fieldTitle(roomName: string, windowNumber: number, win: Window, field: QuickField): string {
  const place = `${roomName}, Pencere ${windowNumber}`;
  if (field.kind === 'done') return `${place}: Ürün`;
  if (field.kind === 'height') return `${place}: ${field.side === 'left' ? 'Sol yükseklik' : 'Sağ yükseklik'}`;
  const segment = win.widthSegments.find((candidate) => candidate.id === field.segmentId);
  return segment === undefined ? place : `${place}: ${segmentLabel(segment)}`;
}
