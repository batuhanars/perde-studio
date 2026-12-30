import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

/** Ekran + bölüm: Bugün'de kapatılan bölüm Takvim'i etkilemez. */
export type SectionId = `${'today' | 'calendar'}.${'appointments' | 'arrivals' | 'other' | 'deliveries' | 'receivables' | 'installations' | 'pendingInstallations'}`;

const STORAGE_KEY = 'perde.collapsedSections';

interface SectionStore {
  /** Kapatılan bölümler; yalnız bu cihazda durur, uygulama yeniden açılınca korunur. */
  collapsed: readonly string[];
  toggle: (id: SectionId) => void;
}

function readCollapsed(): readonly string[] {
  try {
    const value: unknown = JSON.parse(Storage.getItemSync(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch (error) {
    console.warn('Kapalı bölümler okunamadı', error);
    return [];
  }
}

export const useSectionStore = create<SectionStore>((set, get) => ({
  collapsed: readCollapsed(),
  toggle: (id) => {
    const { collapsed } = get();
    const next = collapsed.includes(id) ? collapsed.filter((item) => item !== id) : [...collapsed, id];
    set({ collapsed: next });
    try {
      Storage.setItemSync(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn('Kapalı bölümler saklanamadı', error);
    }
  },
}));
