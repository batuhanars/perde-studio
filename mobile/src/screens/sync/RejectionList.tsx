import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { readRejectionLookup } from '../../persistence/rejectionLookup';
import { getAppDb } from '../../persistence/startPersistence';
import { useSyncStore } from '../../store/syncStore';
import { rejectionText } from './syncTexts';

/** Gönderilemeyen değişiklikler. Satırın ne olduğu yerel veriden okunur: yalnız görünürken ve liste değişince. */
export function RejectionList({ visible }: { visible: boolean }) {
  const rejections = useSyncStore((state) => state.rejections);
  const views = useMemo(
    () => (visible ? rejections.map((item) => ({ item, view: rejectionText(item, readRejectionLookup(getAppDb(), item.table, item.id)) })) : []),
    [visible, rejections],
  );
  if (views.length === 0) return null;

  return (
    <View className="gap-2">
      <AppText variant="body" className="font-sans-bold text-[15px] text-text-secondary">
        Gönderilemeyen değişiklikler
      </AppText>
      {views.map(({ item, view }) => (
        <View
          key={`${item.table}:${item.id}`}
          className="flex-row items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg p-3"
        >
          <View className="flex-1 gap-1">
            <AppText variant="body" className="font-sans-semibold text-[15px] text-danger-fg">
              {view.text}
            </AppText>
            {view.detail !== null && (
              <AppText variant="body" className="font-sans-medium text-[12.5px] text-text-muted">
                {view.detail}
              </AppText>
            )}
          </View>
          <Pressable
            onPress={() => useSyncStore.getState().acknowledgeRejection(item.id, item.table)}
            accessibilityLabel="Tamam"
            className="items-center justify-center rounded-[10px] border-[1.5px] border-line-strong bg-white px-[18px]"
            style={{ height: 44 }}
          >
            <AppText variant="body" className="font-sans-bold text-[15.5px] text-text">
              Tamam
            </AppText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
