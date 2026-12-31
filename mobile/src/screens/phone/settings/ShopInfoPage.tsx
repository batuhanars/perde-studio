import { useState } from 'react';
import { Image, View } from 'react-native';

import { isLogoDataUri } from '@shared/domain/catalog';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { logoInnerSize, TOUCH } from '../../../theme/layout';
import { ShopInfoFormBox } from '../../settings/ShopInfoFormBox';
import { PhoneButton } from '../PhoneButton';
import { PhoneSubPage } from '../PhoneSubPage';

const LOGO_BOX = TOUCH.buttonMax * 1.5;

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <View className="gap-0.5 border-b border-line pb-2">
      <AppText variant="label">{label}</AppText>
      <AppText className="font-sans-medium text-[16px]">{value ?? '—'}</AppText>
    </View>
  );
}

/** Firma Bilgileri: tabletteki kartın alanları; düzenleme aynı formla. */
export function ShopInfoPage() {
  const settings = useCatalogStore((state) => state.settings);
  const readOnly = useAccountReadOnly();
  const [formOpen, setFormOpen] = useState(false);
  const logo = settings.shopLogo;

  return (
    <PhoneSubPage
      title="Firma Bilgileri"
      footer={readOnly ? null : <PhoneButton label="Düzenle" onPress={() => setFormOpen(true)} />}
    >
      {isLogoDataUri(logo) && (
        <View className="self-start overflow-hidden rounded-2xl border border-line bg-white p-2">
          <Image
            source={{ uri: logo }}
            resizeMode="contain"
            accessibilityLabel="Firma logosu"
            style={{ width: logoInnerSize(LOGO_BOX), height: logoInnerSize(LOGO_BOX) }}
          />
        </View>
      )}
      <Field label="Firma adı" value={settings.shopName} />
      <Field label="Adres" value={settings.shopAddress} />
      <Field label="Telefon" value={settings.shopPhone} />
      <Field label="Vergi Dairesi" value={settings.shopTaxOffice} />
      <Field label="Vergi No" value={settings.shopTaxNumber} />
      <AppText variant="subtitle">Teklif, imalat föyü ve sözleşmenin başlığına basılır.</AppText>
      <ShopInfoFormBox visible={formOpen} onClose={() => setFormOpen(false)} />
    </PhoneSubPage>
  );
}
