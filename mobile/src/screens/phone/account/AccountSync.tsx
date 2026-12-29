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
import { CardTitle } from './CardTitle';

const TONE_CLASS = { error: 'text-danger-fg', warn: 'text-eksik-text', neutral: 'text-text' } as const;

/** Senkron durumu (tabletteki panelin mantığı): durum, son eşitleme, "Şimdi Eşitle", gönderilemeyenler. */
export function AccountSync() {
  const syncMode = useSyncMode();
  const line = useSyncPanelLine();
  const lastSuccessAt = useSyncStore((state) => state.lastSuccessAt);
  const awaiting = useSyncStore((state) => state.awaitingInitialUpload);
  const isOwner = useAuthStore((state) => state.status?.role === 'owner');
  const { syncing, disabled, syncNow, startInitialUpload } = useSyncActions();
  useRefreshPendingOnMount(syncMode);
  if (!syncMode) return null;

  return (
    <View className="gap-2 rounded-[14px] border border-line-softer bg-white p-4">
      <CardTitle icon="sync">Senkron</CardTitle>
      {line.text !== null && <AppText className={`font-sans-bold ${TONE_CLASS[line.tone]}`}>{line.text}</AppText>}
      {lastSuccessAt !== null && <AppText variant="subtitle">{`Son eşitleme: ${formatSyncTime(lastSuccessAt, new Date())}`}</AppText>}
      {awaiting && !isOwner ? (
        <AppText variant="subtitle">{SYNC_BAR_TEXT.staffWait}</AppText>
      ) : (
        <PhoneButton
          label={syncing ? 'Gönderiliyor…' : awaiting ? 'Buluta Gönder' : 'Şimdi Eşitle'}
          disabled={disabled}
          onPress={awaiting ? startInitialUpload : syncNow}
        />
      )}
      <RejectionList visible />
    </View>
  );
}
