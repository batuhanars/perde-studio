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
}

export const useCustomerStore = create<CustomerStore>((set) => ({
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
    };
    set((state) => ({ customers: [...state.customers, customer] }));
    return id;
  },
}));
