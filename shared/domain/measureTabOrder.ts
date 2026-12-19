import type { Room } from './types';

/** Ölçü tuvalinde bir ölçü hedefi (Web D5): bir parçanın genişliği ya da pencerenin sol/sağ yüksekliği. */
export type MeasureTarget =
  | { windowId: string; kind: 'width'; segmentId: string }
  | { windowId: string; kind: 'height'; side: 'left' | 'right' };

/**
 * Tab gezinme sırası: pencere içinde soldan sağa parçalar, sonra sol ve sağ yükseklik; son ölçüden sonra odanın
 * bir sonraki penceresi.
 */
export function measureTabOrder(room: Room): MeasureTarget[] {
  return room.windows.flatMap((win): MeasureTarget[] => [
    ...win.widthSegments.map((segment): MeasureTarget => ({ windowId: win.id, kind: 'width', segmentId: segment.id })),
    { windowId: win.id, kind: 'height', side: 'left' },
    { windowId: win.id, kind: 'height', side: 'right' },
  ]);
}

export function sameMeasureTarget(a: MeasureTarget | null, b: MeasureTarget | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.windowId !== b.windowId || a.kind !== b.kind) return false;
  if (a.kind === 'width' && b.kind === 'width') return a.segmentId === b.segmentId;
  if (a.kind === 'height' && b.kind === 'height') return a.side === b.side;
  return false;
}
