import { useState } from 'react';
import { Modal, Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { placeholder } from '../../../lib/placeholder';
import { AppText } from '../../../components/ui/AppText';
import { noteTargetInfo } from '@shared/domain/note';
import type { NoteTarget } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { useInlineTextEdit } from '../hooks/useInlineTextEdit';
import { useReadOnly } from '../readOnlyContext';

/**
 * Not penceresi (Ölçü Modeli v2 §3h) — pencere, parça ve ürün notları için TEK
 * ortak bileşen; ekran kökünde bir kez render edilir, `editingNote` store
 * durumundan açılır (tuvaldeki "!" işareti de sağ panelin ⋮ menüsü de aynı
 * yoldan açar). Hedef artık yoksa (parça/ürün silindi) hiçbir şey çizmez.
 */
export function NoteSheet() {
  const editingNote = useMeasurementStore((state) => state.editingNote);
  // Seçici store'daki pencere NESNESİNİ döner (kararlı referans); etiket ve not
  // render'da türetilir — seçicide her seferinde yeni nesne üretmek sonsuz
  // yeniden çizime yol açardı.
  const win = useMeasurementStore((state) => {
    if (state.editingNote === null) return null;
    const { windowId } = state.editingNote;
    for (const room of state.rooms) {
      const found = room.windows.find((candidate) => candidate.id === windowId);
      if (found !== undefined) return found;
    }
    return null;
  });

  if (editingNote === null || win === null) return null;
  const info = noteTargetInfo(win, editingNote.target);
  if (info === null) return null;

  return (
    <NoteSheetContent
      key={`${editingNote.windowId}-${JSON.stringify(editingNote.target)}`}
      windowId={editingNote.windowId}
      target={editingNote.target}
      label={info.label}
      note={info.note}
    />
  );
}

interface NoteSheetContentProps {
  windowId: string;
  target: NoteTarget;
  label: string;
  note: string | null;
}

function NoteSheetContent({ windowId, target, label, note }: NoteSheetContentProps) {
  const readOnly = useReadOnly();
  const setNote = useMeasurementStore((state) => state.setNote);
  const closeNote = useMeasurementStore((state) => state.closeNote);
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const [draft, setDraft] = useState(note ?? '');
  // Odak mekaniği oda adı düzenlemesinin (G10i-2/G10l-1) aynısı: native
  // `EditText` gerçek boyutuna kavuşunca, bir çerçeve sonra `focus()`.
  const { inputRef, handleInputLayout } = useInlineTextEdit({ editing: !readOnly });

  function handleSave() {
    // Normalizasyon (boş → null) ve "değişmedi → geçmişe girmez" `setNote`te.
    setNote(windowId, target, draft);
    closeNote();
  }

  function handleDelete() {
    setNote(windowId, target, '');
    closeNote();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeNote}>
      {/* Kutu ekranın ÜST yarısında: klavye açılınca (tablette ekranın yarısı)
          metin kutusunu örtmesin. */}
      <View className="flex-1 items-center bg-black/40 pt-[6%]">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth }}>
          <View className="border-b border-line bg-white px-5 py-4">
            <AppText variant="title">{`${label} · Not`}</AppText>
          </View>

          <View className="gap-4 p-5">
            {readOnly ? (
              // Salt okunur (kilitli sipariş): not yalnız gösterilir, düzenleme alanı açılmaz (L2).
              <View className="rounded-xl border border-line-soft bg-white px-3.5 py-3" style={{ minHeight: 120 }}>
                <AppText variant="body" className="font-sans-medium text-base text-text">
                  {note ?? ''}
                </AppText>
              </View>
            ) : (
              <TextInput allowFontScaling={false}
                ref={inputRef}
                value={draft}
                onChangeText={setDraft}
                onLayout={handleInputLayout}
                multiline
                textAlignVertical="top"
                {...placeholder('Not yaz')}
                className="rounded-xl border border-line-soft bg-white px-3.5 py-3 font-sans-medium text-base text-text"
                style={{ minHeight: 120, maxHeight: 220 }}
              />
            )}

            <View className="flex-row gap-3">
              {!readOnly && note !== null && (
                <Pressable
                  onPress={handleDelete}
                  accessibilityLabel="Notu Sil"
                  className="flex-1 items-center justify-center rounded-[10px] border border-danger-border bg-danger-bg"
                  style={{ minHeight: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-danger-fg">
                    Notu Sil
                  </AppText>
                </Pressable>
              )}
              <Pressable
                onPress={closeNote}
                className="flex-1 items-center justify-center rounded-[10px] border border-line bg-white"
                style={{ minHeight: TOUCH.buttonMin }}
              >
                <AppText variant="body" className="font-sans-bold text-base text-text-secondary">
                  {readOnly ? 'Kapat' : 'Vazgeç'}
                </AppText>
              </Pressable>
              {!readOnly && (
                <Pressable
                  onPress={handleSave}
                  className="flex-1 items-center justify-center rounded-[10px] bg-primary"
                  style={{ minHeight: TOUCH.buttonMin }}
                >
                  <AppText variant="body" className="font-sans-bold text-base text-white">
                    Kaydet
                  </AppText>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
