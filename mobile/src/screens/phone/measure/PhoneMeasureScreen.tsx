import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cancelledLabel, formatOrderNumber, isOrderCancelled, lockedLabel, orderBadge, type Order } from '@shared/domain/order';
import type { Room } from '@shared/domain/types';
import { BackButton } from '../../../components/shared/BackButton';
import { CancelledStrip } from '../../../components/shared/CancelledStrip';
import { EditHoldStrip } from '../../../components/shared/EditHoldStrip';
import { LockedStrip } from '../../../components/shared/LockedStrip';
import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useEditHolder } from '../../../store/editHoldStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { isSelectedOrderLocked } from '../../../store/measurement/roomTree';
import { withBottomInset } from '../../../theme/layout';
import { SubscriptionStrip } from '../../shell/SubscriptionStrip';
import { PhoneButton } from '../PhoneButton';
import { Keypad } from './Keypad';
import { NoticeBar } from './NoticeBar';
import { ProductScreen } from './product/ProductScreen';
import { findProductPlace } from './product/useQuickProduct';
import { RoomSheet } from './RoomSheet';
import { RoomTabs } from './RoomTabs';
import { useQuickMeasure } from './useQuickMeasure';
import { WindowCard } from './WindowCard';

/** Yeni kartın yerleşmesini bekleme (ms). */
const SCROLL_SETTLE_MS = 80;

/** Telefonun ölçü ekranı: çizim yok, oda sekmeleri, pencere kartları, altta tuş takımı. Seçili iş `order`dır. */
export function PhoneMeasureScreen({ order }: { order: Order }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const customerName = useCustomerStore((state) => state.customers.find((customer) => customer.id === order.customerId)?.name);
  const orderLocked = useMeasurementStore(isSelectedOrderLocked);
  const accountReadOnly = useAccountReadOnly();
  const editBlocked = useEditHolder(order.id) !== null;
  const readOnly = orderLocked || accountReadOnly || editBlocked;
  const quick = useQuickMeasure(readOnly);
  const { room, rooms, close } = quick;
  const keypadOpen = quick.active !== null;

  // Oda yoksa ilk iş oda eklemektir.
  const [sheet, setSheet] = useState<'add' | 'edit' | null>(() => (order.rooms.length === 0 && !readOnly ? 'add' : null));
  const [noteFocus, setNoteFocus] = useState<string | null>(null);
  const clearNoteFocus = useCallback(() => setNoteFocus(null), []);

  // Açık ürün sayfası; ürün yok olduysa (geri al, eşitleme) sayfa da kapanır.
  const [productId, setProductId] = useState<string | null>(null);
  const place = productId === null ? null : findProductPlace(rooms, productId);
  const productGone = productId !== null && place === null;
  useEffect(() => {
    if (productGone) setProductId(null);
  }, [productGone]);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const foldProducts = (windowId: string) =>
    setFolded((current) => new Set(current.has(windowId) ? [...current].filter((id) => id !== windowId) : [...current, windowId]));
  function openProduct(layerId: string) {
    close();
    setProductId(layerId);
  }

  const { keyboardHeight, scrollProps, revealNode } = useKeyboardReveal();
  const activeRef = useRef<View>(null);
  const revealActive = useCallback(() => requestAnimationFrame(() => revealNode(activeRef.current)), [revealNode]);
  const activeKey = quick.active === null ? null : JSON.stringify(quick.active);
  useEffect(() => {
    if (activeKey !== null) revealActive();
  }, [activeKey, revealActive]);

  const closeRef = useRef(close);
  closeRef.current = close;
  // Başka ekran öne gelmeden önce yazılan sayı kaydedilir.
  useFocusEffect(useCallback(() => () => closeRef.current(), []));
  // Android geri tuşu önce açık tuş takımını kapatır (pencereler `Modal`ın kendi kapanışıyla).
  useFocusEffect(
    useCallback(() => {
      if (!keypadOpen) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        closeRef.current();
        return true;
      });
      return () => subscription.remove();
    }, [keypadOpen])
  );

  // "Aynısından": kopya odanın sonuna gelir, görünüme getirilir.
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (scrollTimer.current !== null && clearTimeout(scrollTimer.current)), []);
  function copyWindow(windowId: string) {
    if (quick.copyWindow(windowId) === null) return;
    scrollTimer.current = setTimeout(() => scrollProps.ref.current?.scrollToEnd({ animated: true }), SCROLL_SETTLE_MS);
  }

  function leave() {
    close();
    if (router.canGoBack()) router.back();
    else router.replace('/customers');
  }

  function tapRoom(tapped: Room) {
    if (tapped.id === room?.id && !readOnly) {
      close();
      setSheet('edit');
    } else quick.selectRoom(tapped.id);
  }

  function openAddRoom() {
    close();
    setSheet('add');
  }

  return (
    <View className="flex-1 bg-surface">
      {place === null && (
        <View className="flex-row items-center gap-2 border-b border-line bg-white px-3 py-2">
          <BackButton onPress={leave} />
          <View className="flex-1">
            <AppText numberOfLines={1} className="font-sans-bold text-[19px]">
              {customerName ?? 'Ölçü'}
            </AppText>
            <AppText numberOfLines={1} variant="subtitle">
              {`İş ${formatOrderNumber(order.number)} · ${orderBadge(order).label}`}
            </AppText>
          </View>
          <PhoneButton label="Bitti" onPress={leave} />
        </View>
      )}

      <SubscriptionStrip />
      <EditHoldStrip orderId={order.id} />
      {isOrderCancelled(order) ? (
        <CancelledStrip label={cancelledLabel(order) ?? ''} />
      ) : order.lockedAt !== null ? (
        <LockedStrip label={lockedLabel(order) ?? ''} />
      ) : null}

      {/* Ürün sayfası ölçü ekranını örter; altı yerinde kalır (kaydırma korunur). */}
      <View className="flex-1">
        {rooms.length > 0 && <RoomTabs rooms={rooms} selectedRoomId={room?.id ?? null} readOnly={readOnly} onTap={tapRoom} onAdd={openAddRoom} />}

        <View className="flex-1" style={{ paddingBottom: keyboardHeight }}>
          <ScrollView
            {...scrollProps}
            onLayout={() => {
              scrollProps.onLayout();
              revealActive();
            }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, padding: 12, paddingBottom: keypadOpen ? 12 : withBottomInset(16, bottom) }}
          >
            {rooms.length === 0 ? (
              <View className="gap-3 pt-6">
                <AppText variant="subtitle" className="text-center">
                  Henüz oda eklenmedi.
                </AppText>
                {!readOnly && <PhoneButton label="Oda Ekle" onPress={openAddRoom} />}
              </View>
            ) : (
              <>
                {room?.windows.map((win, index) => (
                  <WindowCard
                    key={win.id}
                    win={win}
                    number={index + 1}
                    quick={quick}
                    readOnly={readOnly}
                    activeRef={activeRef}
                    noteFocusRequested={noteFocus === win.id}
                    onNoteFocusHandled={clearNoteFocus}
                    productsOpen={!folded.has(win.id)}
                    onFoldProducts={foldProducts}
                    onProduct={openProduct}
                  />
                ))}
                {room !== null && room.windows.length === 0 && (
                  <AppText variant="subtitle" className="text-center">
                    Bu odada henüz pencere yok.
                  </AppText>
                )}
                {!readOnly && <PhoneButton label="+ Pencere" tone="dashed" onPress={quick.addWindow} />}
              </>
            )}
          </ScrollView>
        </View>

        {quick.notice !== null && (
          <NoticeBar message={quick.notice.message} onUndo={quick.notice.undo} bottomInset={keypadOpen ? 0 : bottom} />
        )}
        <Keypad
          quick={quick}
          onCopy={copyWindow}
          onProduct={openProduct}
          onNote={(windowId) => {
            close();
            setNoteFocus(windowId);
          }}
        />
        {place !== null && productId !== null && (
          <View className="absolute inset-0">
            <ProductScreen
              key={productId}
              quick={quick}
              place={place}
              layerId={productId}
              readOnly={readOnly}
              onClose={() => setProductId(null)}
              onOpen={setProductId}
            />
          </View>
        )}
      </View>

      {sheet !== null && !readOnly && (
        <RoomSheet
          key={sheet === 'edit' ? room?.id : 'add'}
          room={sheet === 'edit' ? room : null}
          onClose={() => setSheet(null)}
          onAdd={quick.addRoom}
          onRename={quick.renameRoom}
          onRemove={quick.removeRoom}
        />
      )}
    </View>
  );
}
