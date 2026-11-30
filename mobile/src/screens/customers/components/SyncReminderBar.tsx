import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { SYNC_BAR_TEXT, staleBarText } from '../../sync/syncTexts';
import { useSyncPanelStore } from '../../sync/syncPanelStore';
import { useSyncActions } from '../../sync/useSyncActions';
import { useRefreshPendingOnMount, useSyncBar } from '../../sync/useSyncStatus';

/**
 * Senkron hatırlatma şeridi (Senkron K4c, contract §3, §5): `BackupReminderBar`ın yerinde, aynı desen (kehribar
 * zemin, sağda tek düğme). Aynı anda yalnız biri: ilk yükleme bekliyor > 3 günden eski bekleyen > yok.
 */
export function SyncReminderBar() {
  useRefreshPendingOnMount();
  const bar = useSyncBar();
  const onOpenPanel = () => useSyncPanelStore.getState().setOpen(true); // "Ayrıntı": ilk yükleme reddedilince paneli açar
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();
  if (bar === null) return null;

  let text: string;
  let button: { label: string; busyLabel: string | null; onPress: () => void; pending: boolean } | null;
  switch (bar.kind) {
    case 'initial':
      text = SYNC_BAR_TEXT.initial;
      button = { label: 'Buluta Gönder', busyLabel: 'Gönderiliyor…', onPress: startInitialUpload, pending: syncing };
      break;
    case 'rejected':
      text = SYNC_BAR_TEXT.rejected;
      button = { label: 'Ayrıntı', busyLabel: null, onPress: onOpenPanel, pending: false };
      break;
    case 'stale':
      text = staleBarText(bar.days);
      button = { label: 'Şimdi Gönder', busyLabel: 'Gönderiliyor…', onPress: syncNow, pending: syncing };
      break;
    case 'staff_wait':
      text = SYNC_BAR_TEXT.staffWait;
      button = null;
      break;
  }
  const inactive = button !== null && button.busyLabel !== null && disabled;

  return (
    <View className="flex-row items-center justify-between border-b border-eksik-border bg-eksik-bg px-6" style={{ height: 56 }}>
      <AppText variant="body" className="font-sans-semibold text-[15.5px] text-eksik-dark">
        {text}
      </AppText>
      {button !== null && (
        <Pressable
          onPress={button.onPress}
          disabled={inactive}
          accessibilityLabel={button.label}
          className={inactive ? 'justify-center rounded-[10px] bg-primary/40 px-[18px]' : 'justify-center rounded-[10px] bg-primary px-[18px]'}
          style={{ height: 44 }}
        >
          <AppText variant="body" className="font-sans-bold text-[15.5px] text-white">
            {button.pending && button.busyLabel !== null ? button.busyLabel : button.label}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
