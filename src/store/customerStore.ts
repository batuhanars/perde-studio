import { create } from 'zustand';

import type { Customer } from '../domain/customer';
import { newId } from '../lib/id';
import { normalizeOptionalText } from '../lib/text';

/** "Yeni Müşteri" kutusunun ham girdisi — üç alan da düz metin (contract §7a-3). */
interface NewCustomerInput {
  name: string;
  phone: string;
  address: string;
}

interface CustomerStore {
  customers: Customer[];
  /**
   * Yeni müşteri ekler (F1-1). Ad zorunlu — kırpma sonrası boşsa müşteri
   * OLUŞTURULMAZ ve `null` döner (contract §7a-3: "boş adla müşteri
   * oluşmaz", FAZ0 §7b'nin "boş adlı oda oluşmaz" kuralının aynısı).
   * Telefon/adres boşsa `null`a düşer (CLAUDE.md kural 1: boş alan `null`,
   * `""` değil). Başarılıysa yeni müşterinin id'sini döndürür.
   */
  addCustomer: (input: NewCustomerInput) => string | null;
  /**
   * Var olan müşteriyi günceller (F1-1'in "U"su, Sipariş Akışı Tur 1b,
   * contract §7a-3: "Düzenleme aynı kutudur"). Ad kuralı `addCustomer`le
   * birebir aynı: kırpma sonrası boşsa GÜNCELLEME UYGULANMAZ, `false` döner
   * (CLAUDE.md kural 1 — boş alan `null`, `""` değil — aynen `addCustomer`de
   * olduğu gibi telefon/adrese de uygulanır). `id` yoksa da `false` döner
   * (sınır durumu: silinmiş/hiç var olmamış müşteri).
   */
  updateCustomer: (id: string, input: NewCustomerInput) => boolean;
  /**
   * Açılışta veritabanından yüklenen müşterileri store'a koyar (Kalıcılık
   * contract §4). Kullanıcı eylemi değil: yazım üretmez (kalıcılık katmanı
   * son yazılmış durumu aynı diziye kurar, abonelik hydrate'ten SONRA açılır).
   */
  hydrateCustomers: (customers: Customer[]) => void;
}

export const useCustomerStore = create<CustomerStore>((set, get) => ({
  customers: [],

  addCustomer: (input) => {
    const name = normalizeOptionalText(input.name);
    if (name === null) return null; // boş/yalnız-boşluk ad: reddedilir

    const id = newId();
    const customer: Customer = {
      id,
      name,
      phone: normalizeOptionalText(input.phone),
      address: normalizeOptionalText(input.address),
      createdAt: new Date().toISOString(),
      archivedAt: null,
    };
    set((state) => ({ customers: [...state.customers, customer] }));
    return id;
  },

  updateCustomer: (id, input) => {
    const name = normalizeOptionalText(input.name);
    if (name === null) return false; // boş/yalnız-boşluk ad: reddedilir

    const exists = get().customers.some((customer) => customer.id === id);
    if (!exists) return false;

    set((state) => ({
      customers: state.customers.map((customer) =>
        customer.id === id
          ? {
              ...customer,
              name,
              phone: normalizeOptionalText(input.phone),
              address: normalizeOptionalText(input.address),
            }
          : customer
      ),
    }));
    return true;
  },

  hydrateCustomers: (customers) => set({ customers }),
}));
