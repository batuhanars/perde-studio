import { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCustomerStore } from '../../../store/customerStore';
import { normalizeOptionalText } from '../../../lib/text';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';

interface NewCustomerBoxProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * "Yeni Müşteri" kutusu (contract §7a-3). Sistem `Alert` KULLANILMAZ —
 * `TemplatePicker`in aynı iskeleti: uygulama içi kutu, köşe 18, başlık
 * şeridi + sağda 48x48 kapatma düğmesi.
 *
 * **Yalnız oluşturma kipi** (contract §3 "Tur 1a'da sapma": "kutu yalnız
 * oluşturma kipiyle doğar… düzenleme kipi Tur 1b'de eklenir — giriş noktası
 * o turda geliyor, kip bir tur boyunca ölü kod olarak beklemez"). Bu yüzden
 * `mode`/`initialValues` gibi bir prop YOK — Tur 1b müşteri detayından
 * "Bilgileri Düzenle" gelince bu component'e ikinci bir kip eklenecek, şimdi
 * eklemek kullanılmayan bir dal bırakırdı.
 *
 * **Kaydedince yalnız kutu kapanır** (contract §3'ün geçici sapması: asıl
 * kural "doğrudan detayına gidilir", ama detay ekranı Tur 1b'de geliyor).
 */
export function NewCustomerBox({ visible, onClose }: NewCustomerBoxProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const addCustomer = useCustomerStore((state) => state.addCustomer);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const canSave = normalizeOptionalText(name) !== null;

  function resetAndClose() {
    setName('');
    setPhone('');
    setAddress('');
    onClose();
  }

  function handleSave() {
    // Savunma: düğme zaten `canSave` iken pasif, ama store kendi başına da
    // boş adı reddediyor (`addCustomer`, contract §7a-3 — FAZ0 §7b'nin
    // "boş adlı oda oluşmaz" kuralının aynısı). İki katman aynı kuralı
    // uyguluyor, ikinci katman UI'nin atlanabileceği bir çağrıya (ör. test)
    // karşı savunma.
    const id = addCustomer({ name, phone, address });
    if (id === null) return;
    resetAndClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={resetAndClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '85%' }}>
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title">Yeni Müşteri</AppText>
            <Pressable
              onPress={resetAndClose}
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="gap-4 p-6">
            <View className="gap-1.5">
              <AppText variant="label">Ad</AppText>
              <TextInput
                value={name}
                onChangeText={setName}
                className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
                style={{ height: TOUCH.fieldHeight }}
              />
            </View>

            <View className="gap-1.5">
              <AppText variant="label">Telefon</AppText>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
                style={{ height: TOUCH.fieldHeight }}
              />
            </View>

            <View className="gap-1.5">
              <AppText variant="label">Adres</AppText>
              <TextInput
                value={address}
                onChangeText={setAddress}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-3 font-sans text-base text-text"
                style={{ minHeight: TOUCH.fieldHeight * 1.6 }}
              />
            </View>
          </ScrollView>

          <View className="border-t border-line p-5">
            <Pressable
              onPress={handleSave}
              disabled={!canSave}
              accessibilityLabel="Kaydet"
              className={canSave ? 'items-center justify-center rounded-xl bg-primary' : 'items-center justify-center rounded-xl bg-primary/40'}
              style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
            >
              <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                Kaydet
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
