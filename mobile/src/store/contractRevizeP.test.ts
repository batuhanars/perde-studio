import { buildContractSnapshot, type ContractSnapshotInput } from '../domain/contract';
import { buildOrderDocument } from '../domain/document';
import type { Signature } from '../domain/signature';
import { useCatalogStore } from './catalogStore';
import { useMeasurementStore } from './measurementStore';

const BOX = 412;
const T0 = '2026-11-04T10:00:00.000Z';
const T1 = '2026-11-04T11:00:00.000Z';
const T2 = '2026-11-04T12:00:00.000Z';
const SIG: Signature = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };
const ID = '12345678901';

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
    fabrics: [],
    pleatTypes: [],
    contractClauses: [],
    settings: { fabricAllowanceCm: null, shopName: 'Yıldırım Perde', shopAddress: null, shopPhone: null, shopLogo: null, shopTaxOffice: null, shopTaxNumber: null },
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

describe('setOrderPaymentTerms (P2)', () => {
  it('kırpılır, boş metin null; aynı değer no-op', () => {
    ms().setOrderPaymentTerms(orderId, '  Kapora peşin  ');
    expect(order().paymentTerms).toBe('Kapora peşin');
    const before = ms().orders;
    ms().setOrderPaymentTerms(orderId, 'Kapora peşin');
    expect(ms().orders).toBe(before);
    ms().setOrderPaymentTerms(orderId, '   ');
    expect(order().paymentTerms).toBeNull();
  });

  it('kilitliyken yazılır (sözleşme kilitli siparişte açılır)', () => {
    ms().lockOrder(orderId, T0);
    ms().setOrderPaymentTerms(orderId, 'Üç taksit');
    expect(order().paymentTerms).toBe('Üç taksit');
  });

  it('en az bir imza varsa no-op; anlık görüntü sonradan değişmez', () => {
    ms().lockOrder(orderId, T0);
    ms().setOrderPaymentTerms(orderId, 'İlk şart');
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T1);
    const frozen = JSON.stringify(order().contract!.snapshot);
    expect(order().contract!.snapshot.document.paymentTerms).toBe('İlk şart');

    const before = ms().orders;
    ms().setOrderPaymentTerms(orderId, 'Sonradan değişen');
    expect(ms().orders).toBe(before);
    expect(order().paymentTerms).toBe('İlk şart');
    expect(JSON.stringify(order().contract!.snapshot)).toBe(frozen);
  });
});

describe('müşteri T.C. Kimlik No (P2)', () => {
  it('müşteri imzasında yazılır; boş null; 1-10 hane reddedilir', () => {
    ms().lockOrder(orderId, T0);
    expect(ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, '1234')).toBe(false);
    expect(order().contract).toBeNull();
    expect(ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, '')).toBe(true);
    expect(order().contract!.customerNationalId).toBeNull();
    expect(ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T2, ID)).toBe(true);
    expect(order().contract!.customerNationalId).toBe(ID);
  });

  it('değer verilmezse mevcut kalır; imza yenilemede boşaltılabilir', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, ID);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T2);
    expect(order().contract!.customerNationalId).toBe(ID);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T2, null);
    expect(order().contract!.customerNationalId).toBeNull();
  });

  it('satıcı imzası var olan değeri değiştirmez (değer verilse bile)', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, ID);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T2, '99999999999');
    expect(order().contract!.customerNationalId).toBe(ID);
    // Satıcı önce imzalarsa değer boş doğar.
    ms().unlockOrder(orderId);
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T1, ID);
    expect(order().contract!.customerNationalId).toBeNull();
  });

  it('anlık görüntüde, teklifte ve föy belgesinde yok', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, ID);
    expect(JSON.stringify(order().contract!.snapshot)).not.toContain(ID);
    const input = { order: order(), customer: { name: 'Kazım', address: null, phone: null }, shop: cat().settings, fabrics: [], pleatTypes: [] };
    expect(JSON.stringify(buildOrderDocument(input, 'quote'))).not.toContain(ID);
    expect(JSON.stringify(buildOrderDocument(input, 'production'))).not.toContain(ID);
  });
});
