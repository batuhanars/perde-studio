import { normalizeRoomName } from './roomName';

describe('normalizeRoomName', () => {
  it('kenar boşluklarını kırpar', () => {
    expect(normalizeRoomName('  S1 ')).toBe('S1');
  });

  it('kısaltma noktalarını korur', () => {
    expect(normalizeRoomName('B.Ç.O')).toBe('B.Ç.O');
  });

  it('boş girdide null döner', () => {
    expect(normalizeRoomName('')).toBeNull();
  });

  it('yalnız boşluktan oluşan girdide null döner', () => {
    expect(normalizeRoomName('   ')).toBeNull();
  });
});
