import {
  addGroup,
  addPane,
  groupTotalWidth,
  nextGroupName,
  normalizeGroupName,
  paneCount,
  quickMissingCount,
  removeGroup,
  removePane,
  renameGroup,
  setGroupHeight,
  setPaneWidth,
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

/** Test yardımcısı: liste dönüşümü testleri için TAM bir `QuickGroup` (id/sortIndex dahil). */
function fullGroup(id: string, sortIndex: number, panes: QuickPane[] = [], commonHeight: number | null = null): QuickGroup {
  return { id, sortIndex, name: `Grup ${sortIndex + 1}`, commonHeight, panes };
}

/** Test yardımcısı: liste dönüşümü testleri için TAM bir `QuickPane`. */
function fullPane(id: string, sortIndex: number, width: number | null): QuickPane {
  return { id, sortIndex, width };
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

/**
 * Liste dönüşümleri (PM denetimi, contract §10i) — bu yedi fonksiyon
 * eskiden `measurementStore.ts`teki eylem gövdeleriydi, buraya taşındı.
 * "No-op ise girdiyle aynı referans" sözleşmesi burada doğrudan test
 * ediliyor — store'un `updateQuickOrder`/`preserveIdentity` zincirinin
 * doğru çalışması BUNA dayanıyor.
 */
describe('addGroup', () => {
  it('boş listeye "Grup 1" ekler', () => {
    const result = addGroup([]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Grup 1');
    expect(result[0].sortIndex).toBe(0);
    expect(result[0].commonHeight).toBeNull();
    expect(result[0].panes).toEqual([]);
  });

  it('sona ekler, mevcut en büyük "Grup N" numarasının bir fazlasını kullanır', () => {
    const existing = [fullGroup('g1', 0), fullGroup('g2', 1)];
    const result = addGroup(existing);
    expect(result.map((group) => group.name)).toEqual(['Grup 1', 'Grup 2', 'Grup 3']);
    expect(result[2].sortIndex).toBe(2);
  });
});

describe('renameGroup', () => {
  it('geçerli adı yazar', () => {
    const result = renameGroup([fullGroup('g1', 0)], 'g1', '  Üst Taraf  ');
    expect(result[0].name).toBe('Üst Taraf');
  });

  it('boş/yalnız-boşluk ad girişinde GİRDİYLE AYNI referansı döner (mevcut ad korunur)', () => {
    const groups = [fullGroup('g1', 0)];
    expect(renameGroup(groups, 'g1', '   ')).toBe(groups);
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0)];
    expect(renameGroup(groups, 'olmayan-grup', 'X')).toBe(groups);
  });
});

describe('setGroupHeight', () => {
  it('yüksekliği yazar', () => {
    const result = setGroupHeight([fullGroup('g1', 0)], 'g1', 128);
    expect(result[0].commonHeight).toBe(128);
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0)];
    expect(setGroupHeight(groups, 'olmayan-grup', 128)).toBe(groups);
  });

  it('değer zaten aynıysa GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [], 128)];
    expect(setGroupHeight(groups, 'g1', 128)).toBe(groups);
  });
});

describe('removeGroup', () => {
  it('grubu siler, kalanlar yeniden sıralanır (sortIndex 0..n-1)', () => {
    const groups = [fullGroup('g1', 0), fullGroup('g2', 1), fullGroup('g3', 2)];
    const result = removeGroup(groups, 'g2');
    expect(result.map((group) => group.id)).toEqual(['g1', 'g3']);
    expect(result.map((group) => group.sortIndex)).toEqual([0, 1]);
  });

  it('son grup da silinebilir — boş dizi döner', () => {
    expect(removeGroup([fullGroup('g1', 0)], 'g1')).toEqual([]);
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0)];
    expect(removeGroup(groups, 'olmayan-grup')).toBe(groups);
  });
});

describe('addPane', () => {
  it('gruba yeni göz ekler, sortIndex sona göre atanır', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    const result = addPane(groups, 'g1', 52.5);
    expect(result[0].panes.map((pane) => pane.width)).toEqual([58.5, 52.5]);
    expect(result[0].panes[1].sortIndex).toBe(1);
  });

  it('width: null ile de ekler ("Sil" seri girişi, §10f/3)', () => {
    const result = addPane([fullGroup('g1', 0)], 'g1', null);
    expect(result[0].panes[0].width).toBeNull();
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner (göz eklenmez)', () => {
    const groups = [fullGroup('g1', 0)];
    expect(addPane(groups, 'olmayan-grup', 50)).toBe(groups);
  });
});

describe('setPaneWidth', () => {
  it('gözün genişliğini yazar', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    const result = setPaneWidth(groups, 'g1', 'p1', 62);
    expect(result[0].panes[0].width).toBe(62);
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(setPaneWidth(groups, 'olmayan-grup', 'p1', 62)).toBe(groups);
  });

  it('bilinmeyen göz id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(setPaneWidth(groups, 'g1', 'olmayan-goz', 62)).toBe(groups);
  });

  it('değer zaten aynıysa GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(setPaneWidth(groups, 'g1', 'p1', 58.5)).toBe(groups);
  });
});

describe('removePane', () => {
  it('gözü siler, kalan gözler yeniden sıralanır (sortIndex 0..n-1)', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5), fullPane('p2', 1, 52.5), fullPane('p3', 2, 55.5)])];
    const result = removePane(groups, 'g1', 'p1');
    expect(result[0].panes.map((pane) => pane.id)).toEqual(['p2', 'p3']);
    expect(result[0].panes.map((pane) => pane.sortIndex)).toEqual([0, 1]);
  });

  it('son göz de silinebilir — boş dizi döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(removePane(groups, 'g1', 'p1')[0].panes).toEqual([]);
  });

  it('bilinmeyen grup id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(removePane(groups, 'olmayan-grup', 'p1')).toBe(groups);
  });

  it('bilinmeyen göz id ile GİRDİYLE AYNI referansı döner', () => {
    const groups = [fullGroup('g1', 0, [fullPane('p1', 0, 58.5)])];
    expect(removePane(groups, 'g1', 'olmayan-goz')).toBe(groups);
  });
});
