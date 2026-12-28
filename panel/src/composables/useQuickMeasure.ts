import { toast } from 'vue-sonner'
import { setNoteInRooms, type LayerEditCatalog } from '@shared/domain/layerEdits'
import { formatMeasurement, parseNum } from '@shared/domain/measurement'
import {
  addNamedRoom,
  copyWindowInRoom,
  nextQuickField,
  SIZE_LIMITS,
  type QuickField,
} from '@shared/domain/quickMeasure'
import { addQuickProduct, toggleQuickProduct } from '@shared/domain/quickProducts'
import { withUpdatedRooms } from '@shared/domain/roomTree'
import {
  addSegmentInRooms,
  addWindowToRoom,
  markMeasuring,
  removeRoomFromRooms,
  removeSegmentInRooms,
  removeWindowFromRooms,
  renameRoomInRooms,
} from '@shared/domain/structureEdits'
import type { CurtainSide, Room, SegmentKind } from '@shared/domain/types'
import { setSegmentWidthInRooms, setWindowHeightInRooms } from '@shared/domain/windowEdits'
import { REFERENCE_WINDOW_BOX_DP } from '@shared/drawing/windowBox'
import { useKeypad } from '@/composables/useKeypad'
import type { useMeasureEditor } from '@/composables/useMeasureEditor'

const UNDO_TOAST_MS = 6000

/** Tuş takımının açık olduğu yer. */
export interface ActiveField {
  windowId: string
  field: QuickField
}

/**
 * Hızlı Ölçü'nün (telefon) seçim, tuş takımı ve düzenleme işleri. Yazılan sayı alandan çıkınca taslağa girer; kayıt, tutuş ve
 * geri al `useMeasureEditor`dedir, kurallar `shared/domain`dedir.
 */
export function useQuickMeasure(editor: ReturnType<typeof useMeasureEditor>) {
  const { t } = useI18n()
  const rooms = computed(() => editor.draft.value?.rooms ?? [])
  const selectedRoomId = ref<string | null>(null)
  const room = computed(
    () => rooms.value.find((r) => r.id === selectedRoomId.value) ?? rooms.value[0] ?? null,
  )
  const keypad = useKeypad<ActiveField>({
    disabled: () => editor.readOnly.value,
    limits: () => SIZE_LIMITS,
    saved: (target) => {
      const value = savedValue(target)
      return value === null ? '' : formatMeasurement(value)
    },
    write: (target, text) => write(target, parseNum(text)),
  })
  const { active, text, typed, commit, open, close, clear } = keypad

  const activeWindow = computed(
    () => room.value?.windows.find((w) => w.id === active.value?.windowId) ?? null,
  )
  const catalog = computed<LayerEditCatalog | null>(() => {
    const state = editor.companyData.data.value
    if (state === undefined) return null
    const { fabrics, pleatTypes, productVariants, settings } = state
    return { fabrics, pleatTypes, productVariants, settings }
  })

  editor.bindSelection({
    selectedWindowId: () => active.value?.windowId ?? null,
    restore: (roomId) => {
      selectedRoomId.value = roomId
      active.value = null
    },
  })

  /** Geri Al bildirimi son adıma aittir; yeni bir düzenlemede kapanır. Her bildirim yeni kimlik alır (kapanan kimlik yeniden açılmaz). */
  let undoToast: string | number | null = null
  function dismissUndo(): void {
    if (undoToast !== null) toast.dismiss(undoToast)
    undoToast = null
  }
  onBeforeUnmount(dismissUndo)

  function editRooms(change: (list: Room[]) => Room[], recordHistory = true): void {
    dismissUndo()
    editor.edit((order) => withUpdatedRooms(order, change), { recordHistory })
  }

  /** `roomIds`: son adımın değiştirdiği odalar. Adım başka odaları değiştirdiyse geri alınca açık oda değişmez. */
  function offerUndo(message: string, roomIds: readonly string[]): void {
    const stays = roomIds.some((roomId) => roomId !== selectedRoomId.value)
    const undo = (): void => {
      const shown = selectedRoomId.value
      roomIds.forEach((roomId) => editor.undo(roomId))
      if (stays) selectedRoomId.value = shown
    }
    undoToast = toast(message, {
      duration: UNDO_TOAST_MS,
      action: { label: t('light.measure.undo'), onClick: undo },
    })
  }

  // --- Tuş takımı ---

  function savedValue(target: ActiveField): number | null {
    const win = room.value?.windows.find((w) => w.id === target.windowId)
    const { field } = target
    if (!win || field.kind === 'done') return null
    if (field.kind === 'height') return field.side === 'left' ? win.leftHeight : win.rightHeight
    return win.widthSegments.find((s) => s.id === field.segmentId)?.width ?? null
  }

  function write(target: ActiveField, value: number | null): void {
    const { windowId, field } = target
    if (field.kind === 'done' || savedValue(target) === value) return
    if (field.kind === 'height') {
      editRooms((list) => setWindowHeightInRooms(list, windowId, field.side, value))
      return
    }
    const quantities = catalog.value
    if (quantities === null) return
    editRooms((list) => setSegmentWidthInRooms(list, windowId, field.segmentId, value, quantities))
  }

  function press(key: string): void {
    editor.markActive()
    keypad.press(key)
  }

  function next(): void {
    commit()
    const target = active.value
    if (target === null || activeWindow.value === null) return
    open({ windowId: target.windowId, field: nextQuickField(activeWindow.value, target.field) })
  }

  /** "Boş geç": alan boş kalır (`?`), sonrakine geçilir. */
  function skip(): void {
    clear()
    next()
  }

  function sameAsLeft(): void {
    if (active.value === null || activeWindow.value === null) return
    typed.value = false
    write(active.value, activeWindow.value.leftHeight)
    next()
  }

  // --- Oda ---

  function selectRoom(roomId: string): void {
    close()
    selectedRoomId.value = roomId
  }

  function openFirstField(windowId: string): void {
    const first = room.value?.windows.find((w) => w.id === windowId)?.widthSegments[0]
    if (first) open({ windowId, field: { kind: 'width', segmentId: first.id } })
  }

  function addRoom(name: string): void {
    commit()
    const added = addNamedRoom(rooms.value, name, REFERENCE_WINDOW_BOX_DP)
    if (added === null) return
    dismissUndo()
    editor.edit((order) => markMeasuring(withUpdatedRooms(order, () => added.rooms)), {
      recordHistory: false,
    })
    active.value = null
    selectedRoomId.value = added.roomId
    openFirstField(added.windowId)
  }

  function renameRoom(roomId: string, name: string): void {
    commit()
    editRooms((list) => renameRoomInRooms(list, roomId, name), false)
    const renamed = rooms.value.find((r) => r.id === roomId)?.name
    if (renamed !== undefined)
      editor.carryRoomChange(roomId, (current) => ({ ...current, name: renamed }))
  }

  function removeRoom(roomId: string): void {
    close()
    editRooms((list) => removeRoomFromRooms(list, roomId), false)
    editor.forgetRoom(roomId)
    selectedRoomId.value = null
  }

  // --- Pencere ---

  function addWindow(): void {
    commit()
    const roomId = room.value?.id
    if (roomId === undefined) return
    const added = addWindowToRoom(rooms.value, roomId, REFERENCE_WINDOW_BOX_DP)
    if (added.windowId === null) return
    editRooms(() => added.rooms)
    openFirstField(added.windowId)
  }

  /** Kopyanın kimliği; kaynak yoksa `null`. */
  function copyWindow(windowId: string): string | null {
    commit()
    const copied = copyWindowInRoom(rooms.value, windowId, REFERENCE_WINDOW_BOX_DP)
    if (copied.windowId === null || room.value === null) return null
    editRooms(() => copied.rooms)
    active.value = null
    offerUndo(t('light.measure.windowCopied'), [room.value.id])
    return copied.windowId
  }

  function removeWindow(windowId: string): void {
    close()
    if (room.value === null) return
    editRooms((list) => removeWindowFromRooms(list, windowId))
    offerUndo(t('light.measure.windowDeleted'), [room.value.id])
  }

  function setNote(windowId: string, note: string): void {
    editRooms((list) => setNoteInRooms(list, windowId, { kind: 'window' }, note))
  }

  // --- Parça ---

  function addSegment(windowId: string, kind: SegmentKind): void {
    commit()
    const quantities = catalog.value
    if (quantities === null) return
    editRooms((list) => addSegmentInRooms(list, windowId, kind, quantities))
    const added = room.value?.windows.find((w) => w.id === windowId)?.widthSegments.at(-1)
    if (added) open({ windowId, field: { kind: 'width', segmentId: added.id } })
  }

  function deleteSegment(windowId: string, segmentId: string): void {
    const quantities = catalog.value
    if (quantities === null || room.value === null) return
    editRooms((list) => removeSegmentInRooms(list, windowId, segmentId, quantities))
    offerUndo(t('light.measure.segmentDeleted'), [room.value.id])
  }

  function removeSegment(windowId: string, segmentId: string): void {
    close()
    deleteSegment(windowId, segmentId)
  }

  /** "Duvar yok": parça kalkar, sıradaki alana geçilir. */
  function dropActiveWall(): void {
    const target = active.value
    if (target === null || target.field.kind !== 'width' || activeWindow.value === null) return
    typed.value = false
    const following = nextQuickField(activeWindow.value, target.field)
    active.value = null
    deleteSegment(target.windowId, target.field.segmentId)
    open({ windowId: target.windowId, field: following })
  }

  // --- Perdeler ---

  /** Çip: türden ürün yoksa ekler, varsa sonuncuyu kaldırır (Geri Al ile döner). */
  function toggleProduct(windowId: string, key: string): void {
    const known = catalog.value
    if (known === null || room.value === null) return
    const { rooms: next, removed } = toggleQuickProduct(rooms.value, windowId, key, known)
    editRooms(() => next)
    if (removed !== null)
      offerUndo(t('light.measure.productDeleted', { name: removed }), [room.value.id])
  }

  /** Aynı türden bir ürün daha; eklenenin kimliği. */
  function addProduct(windowId: string, key: string): string | null {
    const known = catalog.value
    if (known === null) return null
    const added = addQuickProduct(rooms.value, windowId, key, known)
    editRooms(() => added.rooms)
    return added.layerId
  }

  const openWidth = (windowId: string, segmentId: string) =>
    open({ windowId, field: { kind: 'width', segmentId } })
  const openHeight = (windowId: string, side: CurtainSide) =>
    open({ windowId, field: { kind: 'height', side } })

  return {
    rooms,
    room,
    active,
    activeWindow,
    text,
    typed,
    commit,
    close,
    press,
    next,
    skip,
    sameAsLeft,
    openWidth,
    openHeight,
    openDone: (windowId: string) => open({ windowId, field: { kind: 'done' } }),
    toggleProduct,
    addProduct,
    catalog,
    editRooms,
    offerUndo,
    selectRoom,
    addRoom,
    renameRoom,
    removeRoom,
    addWindow,
    copyWindow,
    removeWindow,
    setNote,
    addSegment,
    removeSegment,
    dropActiveWall,
  }
}
