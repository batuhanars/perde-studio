import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import type { AppNotification } from '@shared/domain/notifications';
import { formatOrderDateTime } from '@shared/domain/order';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useNotificationStore } from '../../../store/notificationStore';
import { TOUCH } from '../../../theme/layout';
import { listState, NOTIFICATION_TEXT, unreadCount } from '../../notifications/notificationView';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { noticeTarget } from './noticeTarget';

function Row({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const unread = item.readAt === null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? `${NOTIFICATION_TEXT.unread}. ` : ''}${item.title}. ${item.body}`}
      className="flex-row gap-3 border-b border-line px-4 py-3"
      style={{ minHeight: TOUCH.rowMin }}
    >
      {/* Okunmamış yalnız renkle değil: nokta + kalın başlık. */}
      <View className={`mt-2 h-2.5 w-2.5 rounded-full ${unread ? 'bg-primary' : ''}`} />
      <View className="flex-1 gap-0.5">
        <AppText className={`text-[16px] ${unread ? 'font-sans-bold' : 'font-sans-medium'}`}>{item.title}</AppText>
        <AppText className="font-sans-medium text-[14.5px] text-text-secondary">{item.body}</AppText>
        <AppText className="font-sans-medium text-[12.5px] text-text-muted">{formatOrderDateTime(item.createdAt)}</AppText>
      </View>
    </Pressable>
  );
}

/** Bildirimler sayfası (tabletteki zil penceresinin tam ekranı); sağ üstteki zilden açılır. */
export function NotificationsScreen() {
  const router = useRouter();
  const items = useNotificationStore((state) => state.items);
  const loaded = useNotificationStore((state) => state.loaded);
  const error = useNotificationStore((state) => state.error);
  const [missing, setMissing] = useState(false);
  const [pulled, setPulled] = useState(false);
  const state = listState({ count: items.length, loaded, error });
  const { bottom } = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      void useNotificationStore.getState().refresh();
      return () => setMissing(false);
    }, [])
  );

  function open(item: AppNotification) {
    void useNotificationStore.getState().markRead([item.id]);
    const target = noticeTarget(item, useMeasurementStore.getState().orders, istanbulDayKey(Date.now()));
    setMissing(target.kind === 'missing');
    if (target.kind === 'order') router.push(target.href as never);
    if (target.kind === 'today') {
      if (router.canDismiss()) router.dismissAll();
      router.replace(target.href as never);
    }
  }

  async function pull() {
    setPulled(true);
    await useNotificationStore.getState().refresh();
    setPulled(false);
  }

  function empty() {
    if (state.kind === 'error') {
      return (
        <View className="gap-3 p-6">
          <AppText className="text-center font-sans-semibold text-[15px] text-danger-fg">{state.text}</AppText>
          <PhoneButton label={NOTIFICATION_TEXT.retry} tone="outline" onPress={() => void useNotificationStore.getState().refresh()} />
        </View>
      );
    }
    return (
      <AppText variant="subtitle" className="p-6 text-center text-[15px]">
        {state.kind === 'loading' ? NOTIFICATION_TEXT.loading : NOTIFICATION_TEXT.empty}
      </AppText>
    );
  }

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title={NOTIFICATION_TEXT.title} onBack={() => router.back()}>
        {unreadCount(items) > 0 && (
          <PhoneButton label={NOTIFICATION_TEXT.markAll} tone="outline" onPress={() => void useNotificationStore.getState().markAllRead()} />
        )}
      </PhoneHeader>
      {missing && (
        <AppText className="bg-eksik-bg px-4 py-3 font-sans-semibold text-[15px] text-eksik-text">{NOTIFICATION_TEXT.orderMissing}</AppText>
      )}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Row item={item} onPress={() => open(item)} />}
        ListEmptyComponent={empty()}
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      />
    </View>
  );
}
