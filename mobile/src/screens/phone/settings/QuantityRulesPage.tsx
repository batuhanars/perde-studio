import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { PHONE_MESSAGES } from '../../../lib/messages';
import { withCatalogMessage } from '../../../store/actionMessages';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { PhoneButton } from '../PhoneButton';
import { PhoneSubPage } from '../PhoneSubPage';
import { PhoneTextField } from '../PhoneTextField';
import { parseRules, rulesExampleRows, type RulesDraft, type RuleValues } from './rulesExample';

const text = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

function saveRules(values: RuleValues) {
  withCatalogMessage('settings', PHONE_MESSAGES.quantityRulesSaved, () => {
    const store = useCatalogStore.getState();
    store.setMinPliseM2(values.minPliseM2);
    store.setMinMechanicalM2(values.minMechanicalM2);
    store.setQuantityRoundStep(values.quantityRoundStep);
  });
}

/** En az m² ve yuvarlama: üç alan, canlı örnek, tek "Kaydet". */
export function QuantityRulesPage() {
  const readOnly = useAccountReadOnly();
  const minPliseM2 = useCatalogStore((state) => state.settings.minPliseM2);
  const minMechanicalM2 = useCatalogStore((state) => state.settings.minMechanicalM2);
  const quantityRoundStep = useCatalogStore((state) => state.settings.quantityRoundStep);
  const stored: RulesDraft = { minPlise: text(minPliseM2), minMechanical: text(minMechanicalM2), roundStep: text(quantityRoundStep) };
  const [draft, setDraft] = useState<RulesDraft>(stored);
  const values = parseRules(draft);
  const changed =
    values !== null &&
    (values.minPliseM2 !== minPliseM2 || values.minMechanicalM2 !== minMechanicalM2 || values.quantityRoundStep !== quantityRoundStep);
  // Geçersiz bir alan varken örnek kayıtlı kurallarla kalır.
  const rows = rulesExampleRows(values ?? { minPliseM2, minMechanicalM2, quantityRoundStep });

  const field = (key: keyof RulesDraft, label: string, note?: string) => (
    <View className="gap-1">
      <PhoneTextField
        label={label}
        value={draft[key]}
        onChangeText={(next) => setDraft((current) => ({ ...current, [key]: next }))}
        keyboardType="decimal-pad"
        editable={!readOnly}
      />
      {note !== undefined && <AppText variant="subtitle">{note}</AppText>}
    </View>
  );

  return (
    <PhoneSubPage
      title="En Az m² ve Yuvarlama"
      footer={readOnly ? undefined : <PhoneButton label="Kaydet" disabled={!changed} onPress={() => values !== null && saveRules(values)} />}
    >
      <AppText variant="subtitle">Boş bıraktığınız kural uygulanmaz. Miktarı her üründe elle değiştirebilirsiniz.</AppText>
      {field('minPlise', 'Plisede en az (m²)')}
      {field('minMechanical', 'Diğer mekaniklerde en az (m²)', 'Stor, dikey stor, zebra, jaluzi ve tül stor.')}
      {field('roundStep', 'Yuvarlama adımı (mt / m²)', 'Kumaş dahil hesaplanan her miktarı bu adımın katına yukarı yuvarlar.')}
      {values === null && <AppText className="font-sans-semibold text-[14.5px] text-danger-fg">Değer boş ya da sıfırdan büyük olmalı.</AppText>}
      <View className="gap-1.5 rounded-[14px] border border-line-soft bg-white p-3">
        <AppText variant="label">Örnek</AppText>
        {rows.map((row) => (
          <View key={row.label} className="flex-row flex-wrap justify-between gap-x-3">
            <AppText variant="subtitle">{row.label}</AppText>
            <AppText className="font-num-semibold text-[16px]">{row.text}</AppText>
          </View>
        ))}
      </View>
    </PhoneSubPage>
  );
}
