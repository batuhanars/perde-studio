import { defaultShopSettings, type Fabric } from '@shared/domain/catalog';
import { diffCatalog } from '../persistence/diff';
import { applyRowOps } from '../persistence/applyRowOps';
import { loadAll } from '../persistence/loadAll';
import { migrate } from '../persistence/migrations';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { setReadOnlyMode } from './writeGate';
import { useCatalogStore } from './catalogStore';

const T0 = '2026-10-10T08:00:00.000Z';
const T1 = '2026-12-22T09:00:00.000Z';
const cat = () => useCatalogStore.getState();

const fabricInput = (brand: string, model: string, brandId?: string | null) => ({
  category: 'fabric' as const,
  brand,
  model,
  color: '',
  unit: 'mt' as const,
  unitPrice: null,
  ...(brandId === undefined ? {} : { brandId }),
});

beforeEach(() => {
  setReadOnlyMode(false);
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
});

describe('marka (Teslim BC): addBrand', () => {
  it('yeni marka yalnız adla eklenir; tedarikçi alanları boş', () => {
    const id = cat().addBrand('  Perdekor ', T0)!;
    expect(cat().brands).toEqual([
      { id, name: 'Perdekor', supplierName: null, phone: null, email: null, address: null, note: null, createdAt: T0, archivedAt: null },
    ]);
  });

  it('"zaten var" ad (Dowry Art / DowryArt, Taç / Tac) ikinci marka açmaz, mevcut kimliği döner; boş ad null', () => {
    const a = cat().addBrand('Dowry Art', T0)!;
    expect(cat().addBrand('DowryArt', T0)).toBe(a);
    const t = cat().addBrand('Taç', T0)!;
    expect(cat().addBrand('tac', T0)).toBe(t);
    expect(cat().brands).toHaveLength(2);
    expect(cat().addBrand('   ', T0)).toBeNull();
  });

  it('benzer ad (Perdekor / Perekor) kullanıcı isterse yine açılır', () => {
    cat().addBrand('Perdekor', T0);
    expect(cat().addBrand('Perekor', T0)).not.toBeNull();
    expect(cat().brands).toHaveLength(2);
  });

  it('salt okunur hesapta yazılmaz', () => {
    setReadOnlyMode(true);
    expect(cat().addBrand('X Marka', T0)).toBeNull();
    expect(cat().brands).toEqual([]);
  });
});

describe('kumaş + marka bağı (Teslim BC §2.5-2.6)', () => {
  it('seçilen/yeni markanın id\'si kayda yazılır; düzenlemede marka değişince brandId + brand birlikte değişir', () => {
    const k = cat().addBrand('Taç', T0)!;
    const m = cat().addBrand('Perdekor', T0)!;
    const fabricId = cat().addFabric(fabricInput('Taç', 'Gold', k), T0)!;
    expect(cat().fabrics[0]).toMatchObject({ brand: 'Taç', brandId: k });

    expect(cat().updateFabric(fabricId, fabricInput('Perdekor', 'Gold', m), T1)).toBe(true);
    expect(cat().fabrics[0]).toMatchObject({ brand: 'Perdekor', brandId: m });
  });

  it('brandId verilmeyen düzenleme: marka metni aynıysa bağ korunur', () => {
    const k = cat().addBrand('Taç', T0)!;
    const fabricId = cat().addFabric(fabricInput('Taç', 'Gold', k), T0)!;
    cat().updateFabric(fabricId, fabricInput('Taç', 'Gold Plus'), T1);
    expect(cat().fabrics[0]).toMatchObject({ model: 'Gold Plus', brandId: k });
  });

  it('yinelenen kayıt (aynı marka+model+renk) hâlâ reddedilir', () => {
    const k = cat().addBrand('Taç', T0)!;
    cat().addFabric(fabricInput('Taç', 'Gold', k), T0);
    expect(cat().addFabric(fabricInput('Taç', 'gold', k), T0)).toBeNull();
  });
});

describe('mergeBrands (§4)', () => {
  function setup() {
    // Eski veri: Taç ve Tac ayrı markalar (BB taşıması bugünkü gruplamayla yapar; yeni giriş artık bunu açamaz).
    const keep = 'brand-keep';
    const join = 'brand-join';
    const base = { supplierName: null, phone: null, email: null, address: null, note: null, createdAt: T0, archivedAt: null };
    useCatalogStore.setState({ brands: [{ id: keep, name: 'Taç', ...base }, { id: join, name: 'Tac', ...base }] });
    cat().addFabric(fabricInput('Taç', 'Blackout', keep), '2026-10-01T00:00:00.000Z');
    cat().addFabric(fabricInput('Tac', 'Blackout', join), '2026-11-01T00:00:00.000Z');
    cat().addFabric(fabricInput('Tac', 'Silver', join), '2026-11-02T00:00:00.000Z');
    return { keep, join };
  }

  it('kayıtlar taşınır, ikizin yenisi arşive gider (silinmez), katılan marka listeden çıkar; plan döner', () => {
    const { keep, join } = setup();
    const plan = cat().mergeBrands(keep, [join], T1)!;
    expect(plan.moveCount).toBe(2); // yalnız katılan markanın iki kaydı
    expect(plan.twins).toEqual([{ label: 'Taç · Blackout', count: 1 }]);
    expect(cat().brands.map((b) => b.id)).toEqual([keep]);
    const byModel = (model: string) => cat().fabrics.find((f: Fabric) => f.model === model)!;
    expect(cat().fabrics).toHaveLength(3); // hiçbiri silinmedi
    expect(cat().fabrics.every((f: Fabric) => f.brandId === keep && f.brand === 'Taç')).toBe(true);
    const blackouts = cat().fabrics.filter((f: Fabric) => f.model === 'Blackout');
    expect(blackouts.filter((f: Fabric) => f.archivedAt === null)).toHaveLength(1);
    expect(blackouts.find((f: Fabric) => f.archivedAt !== null)).toMatchObject({ archivedAt: T1, createdAt: '2026-11-01T00:00:00.000Z' });
    expect(byModel('Silver').archivedAt).toBeNull();
  });

  it('geçersiz seçim hiçbir şeyi değiştirmez', () => {
    const { keep } = setup();
    const before = { brands: cat().brands, fabrics: cat().fabrics };
    expect(cat().mergeBrands(keep, [keep], T1)).toBeNull();
    expect(cat().mergeBrands('yok', [keep], T1)).toBeNull();
    expect(cat().brands).toBe(before.brands);
    expect(cat().fabrics).toBe(before.fabrics);
  });

  it('salt okunur hesapta birleştirme çalışmaz', () => {
    const { keep, join } = setup();
    setReadOnlyMode(true);
    expect(cat().mergeBrands(keep, [join], T1)).toBeNull();
    expect(cat().brands).toHaveLength(2);
  });

  it('kalıcılık farkı: kalan marka + taşınan kayıtlar upsert, katılan marka tombstone; senkron bekleyen satırlar doğru', () => {
    const { keep, join } = setup();
    const prev = { ...cat() };
    const db = openNodeDb();
    migrate(db);
    applyRowOps(db, diffCatalog({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: prev.settings }, prev), T0);
    db.run('UPDATE brands SET sync_pending = 0', []);
    db.run('UPDATE fabrics SET sync_pending = 0', []);

    cat().mergeBrands(keep, [join], T1);
    const ops = diffCatalog(prev, cat());
    expect(ops.filter((op) => op.table === 'brands').map((op) => [op.kind, 'id' in op ? op.id : (op.row as { id: string }).id])).toEqual([['tombstone', join]]);
    applyRowOps(db, ops, T1);

    expect(db.all('SELECT id, deleted, sync_pending FROM brands ORDER BY id').find((row) => (row as { id: string }).id === join)).toMatchObject({ deleted: 1, sync_pending: 1 });
    expect(db.all('SELECT brand, brand_id, sync_pending FROM fabrics WHERE brand_id = ?', [keep])).toHaveLength(3);
    const loaded = loadAll(db);
    expect(loaded.brands.map((b) => b.id)).toEqual([keep]);
    expect(loaded.fabrics.filter((f) => f.archivedAt !== null)).toHaveLength(1);
  });
});
