import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { parseNum } from '@shared/domain/measurement';
import { applyQuickKey, nextQuickField, SIZE_LIMITS, type QuickField } from '@shared/domain/quickMeasure';
import type { Room, SegmentKind, Window } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';
import { type ActiveField, fieldText, fieldValue } from './measureFields';

/** Geri Al şeridinin ekranda kalma süresi (ms). */
const UNDO_MS = 6000;

interface Session {
  active: ActiveField | null;
  text: string;
  /** `false` iken görünen metin kayıtlı değerdir; ilk tuş onun yerine yazar. */
  typed: boolean;
}

const CLOSED: Session = { active: null, text: '', typed: false };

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

  // Art arda iki tuş yeniden çizimden önce gelebilir: güncel durum ref'te, state yalnız çizim için.
  const sessionRef = useRef<Session>(CLOSED);
  const [session, setSession] = useState<Session>(CLOSED);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  function update(next: Session): void {
    sessionRef.current = next;
    setSession(next);
  }

  function write({ windowId, field }: ActiveField, value: number | null): void {
    const win = findWindow(windowId);
    if (win === undefined || field.kind === 'done' || fieldValue(win, field) === value) return;
    if (field.kind === 'height') store().setWindowHeight(windowId, field.side, value);
    else store().setSegmentWidth(windowId, field.segmentId, value);
  }

  function commit(): void {
    const { active, text, typed } = sessionRef.current;
    if (active === null || !typed) return;
    update({ active, text, typed: false });
    write(active, parseNum(text.replace(/,$/, '')));
  }

  function close(): void {
    commit();
    update(CLOSED);
  }

  function open(windowId: string, field: QuickField): void {
    commit();
    const win = findWindow(windowId);
    if (readOnlyRef.current || win === undefined) return;
    update({ active: { windowId, field }, text: fieldText(win, field), typed: false });
  }

  function press(key: string): void {
    const { active, text, typed } = sessionRef.current;
    if (active === null) return;
    const base = !typed && key !== 'back' ? '' : text;
    update({ active, text: applyQuickKey(base, key, SIZE_LIMITS), typed: true });
  }

  function next(): void {
    commit();
    const { active } = sessionRef.current;
    const win = active === null ? undefined : findWindow(active.windowId);
    if (active !== null && win !== undefined) open(active.windowId, nextQuickField(win, active.field));
  }

  /** "Boş geç": alan boş kalır (`?`), sonrakine geçilir. */
  function skip(): void {
    const { active } = sessionRef.current;
    if (active === null) return;
    update({ active, text: '', typed: false });
    write(active, null);
    next();
  }

  function sameAsLeft(): void {
    const { active } = sessionRef.current;
    const win = active === null ? undefined : findWindow(active.windowId);
    if (active === null || win === undefined) return;
    update({ ...sessionRef.current, typed: false });
    write(active, win.leftHeight);
    next();
  }

  // --- Bildirim şeridi. "Geri Al" yalnız son adıma aittir: yeni bir düzenlemede ya da oda değişince kendiliğinden kalkar. ---

  const [offer, setOffer] = useState<{ message: string; undoable: boolean; orders: unknown; roomId: string | null } | null>(null);
  const notify = (message: string, undoable = false) =>
    setOffer({ message, undoable, orders: store().orders, roomId: store().selectedRoomId });
  useEffect(() => {
    if (offer === null) return;
    const timer = setTimeout(() => setOffer(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [offer]);
  const notice =
    !readOnly && offer !== null && offer.orders === orders && offer.roomId === selectedRoomId
      ? {
          message: offer.message,
          undo: offer.undoable
            ? () => {
                store().undo();
                setOffer(null);
              }
            : null,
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
    const { active } = sessionRef.current;
    const win = active === null ? undefined : findWindow(active.windowId);
    if (active === null || active.field.kind !== 'width' || win === undefined) return;
    const following = nextQuickField(win, active.field);
    const { segmentId } = active.field;
    update(CLOSED);
    removeSegment(active.windowId, segmentId);
    open(active.windowId, following);
  }

  // Salt okunura düşünce (tutuş devralındı, abonelik) açık alan yazılmadan kapanır.
  useEffect(() => {
    if (readOnly) update(CLOSED);
  }, [readOnly]);

  // Ekrandan ayrılırken ve uygulama arkaya alınırken yazılmakta olan sayı da kaydedilir.
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') commitRef.current();
    });
    return () => {
      subscription.remove();
      commitRef.current();
    };
  }, []);

  // Alan silindiyse (eşitleme, geri al) tuş takımı kapalı sayılır.
  const activeWindow = room?.windows.find((win) => win.id === session.active?.windowId) ?? null;
  const active = activeWindow === null ? null : session.active;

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
  };
}
