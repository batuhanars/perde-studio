import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useBackupActions } from '../../backup/useBackupActions';
import { useBackupStatus } from '../../backup/useBackupStatus';

/**
 * Yedek hatırlatma şeridi (contract §6c, Y6): kapatılamaz, yedek alınınca
 * kendiliğinden kalkar. Düğme doğrudan §5a'yı başlatır (panel açmadan).
 */
export function BackupReminderBar() {
  const status = useBackupStatus();
  const { busy, takeBackup } = useBackupActions();
  if (!status.due) return null;

  const text = status.kind === 'taken' ? `${status.days} gündür yedek alınmadı.` : 'Henüz yedek alınmadı.';

  return (
    <View className="flex-row items-center justify-between border-b border-eksik-border bg-eksik-bg px-6" style={{ height: 56 }}>
      <AppText variant="body" className="font-sans-semibold text-[15.5px] text-eksik-dark">
        {text}
      </AppText>
      <Pressable
        onPress={takeBackup}
        disabled={busy !== null}
        accessibilityLabel="Yedek Al"
        className={busy !== null ? 'justify-center rounded-[10px] bg-primary/40 px-[18px]' : 'justify-center rounded-[10px] bg-primary px-[18px]'}
        style={{ height: 44 }}
      >
        <AppText variant="body" className="font-sans-bold text-[15.5px] text-white">
          {busy === 'backup' ? 'Hazırlanıyor…' : 'Yedek Al'}
        </AppText>
      </Pressable>
    </View>
  );
}
