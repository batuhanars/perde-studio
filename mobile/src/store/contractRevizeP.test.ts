import { buildContractSnapshot, contractReopenNotice, type ContractSnapshotInput } from '@shared/domain/contract';
import { buildOrderDocument } from '@shared/domain/document';
import type { Signature } from '@shared/domain/signature';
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

describe('unlockOrder keepContract (P3)', () => {
  function signedBoth() {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T1, ID);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T2);
  }

  it('keepContract verilmemiş ya da false: bugünkü davranış (sözleşme silinir)', () => {
    signedBoth();
    ms().unlockOrder(orderId);
    expect(order().lockedAt).toBeNull();
    expect(order().contract).toBeNull();

    signedBoth();
    ms().unlockOrder(orderId, { keepContract: false });
    expect(order().contract).toBeNull();
  });

  it('keepContract true: kilit kalkar, imzalar ve görüntü aynı kalır, reopenedAt dolar', () => {
    signedBoth();
    const before = order().contract!;
    ms().unlockOrder(orderId, { keepContract: true, at: '2026-11-05T09:30:00.000Z' });
    expect(order().lockedAt).toBeNull();
    const after = order().contract!;
    expect(after.snapshot).toBe(before.snapshot);
    expect(after.customerSignature).toBe(before.customerSignature);
    expect(after.sellerSignature).toBe(before.sellerSignature);
    expect(after.customerSignedAt).toBe(T1);
    expect(after.sellerSignedAt).toBe(T2);
    expect(after.customerNationalId).toBe(ID);
    expect(after.reopenedAt).toBe('2026-11-05T09:30:00.000Z');
  });

  it('sipariş değişince sözleşme görüntüsü aynı kalır; imzalıyken ödeme şartı yazılmaz', () => {
    ms().setOrderPaymentTerms(orderId, 'İlk şart');
    signedBoth();
    const frozen = JSON.stringify(order().contract!.snapshot);
    ms().unlockOrder(orderId, { keepContract: true });
    ms().setOrderNote(orderId, 'yeni not');
    ms().setOrderDiscountDivisor(orderId, 1.2);
    ms().setOrderPaymentTerms(orderId, 'Değişen');
    expect(order().note).toBe('yeni not');
    expect(order().discountDivisor).toBe(1.2);
    expect(order().paymentTerms).toBe('İlk şart');
    expect(JSON.stringify(order().contract!.snapshot)).toBe(frozen);
  });

  it('lockOrder sözleşmeye ve reopenedAt e dokunmaz; yeniden açışta son açılış yazılır', () => {
    signedBoth();
    ms().unlockOrder(orderId, { keepContract: true, at: '2026-11-05T09:00:00.000Z' });
    const reopened = order().contract!;
    ms().lockOrder(orderId, T2);
    expect(order().contract).toBe(reopened);
    expect(order().contract!.reopenedAt).toBe('2026-11-05T09:00:00.000Z');
    ms().unlockOrder(orderId, { keepContract: true, at: '2026-11-06T09:00:00.000Z' });
    expect(order().contract!.reopenedAt).toBe('2026-11-06T09:00:00.000Z');
  });

  it('"İmzaları Sil ve Aç" reopenedAt ve TC yi de götürür; yeniden kilit + imza sıfırdan', () => {
    signedBoth();
    ms().unlockOrder(orderId, { keepContract: true });
    ms().lockOrder(orderId, T2);
    ms().unlockOrder(orderId);
    expect(order().contract).toBeNull();
    ms().lockOrder(orderId, T2);
    ms().signContract(orderId, 'customer', SIG, liveSnapshot(), T2);
    expect(order().contract).toMatchObject({ customerNationalId: null, reopenedAt: null });
  });

  it('sözleşmesiz siparişte keepContract kilidi açar, sözleşme oluşmaz; kilitsizde no-op', () => {
    ms().lockOrder(orderId, T0);
    ms().unlockOrder(orderId, { keepContract: true });
    expect(order().lockedAt).toBeNull();
    expect(order().contract).toBeNull();
    const before = ms().orders;
    ms().unlockOrder(orderId, { keepContract: true });
    expect(ms().orders).toBe(before);
  });

  it('kilitsiz siparişte signContract hâlâ no-op (koruma aynı)', () => {
    signedBoth();
    ms().unlockOrder(orderId, { keepContract: true });
    const before = ms().orders;
    expect(ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T2)).toBe(false);
    expect(ms().orders).toBe(before);
  });
});

describe('contractReopenNotice (P3)', () => {
  it('reopenedAt doluysa tam metin; boş ya da sözleşmesizse null', () => {
    ms().lockOrder(orderId, T0);
    ms().signContract(orderId, 'seller', SIG, liveSnapshot(), T1);
    expect(contractReopenNotice(order().contract)).toBeNull();
    expect(contractReopenNotice(null)).toBeNull();
    ms().unlockOrder(orderId, { keepContract: true, at: '2026-11-05T09:30:00.000Z' });
    const text = contractReopenNotice(order().contract)!;
    expect(text).toMatch(/^Sipariş imzadan sonra düzenlemeye açıldı · \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}\. Sözleşme imzalandığı haliyle duruyor\.$/);
    expect(text).toContain('05.11.2026');
  });
});
