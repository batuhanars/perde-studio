import { useState, type ReactNode } from 'react';
import { Image, Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { isLogoDataUri, shopInitials } from '@shared/domain/catalog';
import { partyTaxLine } from '@shared/domain/contract';
import { useAccountReadOnly } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { logoInnerSize, TOUCH } from '../../theme/layout';
import { AVATAR_SIZE } from '../customers/components/customerInfoLayout';
import { ShopInfoFormBox } from './ShopInfoFormBox';

/**
 * Ayarlar'ın üstündeki tam genişlik "Firma Bilgileri" kartı (PDF Belge B-a,
 * B-l), müşteri detayındaki bilgi kartının (`CustomerInfoCard`) deseniyle:
 * solda baş harf kutusu (logo varsa logo, beyaz zeminde `contain`; firma adı
 * boşken boş soluk kutu), yanında firma adı (büyük), adres, telefon (boşsa
 * "—"), sağda "Düzenle" (`ShopInfoFormBox`). `children` kartın İÇİNDE, ince
 * ayraçtan sonra çizilir (sekme çubuğu).
 */
export function ShopInfoCard({ children }: { children?: ReactNode }) {
  const name = useCatalogStore((state) => state.settings.shopName);
  const address = useCatalogStore((state) => state.settings.shopAddress);
  const phone = useCatalogStore((state) => state.settings.shopPhone);
  const logo = useCatalogStore((state) => state.settings.shopLogo);
  const taxOffice = useCatalogStore((state) => state.settings.shopTaxOffice);
  const taxNumber = useCatalogStore((state) => state.settings.shopTaxNumber);
  const [formOpen, setFormOpen] = useState(false);
  const readOnly = useAccountReadOnly(); // salt okunur hesap: firma bilgisi okunur, Düzenle yok (W5b)

  return (
    <View className="rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <View className="flex-row items-start gap-5">
        {isLogoDataUri(logo) ? (
          <View
            className="items-center justify-center overflow-hidden rounded-2xl border border-line bg-white"
            style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
          >
            <Image source={{ uri: logo }} resizeMode="contain" accessibilityLabel="Firma logosu" style={{ width: logoInnerSize(AVATAR_SIZE), height: logoInnerSize(AVATAR_SIZE) }} />
          </View>
        ) : (
          <View
            className={`items-center justify-center rounded-2xl ${name === null ? 'bg-surface-alt' : 'bg-primary-light'}`}
            style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
          >
            <AppText variant="body" className="font-sans-bold text-[23px] text-primary-dark">
              {shopInitials(name)}
            </AppText>
          </View>
        )}

        <View className="min-w-0 flex-1 gap-1">
          <AppText variant="body" className="font-sans-bold text-[23px] text-text" numberOfLines={2}>
            {name ?? '—'}
          </AppText>
          <AppText variant="body" className="font-sans-medium text-[17px] text-text-secondary" style={{ lineHeight: 22 }}>
            {address ?? '—'}
          </AppText>
          <AppText variant="measurement" className="font-num-semibold text-[19px] text-text">
            {phone ?? '—'}
          </AppText>
          {(taxOffice !== null || taxNumber !== null) && (
            <AppText variant="body" className="font-sans-medium text-[15px] text-text-secondary">
              {partyTaxLine({ taxOffice, taxNumber })}
            </AppText>
          )}
          <AppText variant="subtitle" className="mt-1 text-[13.5px]">
            Teklif, imalat föyü ve sözleşmenin başlığına basılır.
          </AppText>
        </View>

        {!readOnly && (
        <Pressable
          onPress={() => setFormOpen(true)}
          accessibilityLabel="Firma bilgilerini düzenle"
          className="items-center justify-center rounded-xl border-[1.5px] border-primary-border bg-white px-6"
          style={{ height: TOUCH.fieldHeight }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
            Düzenle
          </AppText>
        </Pressable>
        )}
      </View>

      {children !== undefined && (
        <View className="mt-4 border-t border-line-softer pt-4">{children}</View>
      )}

      <ShopInfoFormBox visible={formOpen} onClose={() => setFormOpen(false)} />
    </View>
  );
}
