import {
  groupTotalWidth,
  nextGroupName,
  normalizeGroupName,
  paneCount,
  quickMissingCount,
  totalWidthAcrossGroups,
} from './quickMeasurement';
import type { QuickGroup, QuickPane } from './order';

/** Test yardımcısı: yalnız `width` alanı dolu bir göz. */
function pane(width: number | null): Pick<QuickPane, 'width'> {
  return { width };
}

/** Test yardımcısı: yalnız `panes`/`commonHeight` alanları dolu bir grup. */
function group(
  panes: (number | null)[],
  commonHeight: number | null = 100
): Pick<QuickGroup, 'panes' | 'commonHeight'> {
  return { panes: panes.map((width) => ({ id: `pane-${Math.random()}`, sortIndex: 0, width })), commonHeight };
}

describe('nextGroupName', () => {
  it('boş listede "Grup 1" döner', () => {
    expect(nextGroupName([])).toBe('Grup 1');
  });

  it('mevcut en büyük numaranın bir fazlasını döner', () => {
    expect(nextGroupName(['Grup 1', 'Grup 2'])).toBe('Grup 3');
  });

  it('elle adlandırılmış gruplar sayıma katılmaz', () => {
    expect(nextGroupName(['Grup 1', 'Üst Taraf'])).toBe('Grup 2');
  });
});

describe('normalizeGroupName', () => {
  it('kenar boşluklarını kırpar', () => {
    expect(normalizeGroupName('  Üst Taraf  ')).toBe('Üst Taraf');
  });

  it('boş/yalnız-boşluk girişte null döner', () => {
    expect(normalizeGroupName('')).toBeNull();
    expect(normalizeGroupName('   ')).toBeNull();
  });
});

describe('groupTotalWidth', () => {
  it('gözsüz grupta null döner', () => {
    expect(groupTotalWidth([])).toBeNull();
  });

  it('herhangi bir göz null ise null döner', () => {
    expect(groupTotalWidth([pane(58.5), pane(null), pane(55.5)])).toBeNull();
  });

  it('doğrulama verisi — Üst Taraf 12 göz: Σ 675 (tasarımın 667,5 değeri YANLIŞ)', () => {
    const widths = [58.5, 52.5, 55.5, 58.5, 58.5, 52.5, 55.5, 58.5, 58.5, 52.5, 55.5, 58.5];
    expect(widths).toHaveLength(12);
    expect(groupTotalWidth(widths.map(pane))).toBe(675);
  });

  it('doğrulama verisi — Alt Taraf 11 göz: Σ 642 (tasarımın 641,5 değeri YANLIŞ)', () => {
    const widths = [62, 58.5, 58.5, 55.5, 52.5, 58.5, 62, 58.5, 55.5, 58.5, 62];
    expect(widths).toHaveLength(11);
    expect(groupTotalWidth(widths.map(pane))).toBe(642);
  });
});

describe('totalWidthAcrossGroups', () => {
  it('grup yoksa null döner', () => {
    expect(totalWidthAcrossGroups([])).toBeNull();
  });

  it('herhangi bir grupta null göz varsa toplam null döner', () => {
    expect(totalWidthAcrossGroups([group([100, 100]), group([null, 50])])).toBeNull();
  });

  it('doğrulama verisi — Üst Taraf + Alt Taraf toplamı 1317 (tasarımın 1.309 değeri YANLIŞ)', () => {
    const topWidths = [58.5, 52.5, 55.5, 58.5, 58.5, 52.5, 55.5, 58.5, 58.5, 52.5, 55.5, 58.5];
    const bottomWidths = [62, 58.5, 58.5, 55.5, 52.5, 58.5, 62, 58.5, 55.5, 58.5, 62];
    const groups = [group(topWidths), group(bottomWidths)];
    expect(totalWidthAcrossGroups(groups)).toBe(1317);
  });
});

describe('paneCount', () => {
  it('grup yoksa 0 döner', () => {
    expect(paneCount([])).toBe(0);
  });

  it('null genişlikli gözler de sayılır', () => {
    expect(paneCount([group([100, null, 50])])).toBe(3);
  });

  it('doğrulama verisi — 12 + 11 = 23 adet', () => {
    const groups = [group(new Array(12).fill(50)), group(new Array(11).fill(50))];
    expect(paneCount(groups)).toBe(23);
  });
});

describe('quickMissingCount', () => {
  it('grup yoksa 0 döner', () => {
    expect(quickMissingCount([])).toBe(0);
  });

  it('gözsüz grup 0 sayılır — commonHeight null olsa bile', () => {
    expect(quickMissingCount([group([], null)])).toBe(0);
  });

  it('null genişlikli her göz bir eksik sayılır', () => {
    expect(quickMissingCount([group([100, null, null])])).toBe(2);
  });

  it('gözü olan grubun commonHeight null ise bir eksik daha eklenir', () => {
    expect(quickMissingCount([group([100, 100], null)])).toBe(1);
  });

  it('birden fazla grup üzerinden toplanır', () => {
    // Grup A: 1 null göz + eksik yükseklik (2) · Grup B: eksik yok (0) · Grup C: gözsüz, yükseklik null olsa da 0
    const groups = [group([100, null], null), group([100, 100], 80), group([], null)];
    expect(quickMissingCount(groups)).toBe(2);
  });
});
