import { LOGO_MAX_DATA_URI_LENGTH } from '../domain/catalog';
import { fitLogoToLimit, LOGO_FALLBACK_EDGES, LOGO_MAX_EDGE, logoResizeTarget } from './logoSize';

describe('logoResizeTarget', () => {
  it('geniş görseli genişliğe göre küçültür', () => {
    expect(logoResizeTarget(1800, 900)).toEqual({ width: LOGO_MAX_EDGE });
  });

  it('uzun görseli yüksekliğe göre küçültür', () => {
    expect(logoResizeTarget(500, 2000)).toEqual({ height: LOGO_MAX_EDGE });
  });

  it('kare görselde genişlik kullanılır', () => {
    expect(logoResizeTarget(1200, 1200)).toEqual({ width: LOGO_MAX_EDGE });
  });

  it('sığan görsel büyütülmez', () => {
    expect(logoResizeTarget(600, 300)).toBeNull();
    expect(logoResizeTarget(120, 80)).toBeNull();
  });

  it('boyut bilinmiyorsa dokunmaz', () => {
    expect(logoResizeTarget(0, 0)).toBeNull();
    expect(logoResizeTarget(0, 900)).toBeNull();
  });
});

describe('fitLogoToLimit', () => {
  const small = 'x'.repeat(LOGO_MAX_DATA_URI_LENGTH);
  const large = `${small}x`;

  it('sığan logoya dokunmaz', async () => {
    const renderAt = jest.fn();
    await expect(fitLogoToLimit(small, renderAt)).resolves.toBe(small);
    expect(renderAt).not.toHaveBeenCalled();
  });

  it('sığana kadar kademe kademe küçültür, ilk sığanda durur', async () => {
    const renderAt = jest.fn(async (edge: number) => (edge > 360 ? large : small));
    await expect(fitLogoToLimit(large, renderAt)).resolves.toBe(small);
    expect(renderAt.mock.calls.map(([edge]) => edge)).toEqual([520, 440, 360]);
  });

  it('hiçbiri sığmazsa fırlatır, büyük logo kaydedilmez', async () => {
    await expect(fitLogoToLimit(large, async () => large)).rejects.toThrow();
  });

  it('son kademe sıkıştırılmasa bile sınıra sığar', () => {
    const edge = LOGO_FALLBACK_EDGES[LOGO_FALLBACK_EDGES.length - 1];
    expect(Math.ceil((edge * edge * 4) / 3) * 4).toBeLessThan(LOGO_MAX_DATA_URI_LENGTH);
  });
});
