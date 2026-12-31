import { useRouter } from 'expo-router';
import { useState } from 'react';

import { pleatTypesNewestFirst, type PleatType } from '@shared/domain/catalog';
import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { PleatTypeFormBox } from '../../settings/PleatTypeFormBox';
import { PhoneButton } from '../PhoneButton';
import { PhoneSubPage } from '../PhoneSubPage';
import { allowanceRowValue, variantsRowValue } from './settingsSummary';
import { AllowanceSheet } from './AllowanceSheet';
import { SettingsGroup, SettingsRow } from './SettingsRow';

/** Pile, Pay ve Türler: pile türleri, kumaş payı, perde türleri, en az m² ve yuvarlama. */
export function PriceSettingsPage() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const allPleats = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const settings = useCatalogStore((state) => state.settings);
  const [form, setForm] = useState<{ pleat: PleatType | null } | null>(null);
  const [allowanceOpen, setAllowanceOpen] = useState(false);
  const pleats = pleatTypesNewestFirst(allPleats.filter((pleat) => pleat.archivedAt === null));
  const hasRule = settings.minPliseM2 !== null || settings.minMechanicalM2 !== null || settings.quantityRoundStep !== null;

  return (
    <PhoneSubPage title="Pile, Pay ve Türler">
      {pleats.length === 0 ? (
        <>
          <AppText variant="label">Pile türleri</AppText>
          <AppText variant="subtitle">Henüz pile türü yok. Tül ve fonda kumaş miktarı pileden hesaplanır.</AppText>
        </>
      ) : (
        <SettingsGroup title="Pile türleri">
          {pleats.map((pleat) => (
            <SettingsRow
              key={pleat.id}
              label={pleat.name}
              value={`${formatMeasurement(pleat.ratio)} kat`}
              onPress={readOnly ? undefined : () => setForm({ pleat })}
            />
          ))}
        </SettingsGroup>
      )}
      {!readOnly && <PhoneButton label="Pile Türü Ekle" tone="dashed" onPress={() => setForm({ pleat: null })} />}

      <SettingsGroup title="Hesaplama">
        <SettingsRow
          label="Kumaş payı"
          sub="Her tül ve fona eklenir"
          value={allowanceRowValue(settings.fabricAllowanceCm)}
          onPress={readOnly ? undefined : () => setAllowanceOpen(true)}
        />
        <SettingsRow
          label="Perde türleri"
          sub="Jaluzi ve plisede tür farkı"
          value={variantsRowValue(variants)}
          onPress={() => router.push('/settings/variants' as never)}
        />
        <SettingsRow
          label="En az m² ve yuvarlama"
          sub="Hesaplanan miktara uygulanır"
          value={hasRule ? 'Var' : 'Yok'}
          onPress={() => router.push('/settings/rules' as never)}
        />
      </SettingsGroup>

      <PleatTypeFormBox visible={form !== null} pleat={form?.pleat ?? null} removable onClose={() => setForm(null)} />
      {allowanceOpen && <AllowanceSheet onClose={() => setAllowanceOpen(false)} />}
    </PhoneSubPage>
  );
}
