import { backupStatus, type BackupStatus } from '@shared/domain/backup';
import { useBackupStore } from '../../store/backupStore';
import { useCustomerStore } from '../../store/customerStore';

/** Rail, panel ve şerit aynı durumu okur. Kayıt = arşivliler dahil müşteri (Y6). */
export function useBackupStatus(): BackupStatus {
  const lastBackupAt = useBackupStore((state) => state.lastBackupAt);
  const hasRecords = useCustomerStore((state) => state.customers.length > 0);
  return backupStatus(lastBackupAt, hasRecords, new Date());
}
