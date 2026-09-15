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

describe('customerStore.updateCustomer', () => {
  beforeEach(resetStore);

  function seedCustomer(): string {
    const { addCustomer } = useCustomerStore.getState();
    return addCustomer({ name: 'Kazım Yıldırım', phone: '0532 111 22 33', address: 'Merkez Mah.' })!;
  }

  it('ad/telefon/adresi günceller, true döner', () => {
    const id = seedCustomer();
    const { updateCustomer } = useCustomerStore.getState();

    const ok = updateCustomer(id, { name: 'Ahmet Yıldırım', phone: '0533 999 88 77', address: 'Yeni Mah.' });

    expect(ok).toBe(true);
    const updated = useCustomerStore.getState().customers[0];
    expect(updated.name).toBe('Ahmet Yıldırım');
    expect(updated.phone).toBe('0533 999 88 77');
    expect(updated.address).toBe('Yeni Mah.');
  });

  it('id değişmez, createdAt değişmez', () => {
    const id = seedCustomer();
    const before = useCustomerStore.getState().customers[0];
    const { updateCustomer } = useCustomerStore.getState();

    updateCustomer(id, { name: 'Ahmet Yıldırım', phone: '', address: '' });

    const after = useCustomerStore.getState().customers[0];
    expect(after.id).toBe(before.id);
    expect(after.createdAt).toBe(before.createdAt);
  });

  it('adı kırpar', () => {
    const id = seedCustomer();
    const { updateCustomer } = useCustomerStore.getState();

    updateCustomer(id, { name: '  Ayşe Çetin  ', phone: '', address: '' });

    expect(useCustomerStore.getState().customers[0].name).toBe('Ayşe Çetin');
  });

  it('boş ad reddedilir, müşteri değişmeden kalır, false döner', () => {
    const id = seedCustomer();
    const { updateCustomer } = useCustomerStore.getState();

    const ok = updateCustomer(id, { name: '', phone: '0533 999 88 77', address: '' });

    expect(ok).toBe(false);
    const customer = useCustomerStore.getState().customers[0];
    expect(customer.name).toBe('Kazım Yıldırım');
    expect(customer.phone).toBe('0532 111 22 33');
  });

  it('boş telefon/adres null olarak saklanır', () => {
    const id = seedCustomer();
    const { updateCustomer } = useCustomerStore.getState();

    updateCustomer(id, { name: 'Kazım Yıldırım', phone: '  ', address: '' });

    const customer = useCustomerStore.getState().customers[0];
    expect(customer.phone).toBeNull();
    expect(customer.address).toBeNull();
  });

  it('var olmayan id için false döner, hiçbir müşteri değişmez', () => {
    seedCustomer();
    const { updateCustomer } = useCustomerStore.getState();

    const ok = updateCustomer('olmayan-id', { name: 'Başka İsim', phone: '', address: '' });

    expect(ok).toBe(false);
    expect(useCustomerStore.getState().customers[0].name).toBe('Kazım Yıldırım');
  });
});
