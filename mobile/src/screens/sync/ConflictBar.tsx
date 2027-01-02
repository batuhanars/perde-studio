import { useState } from 'react';
import { View } from 'react-native';

import {
  CONFLICT_BUSY_TEXT,
  CONFLICT_DELETE_LABEL,
  CONFLICT_KEEP_LABEL,
  conflictDeleteConfirm,
  conflictText,
  type SyncConflict,
} from '@shared/sync/conflicts';
import { AppText } from '../../components/ui/AppText';
import { AppAlert } from '../../store/alertStore';
import { useSyncStore } from '../../store/syncStore';
import { PhoneButton } from '../phone/PhoneButton';

const FAILURE_TEXT = {
  busy: CONFLICT_BUSY_TEXT,
  offline: 'İnternet bağlantısı yok. Bağlanınca tekrar deneyin.',
  failed: 'İşlem tamamlanamadı. Tekrar deneyin.',
} as const;

/** Silinen müşteriye/odaya başka cihazdan kayıt geldi: cevaplanana kadar durur. Sorular sırayla gösterilir. */
export function ConflictBar({ inset = false }: { inset?: boolean }) {
  const conflict = useSyncStore((state) => state.conflicts[0]);
  const [busy, setBusy] = useState(false);
  if (conflict === undefined) return null;

  const answer = async (target: SyncConflict, remove: boolean) => {
    setBusy(true);
    const outcome = await useSyncStore.getState().resolveConflict(target.id, remove);
    setBusy(false);
    if (outcome !== 'done') AppAlert.alert(FAILURE_TEXT[outcome]);
  };
  const askDelete = () => {
    const { title, message } = conflictDeleteConfirm(conflict);
    AppAlert.alert(title, message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => void answer(conflict, true) },
    ]);
  };

  return (
    <View className={`gap-2 border-eksik-border bg-eksik-bg p-3 ${inset ? 'border-b px-6' : 'rounded-xl border'}`}>
      <AppText className="font-sans-semibold text-[15px] text-eksik-dark">{conflictText(conflict)}</AppText>
      <View className="flex-row gap-2">
        <PhoneButton label={CONFLICT_KEEP_LABEL} disabled={busy} grow={!inset} onPress={() => void answer(conflict, false)} />
        <PhoneButton label={CONFLICT_DELETE_LABEL} tone="danger" disabled={busy} grow={!inset} onPress={askDelete} />
      </View>
    </View>
  );
}
