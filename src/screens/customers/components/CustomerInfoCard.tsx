import { useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Customer } from '../../../domain/customer';
import { addressMapUrl, canCallCustomer, canLocateCustomer, initialsFromName, phoneCallUrl } from '../../../domain/customer';
import type { Rect } from '../../measurement/components/keypadPosition';
import { CustomerInfoMenu } from './CustomerInfoMenu';

const AVATAR_SIZE = 66;
const ACTION_BUTTON_HEIGHT = 56;

interface CustomerInfoCardProps {
  customer: Customer;
  /** ⋮ menüsünden "Bilgileri Düzenle"ye dokununca (contract §7b). */
  onEdit: () => void;
}

/**
 * Müşteri detayının bilgi kartı (Sipariş Akışı Tur 1b, contract §7b).
 *
 * **Müşteri No Tur 1'de ÇİZİLMEZ** (§9-2, ustaya sorulacak açık soru) —
 * geriye Telefon · Adres iki alan kalıyor. Dar ekranda alt alta inme
 * `flex-wrap` ile KENDİLİĞİNDEN oluyor, JS ölçümü gerekmiyor: burada HER
 * ZAMAN tam olarak iki sabit blok var, `CustomerGrid`in `computeCardWidth`
 * ihtiyaç duyduğu "tek eleman + flexGrow satırı doldurur" hatası
 * (contract §7a-4 madde 2) burada hiç oluşmuyor — o hata tam olarak "1
 * eleman kalınca flexGrow'un satırı doldurması"ydı, burada eleman sayısı
 * sabit 2.
 *
 * **Ara/Konum `null` alanda görünürde pasif** (contract §7b): `disabled`
 * hem dokunmayı engelliyor hem `canCallCustomer`/`canLocateCustomer`in
 * (saf, testli) belirlediği soluk renkle görsel karşılığını veriyor.
 *
 * **Ara/Konum'un yeri düzeltildi** (contract §7b-2 madde 3, PM cihaz
 * doğrulaması 2026-09-15): İlk sürümde kartın ALTINDA, tam genişlikte ayrı
 * bir satırdaydı — contract §7b "sağda iki düğme" diyor, yani avatar +
 * Telefon/Adres ile AYNI satırda, sağ tarafta. Şimdi ikisi de aynı üst
 * satırın (`flex-row flex-wrap`) çocuğu: avatar+sütunlar bloğu ve
 * Ara/Konum bloğu yan yana, sığmayan dar ekranda `flex-wrap` ile
 * KENDİLİĞİNDEN alt satıra iner (contract'ın kendi izniyle: "dar ekranda
 * alta inebilir") — JS ölçümü burada da gerekmiyor.
 *
 * **⋮ menüsü** G10k kalıbının aynısı, bkz. `CustomerInfoMenu`. Sağ üst
 * köşede, contract bunun tam konumunu tarif etmiyor — dev kararı, PM cihaz
 * doğrulamasında bu konuma bir düzeltme istemedi.
 */
export function CustomerInfoCard({ customer, onEdit }: CustomerInfoCardProps) {
  const moreButtonRef = useRef<View>(null);
  const [menuAnchor, setMenuAnchor] = useState<Rect | null>(null);

  const canCall = canCallCustomer(customer.phone);
  const canLocate = canLocateCustomer(customer.address);

  function handleCall() {
    if (!canCall || customer.phone === null) return;
    Linking.openURL(phoneCallUrl(customer.phone));
  }

  function handleLocate() {
    if (!canLocate || customer.address === null) return;
    Linking.openURL(addressMapUrl(customer.address));
  }

  function handleMorePress() {
    moreButtonRef.current?.measureInWindow((x, y, width, height) => {
      setMenuAnchor({ x, y, width, height });
    });
  }

  function handleEditFromMenu() {
    setMenuAnchor(null);
    onEdit();
  }

  return (
    <View className="mx-6 mt-5 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 flex-row flex-wrap items-start gap-6">
          <View className="flex-row items-start gap-5">
            <View
              className="items-center justify-center rounded-2xl bg-primary-light"
              style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
            >
              <AppText variant="body" className="font-sans-bold text-[23px] text-primary-dark">
                {initialsFromName(customer.name)}
              </AppText>
            </View>

            <View className="flex-row flex-wrap gap-5">
              <View className="gap-1.5" style={{ minWidth: 160, flexGrow: 1, flexBasis: 160 }}>
                <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
                  Telefon
                </AppText>
                <AppText variant="measurement" className="text-[23px] font-num-semibold text-text">
                  {customer.phone ?? '—'}
                </AppText>
              </View>

              <View className="gap-1.5" style={{ minWidth: 220, flexGrow: 1.4, flexBasis: 220 }}>
                <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
                  Adres
                </AppText>
                <AppText
                  variant="body"
                  className="font-sans-medium text-[17px] text-text-secondary"
                  style={{ lineHeight: 22 }}
                >
                  {customer.address ?? '—'}
                </AppText>
              </View>
            </View>
          </View>

          {/* Ara/Konum — contract §7b "sağda iki düğme": avatar+sütunlar
              bloğuyla AYNI satırda, sağ tarafta. Sığmayan dar ekranda
              flex-wrap ile kendiliğinden alt satıra iner. */}
          <View className="flex-row gap-3" style={{ minWidth: 232 }}>
            <Pressable
              onPress={handleCall}
              disabled={!canCall}
              accessibilityLabel="Ara"
              className={
                canCall
                  ? 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-primary px-[22px]'
                  : 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line px-[22px]'
              }
              style={{ height: ACTION_BUTTON_HEIGHT }}
            >
              <AppText
                variant="body"
                className={canCall ? 'font-sans-bold text-base text-primary-dark' : 'font-sans-bold text-base text-text-label'}
              >
                Ara
              </AppText>
            </Pressable>

            <Pressable
              onPress={handleLocate}
              disabled={!canLocate}
              accessibilityLabel="Konum"
              className={
                canLocate
                  ? 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong px-[22px]'
                  : 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line px-[22px]'
              }
              style={{ height: ACTION_BUTTON_HEIGHT }}
            >
              <AppText
                variant="body"
                className={
                  canLocate ? 'font-sans-bold text-base text-text-secondary' : 'font-sans-bold text-base text-text-label'
                }
              >
                Konum
              </AppText>
            </Pressable>
          </View>
        </View>

        <Pressable
          ref={moreButtonRef}
          onPress={handleMorePress}
          accessibilityLabel="Müşteri seçenekleri"
          className="items-center justify-center rounded-full"
          style={{ minWidth: 44, minHeight: 44 }}
        >
          <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
        </Pressable>
      </View>

      {menuAnchor && (
        <CustomerInfoMenu anchorRect={menuAnchor} onEdit={handleEditFromMenu} onClose={() => setMenuAnchor(null)} />
      )}
    </View>
  );
}
