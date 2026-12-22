import { defaultShopSettings } from '@shared/domain/catalog';
import { useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { BrandCombo } from './BrandCombo';
import { BrandMergeModal } from './BrandMergeModal';
import { CatalogPanel } from './CatalogPanel';
import { FabricFormBox } from './FabricFormBox';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

const T0 = '2026-10-10T08:00:00.000Z';
const base = { supplierName: null, phone: null, email: null, address: null, note: null, createdAt: T0, archivedAt: null };

beforeEach(() => {
  useCatalogStore.setState({
    brands: [
      { id: 'b-tac', name: 'Taç', ...base },
      { id: 'b-dowry', name: 'Dowry Art', ...base },
      { id: 'b-perdekor', name: 'Perdekor', ...base },
    ],
    fabrics: [],
    pleatTypes: [],
    productVariants: [],
    contractClauses: [],
    settings: defaultShopSettings(),
  });
});

function texts(tree: { root: { findAll: (fn: (n: unknown) => boolean) => unknown[] } }): string[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree.root as any).findAll((node: any) => typeof node.type === 'string' || node.type?.displayName === 'Text' || node.type?.name === 'Text').flatMap((node: any) => {
    const children = Array.isArray(node.props.children) ? node.props.children : [node.props.children];
    return children.filter((child: unknown) => typeof child === 'string');
  });
}

function renderCombo(value: string) {
  const brands = useCatalogStore.getState().brands;
  let tree: ReturnType<typeof create>;
  act(() => {
    tree = create(<BrandCombo brands={brands} value={value} onChangeText={() => {}} onPick={() => {}} onPickNew={() => {}} fieldProps={{}} />);
  });
  // Liste yalnız odakta açılır.
  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Marka' }).props.onFocus();
  });
  return tree;
}

const labels = (tree: ReturnType<typeof create>): string[] =>
  tree.root.findAll((node: { props: { accessibilityLabel?: string; onPress?: unknown } }) => typeof node.props.accessibilityLabel === 'string' && node.props.onPress !== undefined).map((node: { props: { accessibilityLabel: string } }) => node.props.accessibilityLabel);

describe('BrandCombo (Teslim BC §2)', () => {
  it('eşleşen marka yoksa son satır "Yeni marka: X"', () => {
    const tree = renderCombo('Yenimarka');
    expect(labels(tree)).toContain('Yeni marka: Yenimarka');
  });

  it('"zaten var" eşleşmesinde Yeni marka satırı ÇIKMAZ, not görünür', () => {
    const tree = renderCombo('dowryart');
    expect(labels(tree)).toEqual(['Dowry Art']);
    expect(texts(tree).join('|')).toContain('Bu marka zaten var: ');
  });

  it('metin markanın adıyla birebir aynıysa (listeden seçim sonrası) "zaten var" yazısı çıkmaz', () => {
    const tree = renderCombo('Dowry Art');
    expect(texts(tree).join('|')).not.toContain('Bu marka zaten var');
    expect(labels(tree)).toEqual(['Dowry Art']);
  });

  it('benzer adda uyarı çıkar ve Yeni marka satırı kalır', () => {
    const tree = renderCombo('Perekor');
    expect(labels(tree)).toContain('Yeni marka: Perekor');
    expect(texts(tree).join('|')).toContain('Benzer marka var: ');
  });
});

function typeInto(tree: ReturnType<typeof create>, label: string, text: string) {
  act(() => {
    tree.root.findByProps({ accessibilityLabel: label }).props.onChangeText(text);
  });
}

function press(tree: ReturnType<typeof create>, label: string) {
  act(() => {
    tree.root.findByProps({ accessibilityLabel: label }).props.onPress();
  });
}

describe('FabricFormBox marka kaydı (Teslim BC §2.5)', () => {
  function openForm(fabric: Parameters<typeof FabricFormBox>[0]['fabric'] = null) {
    let tree: ReturnType<typeof create>;
    act(() => {
      tree = create(<FabricFormBox visible fabric={fabric} onClose={() => {}} />);
    });
    return tree!;
  }

  function fillAndSave(tree: ReturnType<typeof create>, brand: string, model: string) {
    typeInto(tree, 'Marka', brand);
    const modelInput = tree.root.findAll((n: { props: { value?: string; autoCapitalize?: string; accessibilityLabel?: string } }) => n.props.autoCapitalize === 'words' && n.props.accessibilityLabel === undefined && n.props.value === '')[0];
    act(() => modelInput.props.onChangeText(model));
    press(tree, 'Kaydet');
  }

  it('yeni marka yazılınca aynı kayıt turunda marka satırı + bağlı kumaş oluşur', () => {
    const tree = openForm();
    fillAndSave(tree, 'Yeni Marka', 'Roma');
    const { brands, fabrics } = useCatalogStore.getState();
    const created = brands.find((b) => b.name === 'Yeni Marka');
    expect(created).toBeDefined();
    expect(fabrics).toHaveLength(1);
    expect(fabrics[0]).toMatchObject({ brand: 'Yeni Marka', brandId: created!.id, model: 'Roma' });
  });

  it('"zaten var" ad (tac) yeni marka açmaz: kayıt mevcut Taç markasına bağlanır, ad onunkiyle yazılır', () => {
    const tree = openForm();
    fillAndSave(tree, 'tac', 'Gold');
    const { brands, fabrics } = useCatalogStore.getState();
    expect(brands).toHaveLength(3);
    expect(fabrics[0]).toMatchObject({ brand: 'Taç', brandId: 'b-tac', model: 'Gold' });
  });

  it('düzenlemede marka değişince brand_id ve brand birlikte değişir', () => {
    const id = useCatalogStore.getState().addFabric({ category: 'fabric', brand: 'Taç', model: 'Gold', color: '', unit: 'mt', unitPrice: null, brandId: 'b-tac' }, T0)!;
    const fabric = useCatalogStore.getState().fabrics.find((f) => f.id === id)!;
    const tree = openForm(fabric);
    typeInto(tree, 'Marka', 'Dowry Art');
    press(tree, 'Kaydet');
    expect(useCatalogStore.getState().fabrics[0]).toMatchObject({ brand: 'Dowry Art', brandId: 'b-dowry' });
  });

  it('seçili markanın modelleri öneri olarak çıkar; marka seçili değilse çıkmaz', () => {
    useCatalogStore.getState().addFabric({ category: 'fabric', brand: 'Taç', model: 'Gold', color: 'A', unit: 'mt', unitPrice: null, brandId: 'b-tac' }, T0);
    const tree = openForm();
    const modelInputOf = () => tree.root.findAll((n: { props: { autoCapitalize?: string; accessibilityLabel?: string } }) => n.props.autoCapitalize === 'words' && n.props.accessibilityLabel === undefined)[1];
    typeInto(tree, 'Marka', 'Taç');
    act(() => modelInputOf().props.onFocus());
    expect(labels(tree)).toContain('Model: Gold');
    typeInto(tree, 'Marka', 'Başka');
    expect(labels(tree)).not.toContain('Model: Gold');
  });
});

describe('Markaları Birleştir (Teslim BC §4)', () => {
  it('yönetici olmayan hesapta düğme görünmez; yönetici görür', () => {
    useAuthStore.setState({ status: { role: 'staff' } } as never);
    let tree: ReturnType<typeof create>;
    act(() => {
      tree = create(<CatalogPanel />);
    });
    expect(tree!.root.findAllByProps({ accessibilityLabel: 'Markaları Birleştir' })).toHaveLength(0);
    useAuthStore.setState({ status: { role: 'owner' } } as never);
    act(() => {
      tree = create(<CatalogPanel />);
    });
    expect(tree!.root.findAllByProps({ accessibilityLabel: 'Markaları Birleştir' }).length).toBeGreaterThan(0);
  });

  it('şüpheli grup seçilince önizleme çıkar; Birleştir kayıtları taşır, eski markayı kaldırır', () => {
    useCatalogStore.setState({
      brands: [
        { id: 'k', name: 'Perdekor', ...base },
        { id: 'm', name: 'Perekor', ...base },
      ],
      fabrics: [],
    });
    useCatalogStore.getState().addFabric({ category: 'fabric', brand: 'Perekor', model: 'X', color: '', unit: 'mt', unitPrice: null, brandId: 'm' }, T0);
    let tree: ReturnType<typeof create>;
    const closed = jest.fn();
    act(() => {
      tree = create(<BrandMergeModal visible onClose={closed} />);
    });
    press(tree!, 'Perdekor ve Perekor');
    expect(texts(tree!).join('|')).toContain('kayıt ');
    press(tree!, 'Kalacak ad: Perdekor');
    press(tree!, 'Birleştir');
    const { brands, fabrics } = useCatalogStore.getState();
    expect(brands.map((b) => b.id)).toEqual(['k']);
    expect(fabrics[0]).toMatchObject({ brand: 'Perdekor', brandId: 'k' });
    expect(closed).toHaveBeenCalled();
  });

  it('benzer marka yoksa "Benzer marka bulunamadı." yazar', () => {
    let tree: ReturnType<typeof create>;
    act(() => {
      tree = create(<BrandMergeModal visible onClose={() => {}} />);
    });
    expect(texts(tree!).join('|')).toContain('Benzer marka bulunamadı.');
  });
});
