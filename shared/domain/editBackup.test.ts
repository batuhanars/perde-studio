import { newOrder, type Order } from './order';
import {
  EDIT_BACKUP_VERSION,
  backupOffer,
  parseEditBackup,
  roomChangedWhileAway,
  roomSignature,
  serializeEditBackup,
  serverRoomState,
} from './editBackup';
import type { Room } from './types';

const room = (name: string): Room => ({ id: 'r1', sortIndex: 0, name, windows: [] });
const orderWith = (rooms: Room[]): Order => ({
  ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-20' }),
  rooms,
});
const backupOf = (draft: Room, base: Room) =>
  serializeEditBackup({
    userId: 'u1',
    companyId: 'f1',
    orderId: 'o1',
    roomId: 'r1',
    baseSignature: roomSignature(base),
    room: draft,
    savedAt: 1_700_000_000_000,
  });

// Web D7a: tarayıcı yedeği ve sunucudaki oda karşılaştırması.
describe('editBackup', () => {
  it('imza içeriğe bağlı ve kararlı', () => {
    expect(roomSignature(room('A'))).toBe(roomSignature(room('A')));
    expect(roomSignature(room('A'))).not.toBe(roomSignature(room('B')));
  });

  it('serileştirme gidiş-dönüş', () => {
    const parsed = parseEditBackup(backupOf(room('B'), room('A')));
    expect(parsed).toMatchObject({ version: EDIT_BACKUP_VERSION, orderId: 'o1', roomId: 'r1', savedAt: 1_700_000_000_000 });
    expect(parsed?.room.name).toBe('B');
  });

  it('bozuk, eski şemalı ya da eksik yedek sessizce atılır', () => {
    expect(parseEditBackup(null)).toBeNull();
    expect(parseEditBackup('{bozuk')).toBeNull();
    expect(parseEditBackup('[]')).toBeNull();
    const good = JSON.parse(backupOf(room('B'), room('A')));
    expect(parseEditBackup(JSON.stringify({ ...good, version: 0 }))).toBeNull();
    expect(parseEditBackup(JSON.stringify({ ...good, room: { id: 'r1' } }))).toBeNull();
    expect(parseEditBackup(JSON.stringify({ ...good, roomId: 'baska' }))).toBeNull();
    expect(parseEditBackup(JSON.stringify({ ...good, savedAt: 'dun' }))).toBeNull();
  });

  it('backupOffer: oda silinmişse gone, taslak sunucuyla aynıysa identical', () => {
    const backup = parseEditBackup(backupOf(room('B'), room('A')))!;
    expect(backupOffer(backup, orderWith([]))).toEqual({ kind: 'gone' });
    expect(backupOffer(backup, orderWith([room('B')]))).toEqual({ kind: 'identical' });
  });

  it('backupOffer: sunucu yedeğin dayandığı hâlde ise serverChanged false, değişmişse true', () => {
    const backup = parseEditBackup(backupOf(room('B'), room('A')))!;
    expect(backupOffer(backup, orderWith([room('A')]))).toEqual({ kind: 'restorable', serverChanged: false });
    expect(backupOffer(backup, orderWith([room('C')]))).toEqual({ kind: 'restorable', serverChanged: true });
  });

  it('sunucudaki oda değişti mi: unchanged / changed / missing', () => {
    const saved = room('A');
    expect(roomChangedWhileAway(saved, orderWith([room('A')]))).toBe('unchanged');
    expect(roomChangedWhileAway(saved, orderWith([room('Z')]))).toBe('changed');
    expect(roomChangedWhileAway(saved, orderWith([]))).toBe('missing');
    expect(serverRoomState(roomSignature(saved), orderWith([room('A')]), 'r1')).toBe('unchanged');
  });
});
