import {
  createSupplier,
  editSupplier,
  filterSupplierRows,
  isTaxNumberValid,
  mergedSupplierId,
  supplierRows,
  type SupplierInput,
} from '../domain/supplier';
import type { Brand } from '../domain/brand';
import { fromCloud } from './mapping';
import { supplierDataFromPull, supplierPayload, withSupplierLink } from './supplierWrite';

const input = (patch: Partial<SupplierInput> = {}): SupplierInput => ({
  name: 'Örnek Kumaş',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  taxOffice: '',
  taxNumber: '',
  note: '',
  ...patch,
});

const brand = (id: string, patch: Partial<Brand> = {}): Brand => ({
  id,
  name: id,
  supplierName: null,
  phone: null,
  email: null,
  address: null,
  note: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  archivedAt: null,
  ...patch,
});

const created = (patch: Partial<SupplierInput> = {}, id = 's1') => {
  const result = createSupplier(input(patch), [], '2026-12-30T00:00:00.000Z', id);
  if (!result.ok) throw new Error(result.reason);
  return result.supplier;
};

describe('tedarikçi kuralları', () => {
  test('vergi numarası boş, 10 ya da 11 hane', () => {
    expect(['', '1234567890', '12345678901'].every(isTaxNumberValid)).toBe(true);
    expect(['123456789', '123456789012', '12345abcde'].some(isTaxNumberValid)).toBe(false);
  });

  test('ad zorunlu; e-posta ve vergi numarası denetlenir', () => {
    expect(createSupplier(input({ name: '  ' }), [], '', 'x')).toEqual({ ok: false, reason: 'empty' });
    expect(createSupplier(input({ email: 'yok' }), [], '', 'x')).toEqual({ ok: false, reason: 'email' });
    expect(createSupplier(input({ taxNumber: '12' }), [], '', 'x')).toEqual({ ok: false, reason: 'taxNumber' });
    expect(created({ phone: ' ' }).phone).toBeNull();
  });

  test('aynı katlanmış ad uyarı olarak döner, kendisi sayılmaz', () => {
    const first = created({ name: 'İpek Tekstil' });
    const second = createSupplier(input({ name: 'IPEK TEKSTİL' }), [first], '', 's2');
    expect(second.ok && second.sameName?.id).toBe('s1');
    const same = editSupplier(first, input({ name: 'İpek Tekstil' }), [first]);
    expect(same.ok && same.sameName).toBeNull();
  });

  test('marka sayısı ve Türkçe arama', () => {
    const rows = supplierRows(
      [created({ name: 'Şahin Tekstil' }, 'a'), created({ name: 'Örnek', taxNumber: '1234567890' }, 'b')],
      [brand('m1'), brand('m2')],
      new Map([
        ['m1', 'a'],
        ['m2', 'a'],
        ['silinmis', 'b'],
      ]),
    );
    expect(rows.map((row) => [row.supplier.id, row.brandCount])).toEqual([
      ['b', 0],
      ['a', 2],
    ]);
    expect(filterSupplierRows(rows, 'sahin').map((row) => row.supplier.id)).toEqual(['a']);
    expect(filterSupplierRows(rows, '45678').map((row) => row.supplier.id)).toEqual(['b']);
  });

  test('birleştirmede kalan marka kazanır', () => {
    const links = new Map([['donor', 's1']]);
    expect(mergedSupplierId(brand('keep'), [brand('donor')], links)).toBe('s1');
    expect(mergedSupplierId(brand('keep', { phone: '1' }), [brand('donor')], links)).toBeNull();
    expect(mergedSupplierId(brand('keep'), [brand('donor')], new Map([...links, ['keep', 's2']]))).toBeNull();
  });
});

describe('tedarikçi yükü', () => {
  const pull = {
    cursor: '1',
    company_settings: null,
    tables: {
      suppliers: [
        { id: 's1', name: 'Örnek', tax_number: '1234567890', created_at: '2026-12-30T00:00:00+00:00', deleted: false },
        { id: 's2', name: '', deleted: true },
      ],
      brands: [
        { id: 'm1', name: 'M', supplier_id: 's1', created_at: '2026-12-01T00:00:00Z', deleted: false },
        { id: 'm2', name: 'N', supplier_id: null, deleted: false },
      ],
    },
  };

  test('panel tedarikçiyi ve bağı okur', () => {
    const data = supplierDataFromPull(pull);
    expect(data.suppliers.map((supplier) => supplier.id)).toEqual(['s1']);
    expect([...data.brandSupplierIds]).toEqual([['m1', 's1']]);
  });

  test('tablet eşlemesi tedarikçi tablosunu ve supplier_id sütununu yok sayar', () => {
    const rows = fromCloud(pull);
    expect(Object.keys(rows)).toEqual(['brands']);
    expect(Object.keys(rows.brands![0].row)).not.toContain('supplier_id');
  });

  test('düzenlemede yalnız değişen sütun gider', () => {
    const before = created();
    expect(supplierPayload({ ...before, phone: '1' }, before).tables.suppliers).toEqual([{ id: 's1', phone: '1' }]);
    expect(supplierPayload(before, before)).toEqual({ tables: {} });
  });

  test('marka bağı satıra eklenir ya da tek başına gider', () => {
    expect(withSupplierLink({ tables: { brands: [{ id: 'm1', name: 'A' }] } }, 'm1', 's1').tables.brands).toEqual([
      { id: 'm1', name: 'A', supplier_id: 's1' },
    ]);
    expect(withSupplierLink({ tables: {} }, 'm2', null).tables.brands).toEqual([{ id: 'm2', supplier_id: null }]);
  });
});
