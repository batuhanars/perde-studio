import { initialSegmentsOpen, missingWidthCount, missingWidthText, SEGMENTS_INITIALLY_OPEN_MAX } from './panelSections';

describe('initialSegmentsOpen (§3c-2)', () => {
  it('5 ve altı açık başlar, 6 ve üstü kapalı', () => {
    expect(SEGMENTS_INITIALLY_OPEN_MAX).toBe(5);
    expect(initialSegmentsOpen(0)).toBe(true);
    expect(initialSegmentsOpen(3)).toBe(true);
    expect(initialSegmentsOpen(5)).toBe(true);
    expect(initialSegmentsOpen(6)).toBe(false);
    expect(initialSegmentsOpen(23)).toBe(false);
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
