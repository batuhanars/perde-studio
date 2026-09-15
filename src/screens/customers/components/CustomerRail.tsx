import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

/**
 * Sol menü (contract §7a). Tek gezinme öğesi "Müşteriler" — Kumaş Kataloğu ·
 * Ayarlar · Profil sahibi kararıyla çizilmez (contract §2/4: "çalışmayan
 * düğme ustada 'bozuk' hissi yaratır").
 *
 * Üstteki uygulama adı/firma bloğu ve alttaki kullanıcı bloğu **temsilidir**
 * (contract: "Temsilidir: ad girişi yok" / "Temsili") — `MeasurementScreen`in
 * `demoOrderContext`iyle aynı gerekçe: gerçek bir hesap/oturum kaydı Faz
 * 1'in bu turunda yok. Metinler tasarım kaynağından (.dc.html) birebir
 * alınmadı — dosya bu depoya henüz eklenmedi (contract §0 kaynak listesi,
 * madde 3) — bu yüzden yer tutucu: PM gerçek kopyayı doğrularsa tek satır
 * değişir.
 */
export function CustomerRail() {
  return (
    <View className="h-full bg-primary-dark px-5 py-5">
      <View className="gap-0.5">
        <AppText variant="body" className="font-sans-bold text-[19px] text-white">
          Ölçüm
        </AppText>
        <AppText variant="body" className="font-sans-semibold text-[12.5px] text-white/62">
          Perde Dükkanı
        </AppText>
      </View>

      <View className="mt-6 gap-1.5">
        <View
          className="items-start justify-center rounded-[10px] bg-primary px-3.5"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[16.5px] text-white">
            Müşteriler
          </AppText>
        </View>
      </View>

      <View className="flex-1" />

      <View className="gap-0.5 border-t border-white/16 pt-3">
        <AppText variant="body" className="font-sans-bold text-sm text-white">
          Kullanıcı
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[12.5px] text-white/62">
          Yönetici
        </AppText>
      </View>
    </View>
  );
}
