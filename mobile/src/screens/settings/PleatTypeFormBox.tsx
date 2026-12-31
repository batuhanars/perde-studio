import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { FormModal } from '../../components/shared/FormModal';
import { FormRemoveButton } from '../../components/shared/FormRemoveButton';
import { confirmRemovePleat } from './confirmRemoveCatalogType';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { validatePleatType, type PleatType } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface PleatTypeFormBoxProps {
  visible: boolean;
  /** Verilirse düzenleme kipi; yoksa yeni pile türü. */
  pleat: PleatType | null;
  onClose: () => void;
  /** Kaydedilince yeni/güncellenen pile türünün id'si (Kumaş ve Fiyat penceresi seçili getirmek için kullanır; A-h). */
  onSaved?: (pleatTypeId: string) => void;
  /** Düzenlemede formun içinde "Kaldır" çıkar (telefonda satır menüsü yok). */
  removable?: boolean;
}

/**
 * Pile türü ekle/düzenle formu (Fiyat contract §5c, F9): Ad + Katsayı.
 * Kaydet'e basınca `validatePleatType` çalışır; hata metni ("Pile adı boş
 * olamaz." / "Katsayı sıfırdan büyük olmalı." / "Bu adla bir pile türü zaten
 * var.") alanların altında görünür, kullanıcı yazmaya başlayınca kalkar.
 * Katsayı `parseNum`dan geçer (virgül kabul, `Number()` yok).
 */
export function PleatTypeFormBox({ visible, pleat, onClose, onSaved, removable = false }: PleatTypeFormBoxProps) {
  const addPleatType = useCatalogStore((state) => state.addPleatType);
  const updatePleatType = useCatalogStore((state) => state.updatePleatType);

  const [name, setName] = useState('');
  const [ratioText, setRatioText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chain = useFieldChain(2);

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
    let savedId: string | null;
    if (pleat !== null) {
      savedId = withCatalogMessage('pleatTypes', MESSAGES.pleatSaved, () => updatePleatType(pleat.id, name, ratioText)) ? pleat.id : null;
    } else {
      savedId = withCatalogMessage('pleatTypes', MESSAGES.pleatAdded, () => addPleatType(name, ratioText));
    }
    if (savedId === null) return;
    onSaved?.(savedId);
    onClose();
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
        <TextInput allowFontScaling={false}
          {...chain.field(0)}
          value={name}
          accessibilityLabel="Ad"
          {...placeholder('Pile adı')}
          autoCapitalize="words"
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
        <TextInput allowFontScaling={false}
          {...chain.field(1)}
          value={ratioText}
          accessibilityLabel="Katsayı"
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
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
          {error}
        </AppText>
      )}

      {removable && pleat !== null && <FormRemoveButton onPress={() => confirmRemovePleat(pleat, onClose)} />}
    </FormModal>
  );
}
