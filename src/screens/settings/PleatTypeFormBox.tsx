import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { validatePleatType, type PleatType } from '../../domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

/** `danger.fg` token'ının kopyası: `AppText` varyantının `text-text`i ile sınıf çakışması olduğundan inline (rail'deki aynı gerekçe). */
const DANGER_FG = '#B3453F';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface PleatTypeFormBoxProps {
  visible: boolean;
  /** Verilirse düzenleme kipi; yoksa yeni pile türü. */
  pleat: PleatType | null;
  onClose: () => void;
}

/**
 * Pile türü ekle/düzenle formu (Fiyat contract §5c, F9): Ad + Katsayı.
 * Kaydet'e basınca `validatePleatType` çalışır; hata metni ("Pile adı boş
 * olamaz." / "Katsayı sıfırdan büyük olmalı." / "Bu adla bir pile türü zaten
 * var.") alanların altında görünür, kullanıcı yazmaya başlayınca kalkar.
 * Katsayı `parseNum`dan geçer (virgül kabul, `Number()` yok).
 */
export function PleatTypeFormBox({ visible, pleat, onClose }: PleatTypeFormBoxProps) {
  const addPleatType = useCatalogStore((state) => state.addPleatType);
  const updatePleatType = useCatalogStore((state) => state.updatePleatType);

  const [name, setName] = useState('');
  const [ratioText, setRatioText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(pleat?.name ?? '');
    setRatioText(pleat === null ? '' : String(pleat.ratio).replace('.', ','));
    setError(null);
  }, [visible, pleat?.id]);

  function handleSave() {
    const pleatTypes = useCatalogStore.getState().pleatTypes;
    const result = validatePleatType(name, ratioText, pleatTypes, pleat?.id);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const saved = pleat !== null ? updatePleatType(pleat.id, name, ratioText) : addPleatType(name, ratioText) !== null;
    if (saved) onClose();
  }

  return (
    <FormModal
      visible={visible}
      title={pleat !== null ? 'Pile Türünü Düzenle' : 'Yeni Pile Türü'}
      onClose={onClose}
      onSave={handleSave}
      canSave
    >
      <View className="gap-1.5">
        <AppText variant="label">Ad</AppText>
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Katsayı</AppText>
        <TextInput
          value={ratioText}
          onChangeText={(text) => {
            setRatioText(text);
            setError(null);
          }}
          keyboardType="decimal-pad"
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      {error !== null && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px]" style={{ color: DANGER_FG }}>
          {error}
        </AppText>
      )}
    </FormModal>
  );
}
