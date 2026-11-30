import { create } from 'zustand';

/** Senkron panelinin açık/kapalı durumu: rail satırı ve şerideki "Ayrıntı" aynı paneli açar (Senkron K4c). */
interface SyncPanelStore {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useSyncPanelStore = create<SyncPanelStore>((set) => ({ open: false, setOpen: (open) => set({ open }) }));
