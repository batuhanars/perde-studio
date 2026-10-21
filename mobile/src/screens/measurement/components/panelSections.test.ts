import { initialSegmentsOpen, missingWidthCount, missingWidthText, nextSegmentsOpen, SEGMENTS_OPEN_MAX } from './panelSections';

describe('initialSegmentsOpen (§3c-2)', () => {
  it('5 ve altı açık başlar, 6 ve üstü kapalı', () => {
    expect(SEGMENTS_OPEN_MAX).toBe(5);
    expect(initialSegmentsOpen(0)).toBe(true);
    expect(initialSegmentsOpen(3)).toBe(true);
    expect(initialSegmentsOpen(5)).toBe(true);
    expect(initialSegmentsOpen(6)).toBe(false);
    expect(initialSegmentsOpen(23)).toBe(false);
  });
});

describe('nextSegmentsOpen (§3c-2 düzeltmesi, Tur F2)', () => {
  it('5→6, elle seçim yok → kapanır', () => {
    expect(nextSegmentsOpen(5, 6, false, true)).toBe(false);
  });
  it('5→6, elle açık → açık kalır', () => {
    expect(nextSegmentsOpen(5, 6, true, true)).toBe(true);
  });
  it('5→6, elle kapalı → kapalı kalır', () => {
    expect(nextSegmentsOpen(5, 6, true, false)).toBe(false);
  });
  it('6→7 değişmez', () => {
    expect(nextSegmentsOpen(6, 7, false, false)).toBe(false);
    expect(nextSegmentsOpen(6, 7, false, true)).toBe(true);
  });
  it('6→5 kendiliğinden açılmaz', () => {
    expect(nextSegmentsOpen(6, 5, false, false)).toBe(false);
  });
  it('3→25 tek adımda kapanır', () => {
    expect(nextSegmentsOpen(3, 25, false, true)).toBe(false);
  });
  it('eşik altında kalan değişim açıklığı değiştirmez', () => {
    expect(nextSegmentsOpen(3, 4, false, true)).toBe(true);
  });
});

describe('missingWidthCount / missingWidthText', () => {
  it('yalnız null genişlikleri sayar; 0 girilmiş bir ölçüdür', () => {
    expect(missingWidthCount([{ width: null }, { width: 100 }, { width: 0 }, { width: null }])).toBe(2);
    expect(missingWidthCount([])).toBe(0);
  });

  it('eksik varsa "N eksik", yoksa null', () => {
    expect(missingWidthText(18)).toBe('18 eksik');
    expect(missingWidthText(0)).toBeNull();
  });
});
