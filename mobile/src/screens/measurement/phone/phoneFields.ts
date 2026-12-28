import { segmentLabel } from '@shared/domain/measurement';
import { type MeasureTarget, measureTabOrder, sameMeasureTarget } from '@shared/domain/measureTabOrder';
import type { Measurement, Window } from '@shared/domain/types';

/** Telefonda ölçü alanı; sıra `measureTabOrder`den, TEK pencere içinde (son alandan sonra başka pencereye geçilmez). */
function fieldsOf(win: Window): MeasureTarget[] {
  return measureTabOrder({ id: '', name: '', sortIndex: 0, windows: [win] });
}

export function firstField(win: Window): MeasureTarget | null {
  return fieldsOf(win)[0] ?? null;
}

export function isFieldOf(win: Window, field: MeasureTarget): boolean {
  return fieldsOf(win).some((candidate) => sameMeasureTarget(candidate, field));
}

/** Sıradaki BOŞ alan, dolu olanlar atlanır; sonrasında boş alan yoksa ya da alan bu pencerede değilse `null`. */
export function nextEmptyField(win: Window, current: MeasureTarget): MeasureTarget | null {
  const fields = fieldsOf(win);
  const index = fields.findIndex((candidate) => sameMeasureTarget(candidate, current));
  if (index < 0) return null;
  return fields.slice(index + 1).find((candidate) => fieldValue(win, candidate) === null) ?? null;
}

export function fieldKey(field: MeasureTarget): string {
  return `${field.windowId}:${field.kind === 'width' ? field.segmentId : field.side}`;
}

export function fieldValue(win: Window, field: MeasureTarget): Measurement {
  if (field.kind === 'height') return field.side === 'left' ? win.leftHeight : win.rightHeight;
  return win.widthSegments.find((segment) => segment.id === field.segmentId)?.width ?? null;
}

export function fieldLabel(win: Window, field: MeasureTarget): string {
  if (field.kind === 'height') return field.side === 'left' ? 'Sol Yükseklik' : 'Sağ Yükseklik';
  const segment = win.widthSegments.find((candidate) => candidate.id === field.segmentId);
  return segment === undefined ? '' : segmentLabel(segment);
}

/** Parça silinince seçilecek komşu: öncekisi, o yoksa sonraki; hiç parça kalmazsa `null`. */
export function segmentAfterDelete(win: Window, segmentId: string): string | null {
  const index = win.widthSegments.findIndex((segment) => segment.id === segmentId);
  if (index < 0) return null;
  return (win.widthSegments[index - 1] ?? win.widthSegments[index + 1])?.id ?? null;
}
