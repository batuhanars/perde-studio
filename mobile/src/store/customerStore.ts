import { create } from 'zustand';

import type { Customer } from '@shared/domain/customer';
import { isCustomerInputComplete } from '@shared/domain/customer';
import { newId } from '@shared/lib/id';
import { guardWrites } from './writeGate';

/** "Yeni Müşteri" kutusunun ham girdisi — üç alan da düz metin (contract §7a-3). */
interface NewCustomerInput {
  name: string;
  phone: string;
  address: string;
}

interface CustomerStore {
  customers: Customer[];
  /**
   * Yeni müşteri ekler (F1-1). Ad, telefon ve adres zorunlu — kırpma sonrası
   * biri boşsa müşteri OLUŞTURULMAZ ve `null` döner (Sipariş Akışı §14,
   * Kalıcılık contract §6d; FAZ0 §7b'nin "boş adlı oda oluşmaz" kuralının
   * genişlemesi). Alanlar kırpılarak saklanır. Başarılıysa yeni müşterinin
   * id'sini döndürür.
   */
  addCustomer: (input: NewCustomerInput) => string | null;
  /**
   * Var olan müşteriyi günceller (F1-1'in "U"su, Sipariş Akışı Tur 1b,
   * contract §7a-3: "Düzenleme aynı kutudur"). Kural `addCustomer`le
   * birebir aynı: üçünden biri kırpma sonrası boşsa GÜNCELLEME UYGULANMAZ, `false` döner
   * (telefon ve adres de dahil, §14/3: var olan kaydı telefonu ya da adresi
   * boşaltarak kaydetmek mümkün olmaz). `id` yoksa da `false` döner
   * (sınır durumu: silinmiş/hiç var olmamış müşteri).
   */
  updateCustomer: (id: string, input: NewCustomerInput) => boolean;
  /**
   * Açılışta veritabanından yüklenen müşterileri store'a koyar (Kalıcılık
   * contract §4). Kullanıcı eylemi değil: yazım üretmez (kalıcılık katmanı
   * son yazılmış durumu aynı diziye kurar, abonelik hydrate'ten SONRA açılır).
   */
  hydrateCustomers: (customers: Customer[]) => void;
  /**
   * Müşteriyi arşivler: `archivedAt = at` (K5, silme değil). Zaten arşivliyse
   * damga DEĞİŞMEZ. Siparişlere yayma `archiveCustomer.ts`in işi, ekran bunu
   * doğrudan çağırmaz. Müşteri yoksa `false`.
   */
  archiveCustomerRecord: (id: string, at: string) => boolean;
  /** Müşteriyi arşivden çıkarır (`archivedAt = null`, Arşiv Arama A-f). Yoksa `false`; zaten aktifse `true`, no-op. */
  unarchiveCustomerRecord: (id: string) => boolean;
  /**
   * Müşteri kaydını store'dan çıkarır (Teslim D-f; persister farkı tombstone yazar).
   * Arşiv ve imza engel değildir (Teslim S1b); siparişlere bakmak
   * `deleteCustomer.ts`in işi, ekran bunu doğrudan çağırmaz. Yoksa `false`.
   */
  removeCustomerRecord: (id: string) => boolean;
}

export const useCustomerStore = create<CustomerStore>((set, get) =>
  guardWrites<CustomerStore>(
    {
  customers: [],

  addCustomer: (input) => {
    if (!isCustomerInputComplete(input)) return null; // ad/telefon/adres: biri boşsa reddedilir (§14)
    const name = input.name.trim();

    const id = newId();
    const customer: Customer = {
      id,
      name,
      phone: input.phone.trim(),
      address: input.address.trim(),
      createdAt: new Date().toISOString(),
      archivedAt: null,
    };
    set((state) => ({ customers: [...state.customers, customer] }));
    return id;
  },

  updateCustomer: (id, input) => {
    if (!isCustomerInputComplete(input)) return false; // ad/telefon/adres: biri boşsa reddedilir (§14)
    const name = input.name.trim();

    const exists = get().customers.some((customer) => customer.id === id);
    if (!exists) return false;

    set((state) => ({
      customers: state.customers.map((customer) =>
        customer.id === id
          ? {
              ...customer,
              name,
              phone: input.phone.trim(),
              address: input.address.trim(),
            }
          : customer
      ),
    }));
    return true;
  },

  hydrateCustomers: (customers) => set({ customers }),

  archiveCustomerRecord: (id, at) => {
    const target = get().customers.find((customer) => customer.id === id);
    if (target === undefined) return false;
    if (target.archivedAt !== null) return true; // zaten arşivli: damga korunur
    set((state) => ({
      customers: state.customers.map((customer) => (customer.id === id ? { ...customer, archivedAt: at } : customer)),
    }));
    return true;
  },

  unarchiveCustomerRecord: (id) => {
    const target = get().customers.find((customer) => customer.id === id);
    if (target === undefined) return false;
    if (target.archivedAt === null) return true;
    set((state) => ({
      customers: state.customers.map((customer) => (customer.id === id ? { ...customer, archivedAt: null } : customer)),
    }));
    return true;
  },

  removeCustomerRecord: (id) => {
    const target = get().customers.find((customer) => customer.id === id);
    if (target === undefined) return false;
    set((state) => ({ customers: state.customers.filter((customer) => customer.id !== id) }));
    return true;
  },
},
    {
      allow: ['hydrateCustomers'],
      fallbacks: { addCustomer: null, updateCustomer: false, archiveCustomerRecord: false, unarchiveCustomerRecord: false, removeCustomerRecord: false },
    },
  ),
);
