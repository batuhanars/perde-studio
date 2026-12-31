import { useEffect, useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { FormModal } from '../../components/shared/FormModal';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { pickLogoDataUri } from '../../documents/logoPicker';
import { isLogoDataUri } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { logoInnerSize, TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface ShopInfoFormBoxProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Firma bilgisi formu (PDF Belge B-a): Firma adı, Adres (çok satırlı), Telefon, Vergi Dairesi, Vergi No (P1; yalnız sözleşmede basılır).
 * Hiçbir alan zorunlu değil (zorunluluk belgede, B-f); boş alan `null` saklanır
 * (`setShopInfo`). Adres çok satırlı ama Enter satır eklemez, sonraki alana
 * geçer (`useFieldChain` `submitBehavior: 'submit'`); uzun adres kendiliğinden
 * kaydırmadan sarar.
 *
 * Logo (Logo contract §2) bu formun yerel durumudur, alanlarla aynı yerde:
 * seçim/kaldırma yalnız `logo` durumunu değiştirir, depoya "Kaydet"te yazılır;
 * form kapanıp yeniden açılınca (vazgeçme dahil) `useEffect` depodaki logoyu
 * geri yükler, yani vazgeçilen değişiklik kendiliğinden geri alınır.
 */
export function ShopInfoFormBox({ visible, onClose }: ShopInfoFormBoxProps) {
  const setShopInfo = useCatalogStore((state) => state.setShopInfo);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [logo, setLogo] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const chain = useFieldChain(5);

  useEffect(() => {
    if (!visible) return;
    const settings = useCatalogStore.getState().settings;
    setName(settings.shopName ?? '');
    setAddress(settings.shopAddress ?? '');
    setPhone(settings.shopPhone ?? '');
    setTaxOffice(settings.shopTaxOffice ?? '');
    setTaxNumber(settings.shopTaxNumber ?? '');
    setLogo(settings.shopLogo);
  }, [visible]);

  function handleSave() {
    withCatalogMessage('settings', MESSAGES.shopSaved, () => setShopInfo({ name, address, phone, logo, taxOffice, taxNumber }));
    onClose();
  }

  async function handlePickLogo() {
    if (picking) return;
    setPicking(true);
    try {
      const picked = await pickLogoDataUri();
      if (picked !== null) setLogo(picked); // iptalde (null) hiçbir şey değişmez
    } catch {
      AppAlert.alert('Logo yüklenemedi', 'Logo yüklenemedi. Başka bir görsel deneyin.');
    } finally {
      setPicking(false);
    }
  }

  function confirmRemoveLogo() {
    AppAlert.alert('Logo kaldırılsın mı?', 'Belgelerin başlığında baş harfler görünür.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => setLogo(null) },
    ]);
  }

  return (
    <FormModal visible={visible} title="Firma Bilgileri" onClose={onClose} onSave={handleSave} canSave>
      {/* Dar ekranda logo düğmeleri alt satıra iner. */}
      <View className="flex-row flex-wrap items-center gap-3">
        {isLogoDataUri(logo) && (
          <View className="items-center justify-center overflow-hidden rounded-xl border border-line bg-white" style={{ width: TOUCH.fieldHeight, height: TOUCH.fieldHeight }}>
            <Image source={{ uri: logo }} resizeMode="contain" accessibilityLabel="Logo önizlemesi" style={{ width: logoInnerSize(TOUCH.fieldHeight), height: logoInnerSize(TOUCH.fieldHeight) }} />
          </View>
        )}
        <Pressable
          onPress={handlePickLogo}
          disabled={picking}
          accessibilityLabel={isLogoDataUri(logo) ? 'Logoyu Değiştir' : 'Logo Ekle'}
          className="items-center justify-center rounded-xl border-[1.5px] border-primary-border bg-white px-5"
          style={{ height: TOUCH.fieldHeight, opacity: picking ? 0.5 : 1 }}
        >
          <AppText variant="body" className="font-sans-bold text-[16px] text-primary-dark">
            {isLogoDataUri(logo) ? 'Logoyu Değiştir' : 'Logo Ekle'}
          </AppText>
        </Pressable>
        {isLogoDataUri(logo) && (
          <Pressable
            onPress={confirmRemoveLogo}
            accessibilityLabel="Logoyu Kaldır"
            className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="body" className="font-sans-bold text-[16px] text-text-secondary">
              Logoyu Kaldır
            </AppText>
          </Pressable>
        )}
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Firma adı</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(0)}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          accessibilityLabel="Firma adı"
          {...placeholder('Örn. Yılmaz Perde')}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Adres</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(1)}
          value={address}
          onChangeText={setAddress}
          multiline
          autoCapitalize="words"
          accessibilityLabel="Adres"
          {...placeholder('Mahalle, sokak, kapı no, ilçe, il')}
          className={FIELD_CLASS}
          style={{ minHeight: TOUCH.fieldHeight * 1.8, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Telefon</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(2)}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          accessibilityLabel="Telefon"
          {...placeholder('Örn. 0532 000 00 00')}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Vergi Dairesi</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(3)}
          value={taxOffice}
          onChangeText={setTaxOffice}
          autoCapitalize="words"
          accessibilityLabel="Vergi Dairesi"
          {...placeholder('Örn. Kadıköy')}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Vergi No</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(4)}
          value={taxNumber}
          onChangeText={setTaxNumber}
          keyboardType="number-pad"
          accessibilityLabel="Vergi No"
          {...placeholder('10 ya da 11 hane')}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>
    </FormModal>
  );
}
