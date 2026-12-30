import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import type { ContractClause } from '@shared/domain/contractClause';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface ContractClauseFormBoxProps {
  visible: boolean;
  /** Verilirse düzenleme kipi; yoksa yeni madde. */
  clause: ContractClause | null;
  /** Etikette görünen madde numarası ("Madde N"): düzenlemede mevcut sırası, yenide sona eklenecek sıra. */
  number: number;
  onClose: () => void;
}

/**
 * Sözleşme maddesi ekle/düzenle formu (Sözleşme + İmza S-d): tek çok satırlı
 * alan, Enter satır ekler. Metin kırpıldıktan sonra boşsa Kaydet pasif
 * (boş madde saklanmaz).
 */
export function ContractClauseFormBox({ visible, clause, number, onClose }: ContractClauseFormBoxProps) {
  const addContractClause = useCatalogStore((state) => state.addContractClause);
  const updateContractClause = useCatalogStore((state) => state.updateContractClause);

  const [text, setText] = useState('');

  useEffect(() => {
    if (!visible) return;
    setText(clause?.text ?? '');
  }, [visible, clause?.id]);

  const canSave = text.trim() !== '';

  function handleSave() {
    if (!canSave) return;
    const saved =
      clause !== null
        ? withCatalogMessage('contractClauses', MESSAGES.clauseSaved, () => updateContractClause(clause.id, text))
        : withCatalogMessage('contractClauses', MESSAGES.clauseAdded, () => addContractClause(text)) !== null;
    if (saved) onClose();
  }

  return (
    <FormModal
      visible={visible}
      title={clause !== null ? 'Maddeyi Düzenle' : 'Yeni Madde'}
      onClose={onClose}
      onSave={handleSave}
      canSave={canSave}
    >
      <View className="gap-1.5">
        <AppText variant="label">{`Madde ${number}`}</AppText>
        <TextInput allowFontScaling={false}
          value={text}
          onChangeText={setText}
          {...placeholder('Madde metni')}
          multiline
          autoCapitalize="sentences"
          accessibilityLabel={`Madde ${number}`}
          className={FIELD_CLASS}
          style={{ minHeight: TOUCH.fieldHeight * 3.5, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </View>
    </FormModal>
  );
}
