import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Customer } from '../../../domain/customer';
import { initialsFromName } from '../../../domain/customer';

/** Kartın kendi tabanı — tasarımda tek sütun sıkışmasın diye seçilen genişlik
 * (contract §7a "tasarımda iki sütun — dar ekranda tek sütuna iner, sabit
 * sütun sayısı yazılmaz"; sayı contract'ta yok, `TemplateCard`in aynı
 * tekniğinin (`flex-1 basis-[150px]`) DEV kararıyla genişletilmiş hâli). */
const CARD_BASIS = 320;

interface CustomerCardProps {
  customer: Customer;
}

/**
 * Tek müşteri kartı (contract §7a). Tamamı dokunulabilir — Tur 1a'da
 * dokunuşun gideceği bir detay ekranı henüz yok (Tur 1b'nin işi), bu yüzden
 * `onPress` şimdilik alınmıyor; PM detay ekranını bağladığında tek satırlık
 * bir prop eklenir.
 *
 * **Son sipariş / sipariş sayısı her zaman "—" / "0 sipariş".** `Order` tipi
 * bu turda yok (contract §6, Tur 1b'nin işi) — müşterinin hiç siparişi
 * olmadığı durum zaten contract'ın kendi kuralı ("Müşterinin hiç siparişi
 * yoksa tarih yerine '—', rozet '0 sipariş'"), Tur 1a'da TÜM müşteriler bu
 * durumda. Sipariş verisi geldiğinde bu iki değer prop'a çevrilir.
 */
export function CustomerCard({ customer }: CustomerCardProps) {
  return (
    <Pressable
      className="flex-row items-center gap-3.5 rounded-[14px] border border-line-softer bg-white p-3.5"
      style={{ minHeight: 88, flexBasis: CARD_BASIS, flexGrow: 1 }}
    >
      <View className="items-center justify-center rounded-xl bg-primary-light" style={{ width: 52, height: 52 }}>
        <AppText variant="body" className="font-sans-bold text-[19px] text-primary-dark">
          {initialsFromName(customer.name)}
        </AppText>
      </View>

      <View className="flex-1 gap-0.5">
        <AppText variant="body" className="font-sans-bold text-[19px] text-text" numberOfLines={1}>
          {customer.name}
        </AppText>
        <AppText variant="measurement" className="text-[17px] text-text-muted" numberOfLines={1}>
          {customer.phone ?? '—'}
        </AppText>
      </View>

      <View className="items-end gap-1.5">
        <AppText variant="measurement" className="text-[17px] font-num-semibold text-text-secondary">
          —
        </AppText>
        <View className="rounded-full bg-primary-light px-2.5 py-[3px]">
          <AppText variant="body" className="font-sans-bold text-[13px] text-primary-dark">
            0 sipariş
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}
