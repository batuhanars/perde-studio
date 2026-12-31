import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useAuthStore } from '../../../store/authStore';
import { useSyncMode } from '../../../store/syncMode';
import { useSyncStore } from '../../../store/syncStore';
import { RejectionList } from '../../sync/RejectionList';
import { formatSyncTime, SYNC_BAR_TEXT } from '../../sync/syncTexts';
import { useSyncActions } from '../../sync/useSyncActions';
import { useRefreshPendingOnMount, useSyncPanelLine } from '../../sync/useSyncStatus';
import { PhoneButton } from '../PhoneButton';

const TONE = {
  neutral: { box: 'border-ready-border bg-ready-bg', text: 'text-ready-text' },
  warn: { box: 'border-eksik-border bg-eksik-bg', text: 'text-eksik-dark' },
  error: { box: 'border-danger-border bg-danger-bg', text: 'text-danger-fg' },
} as const;

/** Senkron satırı (tabletteki panelin mantığı): durum, son eşitleme, "Eşitle"; gerekirse altında düğme, metin, redler. */
export function SyncRow() {
  const syncMode = useSyncMode();
  const line = useSyncPanelLine();
  const lastSuccessAt = useSyncStore((state) => state.lastSuccessAt);
  const awaiting = useSyncStore((state) => state.awaitingInitialUpload);
  const isOwner = useAuthStore((state) => state.status?.role === 'owner');
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();
  useRefreshPendingOnMount(syncMode);
  if (!syncMode) return null;
  const tone = TONE[line.tone];

  return (
    <View className="gap-2">
      <View className={`flex-row items-center gap-3 rounded-[14px] border p-3 ${tone.box}`}>
        <View className="min-w-0 flex-1">
          <AppText className={`font-sans-bold text-[15px] ${tone.text}`}>{line.text ?? 'Senkron'}</AppText>
          {lastSuccessAt !== null && <AppText variant="subtitle">{`Son eşitleme: ${formatSyncTime(lastSuccessAt, new Date())}`}</AppText>}
        </View>
        {!awaiting && <PhoneButton label={syncing ? 'Gönderiliyor…' : 'Eşitle'} tone="outline" disabled={disabled} onPress={syncNow} />}
      </View>
      {awaiting && !isOwner && <AppText variant="subtitle">{SYNC_BAR_TEXT.staffWait}</AppText>}
      {awaiting && isOwner && (
        <PhoneButton label={syncing ? 'Gönderiliyor…' : 'Buluta Gönder'} disabled={disabled} onPress={startInitialUpload} />
      )}
      <RejectionList visible />
    </View>
  );
}
