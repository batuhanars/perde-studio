import { buildContractSnapshot, type ContractSnapshotInput } from '@shared/domain/contract';
import type { Signature } from '@shared/domain/signature';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

const BOX = 412;
const T0 = '2026-10-15T10:00:00.000Z';
const T1 = '2026-10-15T11:00:00.000Z';
const T2 = '2026-10-15T12:00:00.000Z';
const SIG: Signature = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };
const SHORT: Signature = { width: 1000, height: 400, strokes: [[0, 0, 5, 0]] };

const ms = () => useMeasurementStore.getState();
const cat = () => useCatalogStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
const room = () => ms().rooms.find((candidate) => candidate.id === ms().selectedRoomId)!;
const win = () => room().windows[0];

let orderId: string;

function liveSnapshot() {
  const input: ContractSnapshotInput = {
    order: order(),
    customer: { name: 'Kazım', address: null, phone: null },
    shop: cat().settings,
    clauses: cat().contractClauses,
    fabrics: cat().fabrics,
    pleatTypes: cat().pleatTypes,
  };
  return buildContractSnapshot(input);
}

beforeEach(() => {
  useCatalogStore.setState({
    brands: [], fabrics: [],
    pleatTypes: [],
    productVariants: [], contractClauses: [],
    settings: { fabricAllowanceCm: null, shopName: 'Yıldırım Perde', shopAddress: null, shopPhone: null, shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null , deliveryReminderDays: null},
  });
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
  cat().addContractClause('Birinci madde');
  orderId = ms().createOrder('c1');
  ms().addRoom();
  ms().addWindow(BOX);
  ms().addTul(win().id);
});

describe('signContract', () => {
  it('kilitsiz siparişte no-op: false döner, orders referansı değişmez', () => {
    const before = ms().orders;
    expect(ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T0)).toBe(false);
    expect(ms().orders).toBe(before);
    expect(order().contract).toBeNull();
  });

  it('çok kısa çizgide no-op', () => {
    ms().lockOrder(orderId, T0);
    const before = ms().orders;
    expect(ms().signContract(orderId, 'customer', SHORT, liveSnapshot(), T0)).toBe(false);
    expect(ms().orders).toBe(before);
  });

  it('bilinmeyen sipariş no-op', () => {
    ms().lockOrder(orderId, T0);
    const before = ms().orders;
    expect(ms().signContract('yok', 'customer', SIG, liveSnapshot(), T0)).toBe(false);
    expect(ms().orders).toBe(before);
  });

  it('ilk imzada görüntü alınır; imza ve zaman çift yazılır', () => {
    ms().lockOrder(orderId, T0);
    const snapshot = liveSnapshot();
    expect(ms().signContract(orderId, 'customer', SIG, snapshot, T1)).toBe(true);
    const contract = order().contract!;
    expect(contract.snapshot).toBe(snapshot);
    expect(contract.customerSignature).toEqual(SIG);
    expect(contract.customerSignedAt).toBe(T1);
    expect(contract.sellerSignature).toBeNull();
    expect(contract.sellerSignedAt).toBeNull();
  });

  it('ikinci imza ve imza yenileme görüntüyü değiştirmez', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1);
    const first = order().contract!.snapshot;

    cat().addContractClause('Sonradan eklenen');
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T2);
    expect(order().contract!.snapshot).toBe(first);
    expect(order().contract!.sellerSignedAt).toBe(T2);

    ms().signContract(orderId, 'customer', { ...SIG, width: 900 }, liveSnapshot(), T2);
    expect(order().contract!.snapshot).toBe(first);
    expect(order().contract!.customerSignature?.width).toBe(900);
    expect(order().contract!.customerSignedAt).toBe(T2);
  });

  it('görüntü alındıktan sonra madde / firma / kapora değişince görüntü aynı kalır', () => {
    ms().lockOrder(orderId, T0);
    ms().setOrderDeposit(orderId, 300);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1);
    const frozen = order().contract!.snapshot;
    const frozenText = JSON.stringify(frozen);

    cat().updateContractClause(cat().contractClauses[0].id, 'Değişmiş madde');
    cat().removeContractClause(cat().contractClauses[0].id);
    cat().setShopInfo({ name: 'Başka Firma', address: 'x', phone: 'y' });
    ms().setOrderDeposit(orderId, 9999); // kilitliyken kapora yazılabilir (L-b)
    ms().setDeliveryDate(orderId, '2027-01-01');

    expect(order().deposit).toBe(9999);
    expect(order().contract!.snapshot).toBe(frozen);
    expect(JSON.stringify(order().contract!.snapshot)).toBe(frozenText);
    expect(frozen.document.clauses).toEqual(['Birinci madde']);
    expect(frozen.document.seller.name).toBe('Yıldırım Perde');
  });
});

describe('unlockOrder ve sözleşme', () => {
  it('imzalı siparişte kilit açmak sözleşme kaydını (görüntü + imzalar) aynı yazımda siler', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T2);
    expect(order().contract).not.toBeNull();

    const seen: (string | null)[] = [];
    const unsubscribe = useMeasurementStore.subscribe((state) => {
      const current = state.orders.find((candidate) => candidate.id === orderId)!;
      seen.push(current.lockedAt === null && current.contract !== null ? 'ara durum' : null);
    });
    ms().unlockOrder(orderId);
    unsubscribe();

    expect(order().lockedAt).toBeNull();
    expect(order().contract).toBeNull();
    expect(seen).toEqual([null]); // tek yazım, "kilitsiz ama sözleşmeli" ara durum yok
  });

  it('yalnız bir imza olsa da kilit açmak siler; yeniden kilitle + imzala sıfırdan', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T1);
    ms().unlockOrder(orderId);
    expect(order().contract).toBeNull();

    ms().lockOrder(orderId, T2);
    expect(order().contract).toBeNull();
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T2);
    expect(order().contract!.sellerSignature).toBeNull();
  });

  it('imzasız siparişte davranış değişmez', () => {
    ms().lockOrder(orderId, T0);
    ms().unlockOrder(orderId);
    expect(order().lockedAt).toBeNull();
    expect(order().contract).toBeNull();
  });
});
