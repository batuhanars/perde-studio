import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { placeholder } from '../../lib/placeholder';
import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';

interface OrderNoteCardProps {
  /** Saklanan not; `null` = yok. */
  note: string | null;
  /** Kilitli sipariş (H-c): not varsa yalnız metin; yoksa kart hiç çizilmez. */
  locked: boolean;
  onChange: (text: string) => void;
}

/** Çok satırlı alanın asgari yüksekliği: tek satırlı alan yüksekliğinin üç katı (`TOUCH` oranı). */
const NOTE_FIELD_MIN_HEIGHT = TOUCH.fieldHeight * 3;

/**
 * "SİPARİŞ NOTU" kartı (Sipariş Başlığı H-c): aksesuar grubuyla aynı kart dili.
 * Not varsa metnin tamamı (kısaltılmaz) ve "Düzenle"; yoksa kesikli "+ Not Ekle".
 * Düzenleme `FormModal` içinde çok satırlı tek alan; boş kaydetmek notu siler.
 */
export function OrderNoteCard({ note, locked, onChange }: OrderNoteCardProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  if (locked && note === null) return null;

  function openForm() {
    setDraft(note ?? '');
    setOpen(true);
  }

  function save() {
    onChange(draft);
    setOpen(false);
  }

  return (
    <View className="overflow-hidden rounded-[14px] border border-line-softer bg-white">
      <View className="flex-row items-center justify-between gap-3 border-b border-line-softer bg-surface-alt px-4 py-2.5">
        <AppText variant="label" className="flex-1 font-sans-bold text-[13px] tracking-[0.06em] text-text-secondary" numberOfLines={1}>
          İş notu
        </AppText>
        {!locked && note !== null && (
          <Pressable
            onPress={openForm}
            accessibilityLabel="Notu düzenle"
            className="items-center justify-center px-2"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[15px] text-primary">
              Düzenle
            </AppText>
          </Pressable>
        )}
      </View>

      {note !== null ? (
        <View className="px-4 py-3">
          <AppText variant="body" className="text-[15px] text-text-secondary">
            {note}
          </AppText>
        </View>
      ) : (
        <View className="p-3">
          <Pressable
            onPress={openForm}
            accessibilityLabel="Not Ekle"
            className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
            style={{ height: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-base text-primary">
              + Not Ekle
            </AppText>
          </Pressable>
        </View>
      )}

      <FormModal visible={open} title="İş Notu" onClose={() => setOpen(false)} onSave={save} canSave>
        <View className="gap-1.5">
          <AppText variant="label">Not</AppText>
          <TextInput allowFontScaling={false}
            value={draft}
            onChangeText={setDraft}
            multiline
            textAlignVertical="top"
            {...placeholder('Not yaz')}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-3 font-sans text-base text-text"
            style={{ minHeight: NOTE_FIELD_MIN_HEIGHT }}
          />
        </View>
      </FormModal>
    </View>
  );
}
