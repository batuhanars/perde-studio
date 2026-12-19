import { HOLD_REFRESH_MS, HOLD_TTL_MS, holdLapsedLocally, holdLostText, holdOutcome, shouldRefreshHold } from './editSession';
import { parseMeasureInput } from '../lib/measureInput';

describe('tutuş tazeleme kuralı', () => {
  const lastRefreshAt = 1_000_000;
  it('etkinlik yoksa ya da tazelemeden önceyse tazelenmez', () => {
    expect(shouldRefreshHold({ now: lastRefreshAt + HOLD_REFRESH_MS * 2, lastRefreshAt, lastActivityAt: null })).toBe(false);
    expect(shouldRefreshHold({ now: lastRefreshAt + HOLD_REFRESH_MS * 2, lastRefreshAt, lastActivityAt: lastRefreshAt - 1 })).toBe(false);
  });
  it('etkinlik var ama 5 dk dolmadıysa tazelenmez; dolunca tazelenir', () => {
    const lastActivityAt = lastRefreshAt + 1000;
    expect(shouldRefreshHold({ now: lastRefreshAt + HOLD_REFRESH_MS - 1, lastRefreshAt, lastActivityAt })).toBe(false);
    expect(shouldRefreshHold({ now: lastRefreshAt + HOLD_REFRESH_MS, lastRefreshAt, lastActivityAt })).toBe(true);
  });
  it('30 dk tazelenmezse yerelde düşmüş sayılır', () => {
    expect(holdLapsedLocally(lastRefreshAt + HOLD_TTL_MS - 1, lastRefreshAt)).toBe(false);
    expect(holdLapsedLocally(lastRefreshAt + HOLD_TTL_MS, lastRefreshAt)).toBe(true);
  });
});

describe('tutuş sonucu ve metin', () => {
  it('sahibine göre', () => {
    expect(holdOutcome(null, 'me')).toBe('lapsed');
    expect(holdOutcome({ clientId: 'me' }, 'me')).toBe('mine');
    expect(holdOutcome({ clientId: 'tablet' }, 'me')).toBe('other');
  });
  it('salt okunur metni, kaydedilmemiş değişiklik varsa söyler', () => {
    expect(holdLostText('mine', true)).toBeNull();
    expect(holdLostText('other', false)).toBe('Düzenleme başka bir cihaza geçti.');
    expect(holdLostText('lapsed', false)).toBe('Süre doldu.');
    expect(holdLostText('other', true)).toBe('Düzenleme başka bir cihaza geçti. Kaydedilmemiş değişiklikleriniz var.');
    expect(holdLostText('lapsed', true)).toBe('Süre doldu. Kaydedilmemiş değişiklikleriniz var.');
  });
});

describe('parseMeasureInput', () => {
  it('boş null, sayı, virgül, satır içi toplama', () => {
    expect(parseMeasureInput('')).toEqual({ ok: true, value: null });
    expect(parseMeasureInput('   ')).toEqual({ ok: true, value: null });
    expect(parseMeasureInput('180')).toEqual({ ok: true, value: 180 });
    expect(parseMeasureInput('5,60')).toEqual({ ok: true, value: 5.6 });
    expect(parseMeasureInput('180+5')).toEqual({ ok: true, value: 185 });
    expect(parseMeasureInput(' 1,5 + 2,5 ')).toEqual({ ok: true, value: 4 });
    expect(parseMeasureInput('180+')).toEqual({ ok: true, value: 180 });
  });
  it('geçersiz metin hata, sıfır geçerli ölçü değeri', () => {
    for (const bad of ['abc', '1e3', '-5', '1+2+3', '+5', '12a', '1.2.3']) expect(parseMeasureInput(bad)).toEqual({ ok: false });
    expect(parseMeasureInput('0')).toEqual({ ok: true, value: 0 });
  });
});
