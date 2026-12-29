import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useSyncMode } from '../../../store/syncMode';
import { SYNC_BAR_TEXT, staleBarText, type SyncBar } from '../../sync/syncTexts';
import { useSyncActions } from '../../sync/useSyncActions';
import { useRefreshPendingOnMount, useSyncBar } from '../../sync/useSyncStatus';
import { PhoneButton } from '../PhoneButton';

const barText = (bar: SyncBar): string => {
  if (bar.kind === 'stale') return staleBarText(bar.days);
  return bar.kind === 'staff_wait' ? SYNC_BAR_TEXT.staffWait : SYNC_BAR_TEXT[bar.kind];
};

/** Senkron uyarısı (tabletteki `SyncReminderBar` ile aynı koşul): metin üstte, düğme altta. */
export function PhoneSyncBar({ onDetails }: { onDetails: () => void }) {
  const syncMode = useSyncMode();
  useRefreshPendingOnMount(syncMode);
  const bar = useSyncBar();
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();
  if (!syncMode || bar === null) return null;

  return (
    <View className="gap-2 rounded-xl border border-eksik-border bg-eksik-bg p-3">
      <AppText className="font-sans-semibold text-[15px] text-eksik-dark">{barText(bar)}</AppText>
      {bar.kind === 'rejected' && <PhoneButton label="Ayrıntı" onPress={onDetails} />}
      {(bar.kind === 'initial' || bar.kind === 'stale') && (
        <PhoneButton
          label={syncing ? 'Gönderiliyor…' : bar.kind === 'initial' ? 'Buluta Gönder' : 'Şimdi Gönder'}
          disabled={disabled}
          onPress={bar.kind === 'initial' ? startInitialUpload : syncNow}
        />
      )}
    </View>
  );
}
