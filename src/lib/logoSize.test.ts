import { LOGO_MAX_EDGE, logoResizeTarget } from './logoSize';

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
