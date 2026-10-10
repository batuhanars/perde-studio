import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatBackupAge, formatBackupDate } from '../../../domain/backup';
import { useBackupStore } from '../../../store/backupStore';
import { type BackupBusy } from '../useBackupActions';
import { useBackupStatus } from '../useBackupStatus';

/** Düğme yüksekliği (contract §6b: 52). */
const BUTTON_HEIGHT = 52;

interface BackupPanelContentProps {
  busy: BackupBusy;
  onTakeBackup: () => void;
  onRestoreBackup: () => void;
}

/**
 * Yedekleme panelinin içeriği (contract §6b). Ayrı component: ileride Ayarlar
 * ekranı gelince bir kart olarak taşınabilir (Y7).
 */
export function BackupPanelContent({ busy, onTakeBackup, onRestoreBackup }: BackupPanelContentProps) {
  const lastBackupAt = useBackupStore((state) => state.lastBackupAt);
  const status = useBackupStatus();
  const disabled = busy !== null;

  return (
    <View className="gap-4 p-6">
      <View className="gap-1">
        <AppText variant="body" className="font-sans-bold text-[17px] text-text">
          {lastBackupAt === null ? 'Henüz yedek alınmadı.' : `Son yedek: ${formatBackupDate(lastBackupAt)}`}
        </AppText>
        {status.due ? (
          <AppText variant="body" className="font-sans-medium text-[15px] text-eksik-text">
            Yedek almanın zamanı geldi.
          </AppText>
        ) : status.kind === 'taken' ? (
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            {formatBackupAge(status.days)}
          </AppText>
        ) : null}
      </View>

      <AppText variant="body" className="font-sans-medium text-[15px] text-text-secondary">
        Yedek, bütün müşteri ve siparişleri tek bir dosyaya kaydeder. Dosyayı tabletin dışında bir yere koy (Drive, iCloud ya da
        bilgisayar); tablet bozulursa buradan geri yüklenir.
      </AppText>

      <Pressable
        onPress={onTakeBackup}
        disabled={disabled}
        accessibilityLabel="Yedek Al"
        className={disabled ? 'items-center justify-center rounded-xl bg-primary/40' : 'items-center justify-center rounded-xl bg-primary'}
        style={{
          height: BUTTON_HEIGHT,
          shadowColor: '#0B5D56',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 1,
          shadowRadius: 0,
          elevation: 2,
        }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-white">
          {busy === 'backup' ? 'Hazırlanıyor…' : 'Yedek Al'}
        </AppText>
      </Pressable>

      <Pressable
        onPress={onRestoreBackup}
        disabled={disabled}
        accessibilityLabel="Yedekten Geri Yükle"
        className={
          disabled
            ? 'items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white opacity-50'
            : 'items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white'
        }
        style={{ height: BUTTON_HEIGHT }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-text">
          {busy === 'restore' ? 'Geri yükleniyor…' : 'Yedekten Geri Yükle'}
        </AppText>
      </Pressable>
    </View>
  );
}
