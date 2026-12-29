import { useEffect, useState } from 'react';

import { parseNum } from '@shared/domain/measurement';
import { nextQuickField, SIZE_LIMITS, type QuickField } from '@shared/domain/quickMeasure';
import type { Room, SegmentKind, Window } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';
import { type ActiveField, fieldText, fieldValue } from './measureFields';
import { useKeypadSession } from './useKeypadSession';

/** Geri Al şeridinin ekranda kalma süresi (ms). */
const UNDO_MS = 6000;

const store = () => useMeasurementStore.getState();
const findWindow = (windowId: string): Window | undefined =>
  store().rooms.flatMap((room) => room.windows).find((win) => win.id === windowId);
const windowIds = (): Set<string> => new Set(store().rooms.flatMap((room) => room.windows.map((win) => win.id)));

/**
 * Telefon ölçü ekranının tuş takımı ve düzenleme işleri (panelin Hızlı Ölçü'süyle aynı davranış). Yazılan sayı alandan
 * çıkınca, ekrandan ayrılınca ve uygulama arkaya alınınca store'a geçer. Yazım yalnız store eylemleriyle.
 */
export function useQuickMeasure(readOnly: boolean) {
  const rooms = useMeasurementStore((state) => state.rooms);
  const orders = useMeasurementStore((state) => state.orders);
  const selectedRoomId = useMeasurementStore((state) => state.selectedRoomId);
  const room: Room | null = rooms.find((candidate) => candidate.id === selectedRoomId) ?? rooms[0] ?? null;

  const keypad = useKeypadSession<ActiveField>({
    disabled: readOnly,
    limits: () => SIZE_LIMITS,
    saved: ({ windowId, field }) => {
      const win = findWindow(windowId);
      return win === undefined ? null : fieldText(win, field);
    },
    write: (target, text) => write(target, parseNum(text)),
  });
  const { session, open: openTarget, commit, close, press } = keypad;

  function write({ windowId, field }: ActiveField, value: number | null): void {
    const win = findWindow(windowId);
    if (win === undefined || field.kind === 'done' || fieldValue(win, field) === value) return;
    if (field.kind === 'height') store().setWindowHeight(windowId, field.side, value);
    else store().setSegmentWidth(windowId, field.segmentId, value);
  }

  function open(windowId: string, field: QuickField): void {
    openTarget({ windowId, field });
  }

  function next(): void {
    commit();
    const { target } = keypad.current();
    const win = target === null ? undefined : findWindow(target.windowId);
    if (target !== null && win !== undefined) open(target.windowId, nextQuickField(win, target.field));
  }

  /** "Boş geç": alan boş kalır (`?`), sonrakine geçilir. */
  function skip(): void {
    keypad.clear();
    next();
  }

  function sameAsLeft(): void {
    const { target } = keypad.current();
    const win = target === null ? undefined : findWindow(target.windowId);
    if (target === null || win === undefined) return;
    keypad.forgetTyped();
    write(target, win.leftHeight);
    next();
  }

  // --- Bildirim şeridi. "Geri Al" yalnız son adıma aittir: yeni bir düzenlemede ya da oda değişince kendiliğinden kalkar. ---

  const [offer, setOffer] = useState<{ message: string; undo: (() => void) | null; orders: unknown; roomId: string | null } | null>(null);
  const show = (message: string, undo: (() => void) | null) =>
    setOffer({ message, undo, orders: store().orders, roomId: store().selectedRoomId });
  const notify = (message: string, undoable = false) => show(message, undoable ? () => store().undo() : null);
  /** Açık oda dışındaki odalara da yazan adımın bildirimi: "Geri Al" o odaların hepsini döndürür. */
  const offerRoomsUndo = (message: string, roomIds: readonly string[]) => show(message, () => store().undoRooms(roomIds));
  useEffect(() => {
    if (offer === null) return;
    const timer = setTimeout(() => setOffer(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [offer]);
  const undoOffer = offer?.undo ?? null;
  const notice =
    !readOnly && offer !== null && offer.orders === orders && offer.roomId === selectedRoomId
      ? {
          message: offer.message,
          undo:
            undoOffer === null
              ? null
              : () => {
                  undoOffer();
                  setOffer(null);
                },
        }
      : null;

  // --- Oda ---

  function selectRoom(roomId: string): void {
    close();
    store().selectRoom(roomId);
  }

  function openFirstField(windowId: string): void {
    const first = findWindow(windowId)?.widthSegments[0];
    if (first !== undefined) open(windowId, { kind: 'width', segmentId: first.id });
  }

  function addRoom(name: string): void {
    close();
    const added = store().addNamedRoom(name, TABLET_PLACEMENT_BOX_DP);
    if (added !== null) openFirstField(added.windowId);
  }

  function renameRoom(roomId: string, name: string): void {
    commit();
    const before = store().orders;
    store().renameRoom(roomId, name);
    if (store().orders !== before) notify('Oda adı değişti');
  }

  function removeRoom(roomId: string): void {
    close();
    const before = store().orders;
    store().removeRoom(roomId);
    if (store().orders !== before) notify('Oda silindi');
  }

  // --- Pencere ve parça ---

  function addWindow(): void {
    close();
    const before = windowIds();
    store().addWindow(TABLET_PLACEMENT_BOX_DP);
    const added = [...windowIds()].find((id) => !before.has(id));
    if (added !== undefined) openFirstField(added);
  }

  /** Kopyanın kimliği; yazılmazsa `null`. */
  function copyWindow(windowId: string): string | null {
    close();
    const copyId = store().copyWindow(windowId, TABLET_PLACEMENT_BOX_DP);
    if (copyId !== null) notify('Pencere kopyalandı', true);
    return copyId;
  }

  function removeWindow(windowId: string): void {
    close();
    const existed = findWindow(windowId) !== undefined;
    store().removeWindow(windowId);
    if (existed && findWindow(windowId) === undefined) notify('Pencere silindi', true);
  }

  function addSegment(windowId: string, kind: SegmentKind): void {
    commit();
    const before = new Set(findWindow(windowId)?.widthSegments.map((segment) => segment.id));
    store().addSegment(windowId, kind);
    const added = findWindow(windowId)?.widthSegments.find((segment) => !before.has(segment.id));
    if (added !== undefined) open(windowId, { kind: 'width', segmentId: added.id });
  }

  function removeSegment(windowId: string, segmentId: string): void {
    close();
    const before = store().orders;
    store().removeSegment(windowId, segmentId);
    if (store().orders !== before) notify('Parça silindi', true);
  }

  /** Parça bir öne (tuvalde sola) geçer; açık alan açık kalır. */
  function moveSegmentUp(windowId: string, segmentId: string): void {
    commit();
    store().moveSegmentUp(windowId, segmentId);
  }

  /** "Duvar yok": parça kalkar, sıradaki alana geçilir. */
  function dropActiveWall(): void {
    const { target } = keypad.current();
    const win = target === null ? undefined : findWindow(target.windowId);
    if (target === null || target.field.kind !== 'width' || win === undefined) return;
    const following = nextQuickField(win, target.field);
    const { segmentId } = target.field;
    keypad.discard();
    removeSegment(target.windowId, segmentId);
    open(target.windowId, following);
  }

  // Alan silindiyse (eşitleme, geri al) tuş takımı kapalı sayılır.
  const activeWindow = room?.windows.find((win) => win.id === session.target?.windowId) ?? null;
  const active = activeWindow === null ? null : session.target;

  /** Çip: ürünü ekler; eklenenin kimliği (ürün sayfası onunla açılır). */
  function addProduct(windowId: string, key: string): string | null {
    close();
    return store().addQuickProduct(windowId, key);
  }

  return {
    rooms,
    room,
    active,
    activeWindow,
    text: session.text,
    typed: session.typed,
    notice,
    open,
    close,
    press,
    next,
    skip,
    sameAsLeft,
    selectRoom,
    addRoom,
    renameRoom,
    removeRoom,
    addWindow,
    copyWindow,
    removeWindow,
    addSegment,
    removeSegment,
    moveSegmentUp,
    dropActiveWall,
    addProduct,
    notify,
    offerRoomsUndo,
  };
}
