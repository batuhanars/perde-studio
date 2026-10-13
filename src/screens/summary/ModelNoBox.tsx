import { useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';

interface ModelNoBoxProps {
  /** Saklanan metin; `null` = girilmedi. */
  value: string | null;
  /** Kilitli sipariş (H-b): değer görünür, kutu dokunulmaz. */
  locked: boolean;
  onChange: (text: string) => void;
}

/**
 * Model No kutusu (Sipariş Başlığı H-b): tarih kutularıyla aynı görsel dil.
 * Değer ya da boşsa "—"; dokununca tek alanlı `FormModal` (serbest metin, tek
 * satır, biçim/doğrulama yok). Uzun değer tek satırda "…" ile kesilir.
 */
export function ModelNoBox({ value, locked, onChange }: ModelNoBoxProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.summaryDateBox);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  function openForm() {
    setDraft(value ?? '');
    setOpen(true);
  }

  function save() {
    onChange(draft);
    setOpen(false);
  }

  const display = (
    <AppText
      variant="measurement"
      className={locked ? 'font-num-bold text-[18px] text-text-secondary' : 'font-num-bold text-[18px]'}
      numberOfLines={1}
      ellipsizeMode="tail"
    >
      {value ?? '—'}
    </AppText>
  );

  return (
    <View style={{ width: boxWidth, flexShrink: 1, minWidth: 0 }}>
      <AppText variant="label" className="font-sans-bold text-[11px] tracking-[0.08em]" numberOfLines={1}>
        Model No
      </AppText>
      {locked ? (
        <View
          className="justify-center rounded-[10px] border border-line-soft bg-surface-alt px-3"
          style={{ minHeight: TOUCH.rowMin }}
          accessibilityLabel="Model no"
        >
          {display}
        </View>
      ) : (
        <Pressable
          onPress={openForm}
          accessibilityLabel="Model no"
          className="justify-center rounded-[10px] border border-line-strong bg-surface px-3"
          style={{ minHeight: TOUCH.rowMin }}
        >
          {display}
        </Pressable>
      )}

      <FormModal visible={open} title="Model No" onClose={() => setOpen(false)} onSave={save} canSave>
        <View className="gap-1.5">
          <AppText variant="label">Model No</AppText>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            returnKeyType="done"
            onSubmitEditing={save}
            autoCorrect={false}
            placeholderTextColor="#8B999B"
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
            style={{ height: TOUCH.fieldHeight }}
          />
        </View>
      </FormModal>
    </View>
  );
}
