import { create } from 'zustand';

import type { CustomerGroupKey } from '@shared/domain/customerStatus';

interface CustomerGroupStore {
  /** Kapatılan gruplar. Kalıcı değil: uygulama yeniden açılınca hepsi açık başlar. */
  collapsed: readonly CustomerGroupKey[];
  toggle: (key: CustomerGroupKey) => void;
}

/** Müşteri listesinde açık/kapalı gruplar (Müşteri Gruplama §2): ekran sökülse de oturum boyunca korunur. */
export const useCustomerGroupStore = create<CustomerGroupStore>((set) => ({
  collapsed: [],
  toggle: (key) =>
    set((state) => ({
      collapsed: state.collapsed.includes(key) ? state.collapsed.filter((item) => item !== key) : [...state.collapsed, key],
    })),
}));
