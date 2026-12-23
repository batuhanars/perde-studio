import { useCustomerGroupStore } from './customerGroupStore';

describe('customerGroupStore (Müşteri Gruplama §2)', () => {
  it('hepsi açık başlar; kapat ve yeniden aç', () => {
    expect(useCustomerGroupStore.getState().collapsed).toEqual([]);
    useCustomerGroupStore.getState().toggle('completed');
    useCustomerGroupStore.getState().toggle('new');
    expect(useCustomerGroupStore.getState().collapsed).toEqual(['completed', 'new']);
    useCustomerGroupStore.getState().toggle('completed');
    expect(useCustomerGroupStore.getState().collapsed).toEqual(['new']);
  });
});
