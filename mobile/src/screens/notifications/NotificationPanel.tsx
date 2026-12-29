import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import type { AppNotification } from '@shared/domain/notifications';
import { formatOrderDateTime } from '@shared/domain/order';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { reminderTapRoute } from '../../notifications/reminderTapTarget';
import { useMeasurementStore } from '../../store/measurementStore';
import { useNotificationStore } from '../../store/notificationStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { calendarNoticeHref, isMessageNotice, listState, NOTIFICATION_TEXT, unreadCount } from './notificationView';

interface NotificationPanelProps {
  visible: boolean;
  onClose: () => void;
  /** Zilin penceredeki yeri (dp): kutu altında, sağ kenarları hizalı açılır. */
  anchor: { bottom: number; right: number };
}

/** Kutunun zile uzaklığı (dp). */
const PANEL_GAP = 8;

/**
 * Bildirim listesi (Tablet N3): zilin altında açılan kutu; dışına dokununca kapanır. Satıra dokunmak okundu yapar ve işin
 * özetini açar; iş bu tablette yoksa kutu açık kalır ve söyler. Takvim hatırlatması takvimi açar; destek cevabı ve
 * duyuru bir yere götürmez.
 */
export function NotificationPanel({ visible, onClose, anchor }: NotificationPanelProps) {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const items = useNotificationStore((state) => state.items);
  const loaded = useNotificationStore((state) => state.loaded);
  const error = useNotificationStore((state) => state.error);
  const [missing, setMissing] = useState(false);

  const state = listState({ count: items.length, loaded, error });
  const unread = unreadCount(items);

  function close() {
    setMissing(false);
    onClose();
  }

  function openItem(item: AppNotification) {
    void useNotificationStore.getState().markRead([item.id]);
    const calendar = calendarNoticeHref(item);
    if (calendar !== null) {
      close();
      // `navigate`: takvim açıkken ikinci bir takvim yığına eklenmez.
      router.navigate(calendar as never);
      return;
    }
    if (isMessageNotice(item)) {
      setMissing(false);
      return;
    }
    const route = reminderTapRoute(useMeasurementStore.getState().orders, { orderId: item.orderId });
    if (route === null) {
      setMissing(true);
      return;
    }
    close();
    router.push(route as never);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      {visible && (
        <View className="flex-1 bg-black/20">
          <Pressable onPress={close} accessible={false} className="absolute inset-0" />
          <View
            className="overflow-hidden rounded-[18px] bg-surface-raised"
            style={{ width: boxWidth, maxHeight: '80%', alignSelf: 'flex-end', marginRight: screenWidth - anchor.right, marginTop: anchor.bottom + PANEL_GAP, elevation: 8 }}
          >
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">{NOTIFICATION_TEXT.title}</AppText>
              <Pressable
                onPress={close}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>

            {unread > 0 && (
              <Pressable
                onPress={() => void useNotificationStore.getState().markAllRead()}
                accessibilityLabel={NOTIFICATION_TEXT.markAll}
                className="items-end justify-center border-b border-line px-5"
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className="font-sans-bold text-[15px] text-primary">
                  {NOTIFICATION_TEXT.markAll}
                </AppText>
              </Pressable>
            )}

            {missing && (
              <AppText variant="body" className="bg-eksik-bg px-5 py-3 font-sans-semibold text-[15px] text-eksik-text">
                {NOTIFICATION_TEXT.orderMissing}
              </AppText>
            )}

            <ScrollView style={{ flexShrink: 1 }}>
              {state.kind === 'loading' || state.kind === 'empty' ? (
                <AppText variant="body" className="p-6 text-center font-sans-medium text-[15px] text-text-secondary">
                  {state.kind === 'loading' ? NOTIFICATION_TEXT.loading : NOTIFICATION_TEXT.empty}
                </AppText>
              ) : state.kind === 'error' ? (
                <View className="items-center gap-3 p-6">
                  <AppText variant="body" className="font-sans-semibold text-[15px] text-danger-fg">
                    {state.text}
                  </AppText>
                  <Pressable
                    onPress={() => void useNotificationStore.getState().refresh()}
                    accessibilityLabel={NOTIFICATION_TEXT.retry}
                    className="items-center justify-center rounded-[10px] border-[1.5px] border-line-strong bg-white px-[18px]"
                    style={{ height: 44 }}
                  >
                    <AppText variant="body" className="font-sans-bold text-[15.5px] text-text">
                      {NOTIFICATION_TEXT.retry}
                    </AppText>
                  </Pressable>
                </View>
              ) : (
                items.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => openItem(item)}
                    accessibilityLabel={`${item.readAt === null ? `${NOTIFICATION_TEXT.unread}. ` : ''}${item.title}. ${item.body}`}
                    className="flex-row gap-3 border-b border-line px-5 py-3"
                    style={{ minHeight: TOUCH.rowMin }}
                  >
                    {/* Okunmamış yalnız renkle değil: nokta + kalın başlık. */}
                    <View className={`mt-2 h-2.5 w-2.5 rounded-full ${item.readAt === null ? 'bg-primary' : ''}`} />
                    <View className="flex-1 gap-0.5">
                      <AppText
                        variant="body"
                        className={`text-[16px] text-text ${item.readAt === null ? 'font-sans-bold' : 'font-sans-medium'}`}
                      >
                        {item.title}
                      </AppText>
                      <AppText variant="body" className="font-sans-medium text-[14.5px] text-text-secondary">
                        {item.body}
                      </AppText>
                      <AppText variant="body" className="font-sans-medium text-[12.5px] text-text-muted">
                        {formatOrderDateTime(item.createdAt)}
                      </AppText>
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </Modal>
  );
}
