import { shouldAutoFit } from './autoFitRule';

const size = { viewWidth: 800, viewHeight: 600 };

describe('shouldAutoFit (K3)', () => {
  it('ilk geçerli ölçü geldiğinde sığdırır', () => {
    expect(shouldAutoFit({ fittedRoomId: null, roomId: 'a', ...size })).toBe(true);
  });
  it('ölçü henüz geçersizse (0) sığdırmaz', () => {
    expect(shouldAutoFit({ fittedRoomId: null, roomId: 'a', viewWidth: 0, viewHeight: 600 })).toBe(false);
    expect(shouldAutoFit({ fittedRoomId: null, roomId: 'a', viewWidth: 800, viewHeight: 0 })).toBe(false);
  });
  it('aynı oda için tekrar sığdırmaz (panel aç/kapa, klavye)', () => {
    expect(shouldAutoFit({ fittedRoomId: 'a', roomId: 'a', ...size })).toBe(false);
  });
  it('oda değişince sığdırır', () => {
    expect(shouldAutoFit({ fittedRoomId: 'a', roomId: 'b', ...size })).toBe(true);
  });
  it('oda yoksa sığdırmaz', () => {
    expect(shouldAutoFit({ fittedRoomId: null, roomId: null, ...size })).toBe(false);
  });
});
