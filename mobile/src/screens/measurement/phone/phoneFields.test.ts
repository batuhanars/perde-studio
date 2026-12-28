import { createSegment, createWindow } from '@shared/domain/window';
import type { Window } from '@shared/domain/types';
import { configureIdGenerator } from '@shared/lib/id';

import { fieldKey, fieldValue, firstField, isFieldOf, nextEmptyField, segmentAfterDelete } from './phoneFields';

let counter = 0;
configureIdGenerator(() => `id-${++counter}`);

function windowWith(kinds: ('wall' | 'glass')[]): Window {
  return { ...createWindow([]), widthSegments: kinds.map((kind, index) => createSegment(kind, index)) };
}

/** İlk alandan başlayıp `nextEmptyField` ile yürünen sıra. */
function walk(win: Window): string[] {
  const order: string[] = [];
  for (let field = firstField(win); field !== null; field = nextEmptyField(win, field)) order.push(fieldKey(field));
  return order;
}

describe('telefon alan sırası', () => {
  it('parçasız pencere: sol, sağ yükseklik', () => {
    expect(walk(windowWith([]))).toEqual([expect.stringMatching(/left$/), expect.stringMatching(/right$/)]);
  });

  it('tek parça: parça, sol, sağ', () => {
    const win = windowWith(['glass']);
    expect(walk(win)).toEqual([`${win.id}:${win.widthSegments[0].id}`, `${win.id}:left`, `${win.id}:right`]);
  });

  it('çok parça: parçalar soldan sağa, sonra yükseklikler; son alandan sonra null', () => {
    const win = windowWith(['wall', 'glass', 'wall']);
    expect(walk(win)).toEqual([...win.widthSegments.map((s) => `${win.id}:${s.id}`), `${win.id}:left`, `${win.id}:right`]);
    expect(nextEmptyField(win, { windowId: win.id, kind: 'height', side: 'right' })).toBeNull();
  });

  it('dolu alanlar atlanır, sonrasında boş alan kalmazsa null', () => {
    const base = windowWith(['wall', 'glass', 'wall']);
    const [a, b, c] = base.widthSegments;
    const win = { ...base, widthSegments: [a, { ...b, width: 180 }, c], leftHeight: 240, rightHeight: 240 };
    expect(nextEmptyField(win, { windowId: win.id, kind: 'width', segmentId: a.id })).toEqual({ windowId: win.id, kind: 'width', segmentId: c.id });
    expect(nextEmptyField(win, { windowId: win.id, kind: 'width', segmentId: c.id })).toBeNull();
  });

  it('başka pencerenin ya da silinmiş parçanın alanı geçersiz', () => {
    const win = windowWith(['wall']);
    const gone = { windowId: win.id, kind: 'width' as const, segmentId: 'yok' };
    expect(isFieldOf(win, gone)).toBe(false);
    expect(isFieldOf(win, { windowId: 'baska', kind: 'height', side: 'left' })).toBe(false);
    expect(nextEmptyField(win, gone)).toBeNull();
  });

  it('alanın saklı değeri: boş ölçü null', () => {
    const win = { ...windowWith(['wall']), leftHeight: 240 };
    expect(fieldValue(win, { windowId: win.id, kind: 'height', side: 'left' })).toBe(240);
    expect(fieldValue(win, { windowId: win.id, kind: 'width', segmentId: win.widthSegments[0].id })).toBeNull();
  });

  it('parça silinince öncekine, o yoksa sonrakine, hiç kalmazsa boşa geçilir', () => {
    const win = windowWith(['wall', 'glass', 'wall']);
    const [a, b, c] = win.widthSegments.map((s) => s.id);
    expect(segmentAfterDelete(win, c)).toBe(b);
    expect(segmentAfterDelete(win, a)).toBe(b);
    expect(segmentAfterDelete(windowWith(['wall']), 'yok')).toBeNull();
    const single = windowWith(['wall']);
    expect(segmentAfterDelete(single, single.widthSegments[0].id)).toBeNull();
  });
});
