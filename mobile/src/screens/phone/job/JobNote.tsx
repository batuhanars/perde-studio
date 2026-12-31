import { useState } from 'react';
import { Pressable } from 'react-native';

import type { Order } from '@shared/domain/order';
import { AppText } from '../../../components/ui/AppText';
import { placeholder } from '../../../lib/placeholder';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';
import { JobSection } from './JobSection';

const NOTE_FIELD_HEIGHT = TOUCH.fieldHeight * 2.5;

function NoteSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const [text, setText] = useState(order.note ?? '');

  function save() {
    useMeasurementStore.getState().setOrderNote(order.id, text);
    onClose();
  }

  return (
    <BottomSheet title="İş Notu" onClose={onClose}>
      <PhoneTextField
        label="Not"
        value={text}
        onChangeText={setText}
        multiline
        textAlignVertical="top"
        {...placeholder('Not yaz')}
        style={{ height: NOTE_FIELD_HEIGHT, paddingVertical: 12 }}
      />
      <PhoneButton label="Kaydet" onPress={save} />
    </BottomSheet>
  );
}

/** İş notu: dokununca yazılır, boş kaydetmek siler (tablet `OrderNoteCard` kuralı). */
export function JobNote({ order, editable }: { order: Order; editable: boolean }) {
  const [open, setOpen] = useState(false);
  if (order.note === null && !editable) return null;

  return (
    <JobSection title="İş notu">
      {order.note === null ? (
        <PhoneButton label="+ Not Ekle" tone="dashed" onPress={() => setOpen(true)} />
      ) : (
        <Pressable
          onPress={editable ? () => setOpen(true) : undefined}
          disabled={!editable}
          accessibilityRole={editable ? 'button' : 'text'}
          accessibilityHint={editable ? 'Notu düzenle' : undefined}
          className="rounded-xl bg-surface-alt p-3"
        >
          <AppText>{order.note}</AppText>
        </Pressable>
      )}
      {open && editable && <NoteSheet order={order} onClose={() => setOpen(false)} />}
    </JobSection>
  );
}
