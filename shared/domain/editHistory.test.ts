import {
  HISTORY_LIMIT,
  canRedo,
  canUndo,
  clearRoomHistory,
  mapHistoryRooms,
  recordStep,
  redoStep,
  undoStep,
  type HistoryByRoom,
  type RoomHistorySnapshot,
} from './editHistory';
import type { Room } from './types';

const room = (id: string, name: string): Room => ({ id, sortIndex: 0, name, windows: [] });
const snap = (r: Room, selectedWindowId: string | null = null): RoomHistorySnapshot => ({ room: r, selectedWindowId });

// Web D7a: oda başına geçmiş (saf).
describe('editHistory', () => {
  it('adım kaydeder; geri al ve ileri al durumu taşır, seçili pencere geri gelir', () => {
    const a = room('r1', 'A');
    const b = room('r1', 'B');
    let history: HistoryByRoom = recordStep({}, 'r1', snap(a, 'w1'), b);
    expect(canUndo(history, 'r1')).toBe(true);
    expect(canRedo(history, 'r1')).toBe(false);

    const undone = undoStep(history, 'r1', snap(b, 'w2'));
    expect(undone?.restore.room).toBe(a);
    expect(undone?.restore.selectedWindowId).toBe('w1');
    history = undone!.history;
    expect(canUndo(history, 'r1')).toBe(false);
    expect(canRedo(history, 'r1')).toBe(true);

    const redone = redoStep(history, 'r1', snap(a, 'w1'));
    expect(redone?.restore.room).toBe(b);
    expect(redone?.restore.selectedWindowId).toBe('w2');
  });

  it('aynı oda referansı (değişiklik yok) geçmişe girmez', () => {
    const a = room('r1', 'A');
    const history = recordStep({}, 'r1', snap(a), a);
    expect(history).toEqual({});
    expect(canUndo(history, 'r1')).toBe(false);
  });

  it('yeni düzenleme future yığınını siler', () => {
    const a = room('r1', 'A');
    const b = room('r1', 'B');
    const c = room('r1', 'C');
    let history = recordStep({}, 'r1', snap(a), b);
    history = undoStep(history, 'r1', snap(b))!.history;
    expect(canRedo(history, 'r1')).toBe(true);
    history = recordStep(history, 'r1', snap(a), c);
    expect(canRedo(history, 'r1')).toBe(false);
  });

  it('sınır HISTORY_LIMIT (50): en eski adım düşer', () => {
    expect(HISTORY_LIMIT).toBe(50);
    let history: HistoryByRoom = {};
    let current = room('r1', 'n0');
    for (let i = 1; i <= HISTORY_LIMIT + 5; i += 1) {
      const next = room('r1', `n${i}`);
      history = recordStep(history, 'r1', snap(current), next);
      current = next;
    }
    expect(history.r1.past).toHaveLength(HISTORY_LIMIT);
    expect(history.r1.past[0].room.name).toBe('n5');
  });

  it('başka odanın yığınına dokunmaz ve odası olmayan geri al null döner', () => {
    const a1 = room('r1', 'A');
    const b1 = room('r1', 'B');
    const a2 = room('r2', 'X');
    const b2 = room('r2', 'Y');
    let history = recordStep({}, 'r1', snap(a1), b1);
    history = recordStep(history, 'r2', snap(a2), b2);
    const stepped = undoStep(history, 'r1', snap(b1))!;
    expect(stepped.history.r2).toBe(history.r2);
    expect(undoStep(history, 'r3', snap(a1))).toBeNull();
    expect(canUndo(history, null)).toBe(false);
  });

  it('clearRoomHistory yalnız o odanın geçmişini siler', () => {
    let history = recordStep({}, 'r1', snap(room('r1', 'A')), room('r1', 'B'));
    history = recordStep(history, 'r2', snap(room('r2', 'A')), room('r2', 'B'));
    const cleared = clearRoomHistory(history, 'r1');
    expect(cleared.r1).toBeUndefined();
    expect(cleared.r2).toBe(history.r2);
    expect(clearRoomHistory(cleared, 'r1')).toBe(cleared);
  });

  it('mapHistoryRooms geçmişteki tüm kayıtlara değişikliği uygular', () => {
    let history = recordStep({}, 'r1', snap(room('r1', 'A')), room('r1', 'B'));
    history = undoStep(history, 'r1', snap(room('r1', 'B')))!.history;
    history = recordStep(history, 'r1', snap(room('r1', 'A')), room('r1', 'C'));
    history = undoStep(history, 'r1', snap(room('r1', 'C')))!.history;
    const mapped = mapHistoryRooms(history, 'r1', (r) => ({ ...r, name: 'Salon' }));
    expect(mapped.r1.past.every((s) => s.room.name === 'Salon')).toBe(true);
    expect(mapped.r1.future.every((s) => s.room.name === 'Salon')).toBe(true);
    expect(mapHistoryRooms(history, 'yok', (r) => r)).toBe(history);
  });
});
