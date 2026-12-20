import { newOrder, type Order } from '../domain/order';
import { createWriteQueue } from './writeQueue';
import type { LocalRowEntry } from './pushPayload';
import { setWindowHeightInRooms } from '../domain/windowEdits';
import { withUpdatedRooms } from '../domain/roomTree';
import { createWindow } from '../domain/window';

// Web D4a3: tek sıra yazma kuyruğu (saf).

function orderWithWindow(): { order: Order; windowId: string } {
  const base = newOrder({ id: 'order-1', customerId: 'customer-1', number: 1, orderDate: '2026-12-19' });
  const win = createWindow([]);
  const room = { id: 'room-1', sortIndex: 0, name: 'Oda 1', windows: [win] };
  return { order: { ...base, rooms: [room] }, windowId: win.id };
}

const setHeight = (order: Order, windowId: string, height: number | null): Order =>
  withUpdatedRooms(order, (rooms) => setWindowHeightInRooms(rooms, windowId, 'left', height));

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('createWriteQueue', () => {
  it('değişiklik yoksa yazmaz', async () => {
    const { order } = orderWithWindow();
    const write = jest.fn(async () => undefined);
    const queue = createWriteQueue(order, write);
    expect(await queue.flush()).toBe(true);
    expect(write).not.toHaveBeenCalled();
    expect(queue.state()).toMatchObject({ status: 'idle', dirty: false });
  });

  it('düzenleme farkı yazar, başarıda lastSaved taslak olur ve durum saved', async () => {
    const { order, windowId } = orderWithWindow();
    const calls: LocalRowEntry[][] = [];
    const queue = createWriteQueue(order, async (rows) => void calls.push(rows));
    const edited = setHeight(order, windowId, 210);
    queue.edit(edited);
    await queue.flush();
    expect(calls).toHaveLength(1);
    expect(calls[0].map((row) => row.table)).toEqual(['windows']);
    expect(queue.lastSaved).toBe(edited);
    expect(queue.state()).toMatchObject({ status: 'saved', dirty: false });
  });

  it('uçuşta yazma varken gelen değişiklikler tek seferde yeni farkla gider', async () => {
    const { order, windowId } = orderWithWindow();
    const gates = [deferred(), deferred()];
    const sent: LocalRowEntry[][] = [];
    let call = 0;
    const queue = createWriteQueue(order, async (rows) => {
      sent.push(rows);
      await gates[call++].promise;
    });

    queue.edit(setHeight(order, windowId, 100));
    expect(queue.state().status).toBe('saving');
    const second = setHeight(queue.draft, windowId, 150);
    const third = setHeight(second, windowId, 200);
    queue.edit(second);
    queue.edit(third);
    expect(sent).toHaveLength(1); // ikinci yazma başlamadı
    gates[0].resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(sent).toHaveLength(2); // iki ara düzenleme TEK yazmada
    gates[1].resolve();
    expect(await queue.flush()).toBe(true);
    expect(queue.lastSaved).toBe(third);
    expect(sent).toHaveLength(2);
  });

  it('hata: durum failed, taslak korunur, yeni düzenleme kendiliğinden yazılmaz; retry hepsini yazar', async () => {
    const { order, windowId } = orderWithWindow();
    let fail = true;
    const write = jest.fn(async () => {
      if (fail) throw new Error('ağ yok');
    });
    const queue = createWriteQueue(order, write);
    queue.edit(setHeight(order, windowId, 100));
    expect(await queue.flush()).toBe(false);
    expect(queue.state()).toMatchObject({ status: 'failed', dirty: true });
    expect((queue.state().error as Error).message).toBe('ağ yok');
    const calls = write.mock.calls.length;
    const next = setHeight(queue.draft, windowId, 150);
    queue.edit(next); // taslağa eklenir
    await Promise.resolve();
    expect(write.mock.calls.length).toBe(calls); // yazılmadı
    expect(queue.draft).toBe(next);
    fail = false;
    expect(await queue.retry()).toBe(true);
    expect(queue.lastSaved).toBe(next);
    expect(queue.state()).toMatchObject({ status: 'saved', dirty: false });
  });

  it('durum değişimlerini bildirir: saving, saved', async () => {
    const { order, windowId } = orderWithWindow();
    const seen: string[] = [];
    const queue = createWriteQueue(order, async () => undefined, (state) => seen.push(state.status));
    queue.edit(setHeight(order, windowId, 100));
    await queue.flush();
    expect(seen).toContain('saving');
    expect(seen[seen.length - 1]).toBe('saved');
  });

  it('aynı taslak tekrar verilirse işlem yok; eski değere dönen düzenleme fark üretmez', async () => {
    const { order, windowId } = orderWithWindow();
    const write = jest.fn(async () => undefined);
    const queue = createWriteQueue(order, write);
    queue.edit(order);
    await queue.flush();
    expect(write).not.toHaveBeenCalled();
    queue.edit(setHeight(order, windowId, 100));
    await queue.flush();
    queue.edit(setHeight(queue.draft, windowId, null));
    await queue.flush();
    expect(write).toHaveBeenCalledTimes(2); // değer ve geri alma
  });

  describe('el modu (autoWrite: false)', () => {
    const manual = (order: Order, write: (rows: LocalRowEntry[]) => Promise<void>) =>
      createWriteQueue(order, write, () => undefined, { autoWrite: false });

    it('düzenleme yazmaz, taslakta kirli kalır; save yazar', async () => {
      const { order, windowId } = orderWithWindow();
      const write = jest.fn(async () => undefined);
      const queue = manual(order, write);
      const edited = setHeight(order, windowId, 210);
      queue.edit(edited);
      await Promise.resolve();
      expect(write).not.toHaveBeenCalled();
      expect(queue.state().dirty).toBe(true);
      expect(await queue.save()).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);
      expect(queue.lastSaved).toBe(edited);
      expect(queue.state()).toMatchObject({ status: 'saved', dirty: false });
    });

    it('hata taslağı korur; yeniden save aynı farkı yazar', async () => {
      const { order, windowId } = orderWithWindow();
      let fail = true;
      const write = jest.fn(async () => {
        if (fail) throw new Error('ağ yok');
      });
      const queue = manual(order, write);
      const edited = setHeight(order, windowId, 210);
      queue.edit(edited);
      expect(await queue.save()).toBe(false);
      expect(queue.state()).toMatchObject({ status: 'failed', dirty: true });
      expect(queue.draft).toBe(edited);
      fail = false;
      expect(await queue.save()).toBe(true);
      expect(queue.state()).toMatchObject({ status: 'saved', dirty: false });
    });

    it('save(hedef) yalnız hedefteki farkı yazar; hedef dışı düzenleme kirli kalır', async () => {
      const { order, windowId } = orderWithWindow();
      const calls: LocalRowEntry[][] = [];
      const queue = manual(order, async (rows) => void calls.push(rows));
      const first = setHeight(order, windowId, 100);
      queue.edit(first);
      const second = setHeight(first, windowId, 150);
      queue.edit(second);
      await queue.save(first);
      expect(queue.lastSaved).toBe(first);
      expect(queue.state().dirty).toBe(true);
      expect(calls).toHaveLength(1);
    });

    it('commit: fark yalnız lastSaved üzerinden yazılır, taslaktaki kaydedilmemiş düzenleme korunur', async () => {
      const { order, windowId } = orderWithWindow();
      const calls: LocalRowEntry[][] = [];
      const queue = manual(order, async (rows) => void calls.push(rows));
      queue.edit(setHeight(order, windowId, 100)); // kaydedilmemiş
      const rename = (o: Order): Order => ({
        ...o,
        rooms: o.rooms.map((room) => ({ ...room, name: 'Salon' })),
      });
      expect(await queue.commit(rename)).toBe(true);
      expect(calls).toHaveLength(1);
      expect(calls[0].map((row) => row.table)).toEqual(['rooms']);
      expect(queue.lastSaved.rooms[0].name).toBe('Salon');
      expect(queue.draft.rooms[0].name).toBe('Salon');
      expect(queue.draft.rooms[0].windows[0].leftHeight).toBe(100);
      expect(queue.state().dirty).toBe(true);
    });

    it('commit hatası taslağı ve lastSaved\'ı değiştirmez', async () => {
      const { order } = orderWithWindow();
      const queue = manual(order, async () => {
        throw new Error('ağ yok');
      });
      const rename = (o: Order): Order => ({ ...o, rooms: o.rooms.map((room) => ({ ...room, name: 'X' })) });
      expect(await queue.commit(rename)).toBe(false);
      expect(queue.lastSaved).toBe(order);
      expect(queue.draft).toBe(order);
    });

    it('reset yazmadan lastSaved ve taslağı değiştirir', () => {
      const { order, windowId } = orderWithWindow();
      const write = jest.fn(async () => undefined);
      const queue = manual(order, write);
      queue.edit(setHeight(order, windowId, 100));
      const fresh = setHeight(order, windowId, 55);
      queue.reset(fresh);
      expect(write).not.toHaveBeenCalled();
      expect(queue.lastSaved).toBe(fresh);
      expect(queue.draft).toBe(fresh);
      expect(queue.state().dirty).toBe(false);
    });

    it('flush el modunda tüm taslağı yazar', async () => {
      const { order, windowId } = orderWithWindow();
      const write = jest.fn(async () => undefined);
      const queue = manual(order, write);
      queue.edit(setHeight(order, windowId, 90));
      expect(await queue.flush()).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);
    });
  });
});
