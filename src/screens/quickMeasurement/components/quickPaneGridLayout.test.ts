import {
  computePaneCellWidth,
  computePaneGridColumns,
  PANE_CELL_GAP,
  PANE_CELL_REFERENCE_WIDTH,
  PANE_GRID_MIN_COLUMNS,
} from './quickPaneGridLayout';

describe('computePaneGridColumns', () => {
  it('ölçülmemiş genişlikte (0) taban sütun sayısına döner', () => {
    expect(computePaneGridColumns(0)).toBe(PANE_GRID_MIN_COLUMNS);
  });

  it('negatif genişlikte (savunma) taban sütun sayısına döner', () => {
    expect(computePaneGridColumns(-10)).toBe(PANE_GRID_MIN_COLUMNS);
  });

  it('tasarımın referans genişliğinde (8 sütun × 113 + 7 aralık × 8) 8 sütun döner', () => {
    const width = 8 * PANE_CELL_REFERENCE_WIDTH + 7 * PANE_CELL_GAP;
    expect(computePaneGridColumns(width)).toBe(8);
  });

  it('çok dar bir kartta bile taban sütun sayısının altına inmez', () => {
    expect(computePaneGridColumns(200)).toBe(PANE_GRID_MIN_COLUMNS);
  });

  it('tam bir sütun daha sığacak kadar genişlikte bir fazla sütun döner', () => {
    const eightColumnsWidth = 8 * PANE_CELL_REFERENCE_WIDTH + 7 * PANE_CELL_GAP;
    const width = eightColumnsWidth + PANE_CELL_GAP + PANE_CELL_REFERENCE_WIDTH;
    expect(computePaneGridColumns(width)).toBe(9);
  });
});

describe('computePaneCellWidth', () => {
  it('genişliği aralıklar düşüldükten sonra sütunlara eşit böler', () => {
    const columns = 4;
    const width = columns * 100 + (columns - 1) * PANE_CELL_GAP;
    expect(computePaneCellWidth(width, columns)).toBe(100);
  });

  it('sütun sayısı 0 ise 0 döner (savunma)', () => {
    expect(computePaneCellWidth(500, 0)).toBe(0);
  });
});
