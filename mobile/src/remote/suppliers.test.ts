import { listSuppliers, pushSuppliers } from './suppliers';

const mockPush = jest.fn();
jest.mock('./sync/transport', () => ({ createRemoteTransport: () => ({ push: (payload: unknown) => mockPush(payload) }) }));
const mockRows = jest.fn();
jest.mock('./client', () => ({
  getClient: () => ({
    from: (table: string) => ({ select: () => ({ eq: () => ({ abortSignal: () => mockRows(table) }) }) }),
  }),
}));

it('tedarikçiler ve marka bağları okunur', async () => {
  mockRows.mockImplementation(async (table: string) => ({
    data: table === 'suppliers' ? [{ id: 's1', name: 'Örnek', tax_office: 'Merkez' }] : [{ id: 'b1', supplier_id: 's1' }, { id: 'b2' }],
    error: null,
  }));
  const data = await listSuppliers();
  expect(data.suppliers).toMatchObject([{ id: 's1', name: 'Örnek', taxOffice: 'Merkez' }]);
  expect([...data.brandSupplierIds]).toEqual([['b1', 's1']]);
});

it('okuma hatası RemoteFailure olur', async () => {
  mockRows.mockResolvedValue({ data: null, error: { message: 'TypeError: Network request failed' } });
  await expect(listSuppliers()).rejects.toMatchObject({ kind: 'network' });
});

it('tek satır reddi başarı sayılmaz; yetki ve ağ hatası ayrılır', async () => {
  const payload = { tables: {} };
  mockPush.mockResolvedValueOnce({ accepted: [], rejected: [] });
  await expect(pushSuppliers(payload)).resolves.toBeNull();
  mockPush.mockResolvedValueOnce({ accepted: [{ table: 'suppliers', id: 's1' }], rejected: [{ table: 'brands', id: 'b1', reason: 'invalid' }] });
  await expect(pushSuppliers(payload)).resolves.toBe('rejected');
  mockPush.mockResolvedValueOnce({ accepted: [], rejected: [{ table: 'suppliers', id: 's1', reason: 'permission' }] });
  await expect(pushSuppliers(payload)).resolves.toBe('forbidden');
  mockPush.mockRejectedValueOnce(new Error('Network request failed'));
  await expect(pushSuppliers(payload)).resolves.toBe('network');
});
