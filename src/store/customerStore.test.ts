import { useCustomerStore } from './customerStore';

function resetStore() {
  useCustomerStore.setState({ customers: [] });
}

describe('customerStore', () => {
  beforeEach(resetStore);

  it('geçerli adla müşteri ekler ve id döner', () => {
    const { addCustomer } = useCustomerStore.getState();

    const id = addCustomer({ name: 'Kazım Yıldırım', phone: '', address: '' });

    expect(id).not.toBeNull();
    const created = useCustomerStore.getState().customers[0];
    expect(created.id).toBe(id);
    expect(created.name).toBe('Kazım Yıldırım');
  });

  it('adı kırpar', () => {
    const { addCustomer } = useCustomerStore.getState();

    addCustomer({ name: '  Ayşe Çetin  ', phone: '', address: '' });

    expect(useCustomerStore.getState().customers[0].name).toBe('Ayşe Çetin');
  });

  it('boş ad reddedilir, müşteri eklenmez', () => {
    const { addCustomer } = useCustomerStore.getState();

    const id = addCustomer({ name: '', phone: '0532 111 22 33', address: '' });

    expect(id).toBeNull();
    expect(useCustomerStore.getState().customers).toHaveLength(0);
  });

  it('yalnız boşluktan oluşan ad reddedilir', () => {
    const { addCustomer } = useCustomerStore.getState();

    const id = addCustomer({ name: '   ', phone: '', address: '' });

    expect(id).toBeNull();
    expect(useCustomerStore.getState().customers).toHaveLength(0);
  });

  it('boş telefon ve adres null olarak saklanır, boş string değil', () => {
    const { addCustomer } = useCustomerStore.getState();

    addCustomer({ name: 'Kazım Yıldırım', phone: '', address: '   ' });

    const created = useCustomerStore.getState().customers[0];
    expect(created.phone).toBeNull();
    expect(created.address).toBeNull();
  });

  it('dolu telefon ve adres kırpılarak saklanır', () => {
    const { addCustomer } = useCustomerStore.getState();

    addCustomer({ name: 'Kazım Yıldırım', phone: ' 0532 111 22 33 ', address: ' Merkez Mah. ' });

    const created = useCustomerStore.getState().customers[0];
    expect(created.phone).toBe('0532 111 22 33');
    expect(created.address).toBe('Merkez Mah.');
  });

  it('birden fazla müşteri benzersiz id ile eklenir', () => {
    const { addCustomer } = useCustomerStore.getState();

    addCustomer({ name: 'Ali', phone: '', address: '' });
    addCustomer({ name: 'Veli', phone: '', address: '' });
    addCustomer({ name: 'Ayşe', phone: '', address: '' });

    const ids = useCustomerStore.getState().customers.map((customer) => customer.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('createdAt geçerli bir ISO tarihidir', () => {
    const { addCustomer } = useCustomerStore.getState();

    addCustomer({ name: 'Kazım Yıldırım', phone: '', address: '' });

    const created = useCustomerStore.getState().customers[0];
    expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false);
  });
});
