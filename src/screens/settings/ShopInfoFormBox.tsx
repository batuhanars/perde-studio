import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface ShopInfoFormBoxProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Firma bilgisi formu (PDF Belge B-a): Firma adı, Adres (çok satırlı), Telefon.
 * Hiçbir alan zorunlu değil (zorunluluk belgede, B-f); boş alan `null` saklanır
 * (`setShopInfo`). Adres çok satırlı ama Enter satır eklemez, sonraki alana
 * geçer (`useFieldChain` `submitBehavior: 'submit'`); uzun adres kendiliğinden
 * kaydırmadan sarar.
 */
export function ShopInfoFormBox({ visible, onClose }: ShopInfoFormBoxProps) {
  const setShopInfo = useCatalogStore((state) => state.setShopInfo);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const chain = useFieldChain(3);

  useEffect(() => {
    if (!visible) return;
    const settings = useCatalogStore.getState().settings;
    setName(settings.shopName ?? '');
    setAddress(settings.shopAddress ?? '');
    setPhone(settings.shopPhone ?? '');
  }, [visible]);

  function handleSave() {
    setShopInfo({ name, address, phone });
    onClose();
  }

  return (
    <FormModal visible={visible} title="Firma Bilgileri" onClose={onClose} onSave={handleSave} canSave>
      <View className="gap-1.5">
        <AppText variant="label">Firma adı</AppText>
        <TextInput
          {...chain.field(0)}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          accessibilityLabel="Firma adı"
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Adres</AppText>
        <TextInput
          {...chain.field(1)}
          value={address}
          onChangeText={setAddress}
          multiline
          autoCapitalize="sentences"
          accessibilityLabel="Adres"
          className={FIELD_CLASS}
          style={{ minHeight: TOUCH.fieldHeight * 1.8, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Telefon</AppText>
        <TextInput
          {...chain.field(2)}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          accessibilityLabel="Telefon"
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>
    </FormModal>
  );
}
