import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ShopInfoFormBox } from './ShopInfoFormBox';

interface InfoRowProps {
  label: string;
  value: string | null;
}

function InfoRow({ label, value }: InfoRowProps) {
  return (
    <View className="gap-0.5">
      <AppText variant="subtitle" className="font-sans-semibold text-[14.5px] text-text-muted">
        {label}
      </AppText>
      <AppText variant="body" className="font-sans-semibold text-[16.5px]">
        {value ?? '—'}
      </AppText>
    </View>
  );
}

/**
 * "Firma Bilgileri" kartı (PDF Belge B-a): Firma adı / Adres / Telefon,
 * boşken "—". "Düzenle" `ShopInfoFormBox`u açar. Teklif ve imalat föyünün
 * başlığına basılır.
 */
export function ShopInfoCard() {
  const name = useCatalogStore((state) => state.settings.shopName);
  const address = useCatalogStore((state) => state.settings.shopAddress);
  const phone = useCatalogStore((state) => state.settings.shopPhone);
  const [formOpen, setFormOpen] = useState(false);

  return (
    <View className="flex-1 gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Firma Bilgileri
      </AppText>

      <InfoRow label="Firma adı" value={name} />
      <InfoRow label="Adres" value={address} />
      <InfoRow label="Telefon" value={phone} />

      <AppText variant="subtitle" className="text-[13.5px]">
        Teklif ve imalat föyünün başlığına basılır.
      </AppText>

      <Pressable
        onPress={() => setFormOpen(true)}
        accessibilityLabel="Firma bilgilerini düzenle"
        className="items-center justify-center rounded-xl border-[1.5px] border-primary-border bg-white"
        style={{ height: TOUCH.fieldHeight }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
          Düzenle
        </AppText>
      </Pressable>

      <ShopInfoFormBox visible={formOpen} onClose={() => setFormOpen(false)} />
    </View>
  );
}
