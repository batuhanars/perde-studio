import { create } from 'zustand';

/**
 * Son yedek tarihi (F1-11 contract §4). Domain DEĞİL: kalıcılık fark
 * aboneliğine bağlanmaz. Veritabanına `persistence/backup.ts` yazar, bu store'u
 * eylem günceller.
 */
interface BackupStore {
  lastBackupAt: string | null;
  setLastBackupAt: (at: string | null) => void;
}

export const useBackupStore = create<BackupStore>((set) => ({
  lastBackupAt: null,
  setLastBackupAt: (at) => set({ lastBackupAt: at }),
}));
