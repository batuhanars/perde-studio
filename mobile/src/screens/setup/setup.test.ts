import { defaultShopSettings, type Fabric, type PleatType } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { setReadOnlyMode } from '../../store/writeGate';
import { exampleBill } from '@shared/domain/setupExample';
import {
  EMPTY_SETUP_RECORD,
  isSetupDecidable,
  isStartCardVisible,
  shouldOpenSetup,
  startCardState,
  type SetupData,
} from '@shared/domain/setupState';
import { canContinuePleat, EMPTY_PLEAT_DRAFT, previousStep, saveAllowanceText, savePleatDraft } from './setupSteps';
import { useSetupStore } from './setupStore';

const pleat = { id: 'p', sortIndex: 0, name: 'Sık', ratio: 3, archivedAt: null } as PleatType;
const fabric = (patch: Partial<Fabric> = {}) =>
  ({ id: 'f', category: 'fabric', brand: 'Marka', model: 'Keten', color: null, unit: 'mt', unitPrice: 200, createdAt: '2026', archivedAt: null, ...patch }) as Fabric;
const empty: SetupData = { pleatTypes: [], allowanceCm: null, fabrics: [], jobCount: 0 };
const open = (patch: Partial<Parameters<typeof shouldOpenSetup>[0]> = {}) =>
  shouldOpenSetup({ ready: true, readOnly: false, record: EMPTY_SETUP_RECORD, data: empty, ...patch });

it('ilk eşitleme bitmeden karar verilmez; girişsiz derleme hemen karar verir', () => {
  expect(isSetupDecidable({ authEnabled: true, initialSyncDone: false, awaitingInitialUpload: false })).toBe(false);
  expect(isSetupDecidable({ authEnabled: true, initialSyncDone: true, awaitingInitialUpload: true })).toBe(false);
  expect(isSetupDecidable({ authEnabled: true, initialSyncDone: true, awaitingInitialUpload: false })).toBe(true);
  expect(isSetupDecidable({ authEnabled: false, initialSyncDone: false, awaitingInitialUpload: false })).toBe(true);
});

it('kurulum yalnız üçü de boş, yazabilen ve kapatmamış üyede açılır', () => {
  expect(open()).toBe(true);
  expect(open({ ready: false })).toBe(false);
  expect(open({ readOnly: true })).toBe(false);
  expect(open({ record: { ...EMPTY_SETUP_RECORD, dismissed: true } })).toBe(false);
  expect(open({ data: { ...empty, pleatTypes: [pleat] } })).toBe(false);
  expect(open({ data: { ...empty, allowanceCm: 0 } })).toBe(false);
  expect(open({ data: { ...empty, fabrics: [fabric()] } })).toBe(false);
  expect(open({ data: { ...empty, fabrics: [fabric({ archivedAt: '2026' })] } })).toBe(true);
});

it('kart durumu veriden okunur; hiç eksik görmeyen "Kurulum tamam" görmez', () => {
  expect(startCardState({ ...empty, pleatTypes: [pleat] })).toMatchObject({ priceDone: false, doneCount: 0 });
  const done = startCardState({ pleatTypes: [pleat], allowanceCm: 0, fabrics: [fabric()], jobCount: 1 });
  expect(done).toMatchObject({ allDone: true, doneCount: 3 });
  const visible = (record = EMPTY_SETUP_RECORD, card = done) => isStartCardVisible({ ready: true, readOnly: false, record, card });
  expect(visible()).toBe(false);
  expect(visible({ ...EMPTY_SETUP_RECORD, cardSeen: true })).toBe(true);
  expect(visible({ ...EMPTY_SETUP_RECORD, cardSeen: true, cardClosed: true })).toBe(false);
  expect(visible(EMPTY_SETUP_RECORD, startCardState(empty))).toBe(true);
  expect(isStartCardVisible({ ready: true, readOnly: true, record: EMPTY_SETUP_RECORD, card: startCardState(empty) })).toBe(false);
});

it('kayıt üye başınadır: bir üyenin kapatması öbürünü etkilemez', () => {
  useSetupStore.setState({ records: {} });
  useSetupStore.getState().patch('a', { dismissed: true });
  expect(useSetupStore.getState().records?.a.dismissed).toBe(true);
  expect(useSetupStore.getState().records?.b).toBeUndefined();
});

it('pile adımı hemen yazar; geri dönüp boş formla geçmek ikinci kayıt açmaz', () => {
  setReadOnlyMode(false);
  useCatalogStore.setState({ pleatTypes: [], settings: defaultShopSettings() });
  expect(canContinuePleat(EMPTY_PLEAT_DRAFT)).toBe(false);
  expect(canContinuePleat({ name: 'Sık', ratio: '' })).toBe(false);
  const draft = { name: 'Sık', ratio: '2,5' };
  expect(canContinuePleat(draft)).toBe(true);
  expect(savePleatDraft(draft)).toBe(true);
  expect(canContinuePleat(EMPTY_PLEAT_DRAFT)).toBe(true);
  expect(savePleatDraft(EMPTY_PLEAT_DRAFT)).toBe(true);
  expect(canContinuePleat(draft)).toBe(false); // aynı ad
  expect(useCatalogStore.getState().pleatTypes).toHaveLength(1);
  saveAllowanceText('0');
  expect(useCatalogStore.getState().settings.fabricAllowanceCm).toBe(0);
  expect(previousStep('allowance')).toBe('pleat');
  expect(previousStep('welcome')).toBeNull();
});

it('örnek hesap: kumaşta pile ve pay, mekanikte m²; eksik bilgi soru işareti', () => {
  const settings = { ...defaultShopSettings(), fabricAllowanceCm: 20 };
  const bill = exampleBill([fabric()], [pleat], settings);
  expect(bill.rows.map((row) => row.value)).toEqual(['600 cm', '20 cm', '6,20 mt', '200 TL / mt']);
  expect(bill).toMatchObject({ total: '1.240 TL', complete: true, mechanical: false });

  const mechanical = exampleBill([fabric({ category: 'mechanical', unit: 'm2', unitPrice: 900 })], [], defaultShopSettings());
  expect(mechanical).toMatchObject({ mechanical: true, total: '4.680 TL', complete: true });

  const missing = exampleBill([], [], defaultShopSettings());
  expect(missing.rows.map((row) => row.value)).toEqual(['?', '?', '?', '?']);
  expect(missing).toMatchObject({ total: '?', complete: false });
});
