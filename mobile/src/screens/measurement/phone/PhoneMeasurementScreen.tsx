import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MeasureTarget } from '@shared/domain/measureTabOrder';
import type { LengthUnit } from '@shared/domain/measurement';
import type { SegmentKind, Window } from '@shared/domain/types';

import { AppText } from '../../../components/ui/AppText';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';
import { fieldKey, firstField, isFieldOf, nextEmptyField, segmentAfterDelete } from './phoneFields';
import { PhoneCanvas } from './PhoneCanvas';
import { PhoneHeader } from './PhoneHeader';
import { PhoneKeypadPanel } from './PhoneKeypadPanel';
import { PhoneSegmentRow } from './PhoneSegmentRow';
import { PhoneWindowBar } from './PhoneWindowBar';
import { RoomSheet } from './RoomSheet';

/** Store'daki seçili odanın seçili penceresi; eylemden hemen sonra taze değeri okumak için de kullanılır. */
function selectedWindowNow(): Window | null {
  const { rooms, selectedRoomId, selectedWindowId } = useMeasurementStore.getState();
  return rooms.find((room) => room.id === selectedRoomId)?.windows.find((win) => win.id === selectedWindowId) ?? null;
}

/**
 * Telefon ölçü ekranı (Telefon T0 §3): ekranda tek pencere. Domain verisi ve kurallar tabletle aynı
 * (`measurementStore`); burada yalnız seçili alan, birim ve oda listesinin açıklığı tutulur.
 */
export function PhoneMeasurementScreen() {
  const insets = useSafeAreaInsets();
  const order = useMeasurementStore((state) => state.orders.find((candidate) => candidate.id === state.selectedOrderId));
  const customerName = useCustomerStore((state) => state.customers.find((c) => c.id === order?.customerId)?.name ?? '');
  const rooms = useMeasurementStore((state) => state.rooms);
  const selectedRoomId = useMeasurementStore((state) => state.selectedRoomId);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const canUndo = useMeasurementStore((state) => (state.historyByRoom[state.selectedRoomId ?? '']?.past.length ?? 0) > 0);

  const [field, setField] = useState<MeasureTarget | null>(null);
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [roomSheetOpen, setRoomSheetOpen] = useState(false);

  const room = rooms.find((candidate) => candidate.id === selectedRoomId) ?? null;
  const windows = room?.windows ?? [];
  const index = Math.max(0, windows.findIndex((candidate) => candidate.id === selectedWindowId));
  const win = windows[index] ?? null;
  const activeField = field !== null && win !== null && isFieldOf(win, field) ? field : null;

  // Telefonda her zaman bir pencere görünür: geri al geçmişi de doğru seçimi kaydetsin.
  useEffect(() => {
    if (win !== null && win.id !== selectedWindowId) useMeasurementStore.getState().selectWindow(win.id);
  }, [win?.id, selectedWindowId]);

  // Tuş takımı açıkken telefonun geri tuşu yalnız onu kapatır.
  const keypadOpen = activeField !== null;
  useEffect(() => {
    if (!keypadOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setField(null);
      return true;
    });
    return () => subscription.remove();
  }, [keypadOpen]);

  function finishField(wasEmpty: boolean) {
    const current = selectedWindowNow();
    setField(wasEmpty && current !== null && activeField !== null ? nextEmptyField(current, activeField) : null);
  }

  function goToWindow(next: number) {
    const target = windows[next];
    if (target === undefined) return; // ilk ve son pencerede başa sarılmaz
    useMeasurementStore.getState().selectWindow(target.id);
    setField(null);
  }

  function addWindow() {
    useMeasurementStore.getState().addWindow(TABLET_PLACEMENT_BOX_DP);
    const added = selectedWindowNow();
    setField(added === null ? null : firstField(added));
  }

  function addRoom() {
    setRoomSheetOpen(false);
    if (useMeasurementStore.getState().addRoom() !== null) addWindow();
  }

  function selectRoom(roomId: string) {
    const store = useMeasurementStore.getState();
    store.selectRoom(roomId);
    store.selectWindow(store.rooms.find((candidate) => candidate.id === roomId)?.windows[0]?.id ?? null);
    setRoomSheetOpen(false);
    setField(null);
  }

  function addSegment(kind: SegmentKind) {
    if (win === null) return;
    useMeasurementStore.getState().addSegment(win.id, kind);
    const added = selectedWindowNow()?.widthSegments.at(-1);
    if (added !== undefined) setField({ windowId: win.id, kind: 'width', segmentId: added.id });
  }

  function deleteSegment(segmentId: string) {
    if (win === null) return;
    const neighbour = segmentAfterDelete(win, segmentId);
    useMeasurementStore.getState().removeSegment(win.id, segmentId);
    setField(neighbour === null ? null : { windowId: win.id, kind: 'width', segmentId: neighbour });
  }

  function undo() {
    useMeasurementStore.getState().undo();
    setField(null);
  }

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <StatusBar hidden={false} style="dark" />
      <PhoneHeader title={customerName} subtitle={order === undefined ? '' : `İş #${order.number}`} />
      <PhoneWindowBar
        roomName={room?.name ?? 'Oda Ekle'}
        index={index}
        count={windows.length}
        onOpenRooms={() => setRoomSheetOpen(true)}
        onGoTo={goToWindow}
        onAddWindow={room === null ? null : addWindow}
      />

      {win === null ? (
        <View className="flex-1 items-center justify-center bg-canvas px-8">
          <AppText variant="subtitle" className="text-center">
            {room === null ? 'Bu işte henüz oda yok.' : 'Bu odada pencere yok.'}
          </AppText>
        </View>
      ) : (
        <>
          <PhoneCanvas
            win={win}
            field={activeField}
            onSelectField={setField}
            onSwipe={(step) => goToWindow(index + step)}
            onUndo={canUndo ? undo : null}
            onCloseKeypad={keypadOpen ? () => setField(null) : null}
          />
          <PhoneSegmentRow win={win} onAdd={addSegment} />
          {activeField !== null && (
            <PhoneKeypadPanel
              key={fieldKey(activeField)}
              win={win}
              field={activeField}
              unit={unit}
              onUnitChange={setUnit}
              onDone={finishField}
              onDeleteSegment={deleteSegment}
            />
          )}
        </>
      )}

      {roomSheetOpen && (
        <RoomSheet rooms={rooms} selectedRoomId={selectedRoomId} onSelect={selectRoom} onAdd={addRoom} onClose={() => setRoomSheetOpen(false)} />
      )}
    </View>
  );
}
