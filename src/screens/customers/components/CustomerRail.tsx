import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

/**
 * Rail'in koyu zemininde opaklıklı beyaz tonları (contract §7a-4 madde 6,
 * sahibi fark etti). **Inline `style` — `className`in `text-white/62` /
 * `border-white/16` biçimi BİLEREK kullanılmıyor.**
 *
 * Cihazda ölçüldü: `text-white` (opaklıksız) doğru beyaz basıyor,
 * `text-white/62` aynı `AppText` birleştirme yolundan geçtiği hâlde
 * KOYU/siyah basıyor — kök neden `AppText`/`mergeTextClassName` DEĞİL
 * (ikisi de aynı mantıktan geçiyor, biri çalışıyor biri çalışmıyor).
 * Karşı kanıt: `NewCustomerBox`teki `bg-primary/40` (Kaydet pasif hâli)
 * cihazda doğru soluk basıyor — yani opaklık değiştirici NativeWind'de
 * genel olarak bozuk değil, özellikle `text-`/`border-` renklerinde
 * uygulanmıyor. Aynı çakışma varsa (ör. `bg-` dışı opaklıklı renk)
 * başka ekranda da çıkar; bu yama yalnız rail'e özel bir "tesadüf"
 * değil, aynı NativeWind sınırının BURADAKİ üç kullanım yeri.
 */
const RAIL_WHITE = {
  /** Firma adı ("Yıldırım Perde") — tasarım: beyazın %62'si. */
  companyName: 'rgba(255,255,255,0.62)',
  /** Kullanıcı rolü ("Saha ekibi") — tasarım: beyazın %60'ı. */
  role: 'rgba(255,255,255,0.6)',
  /** Kullanıcı bloğunun üstündeki ayırıcı çizgi. */
  divider: 'rgba(255,255,255,0.16)',
} as const;

/**
 * Sol menü (contract §7a). Tek gezinme öğesi "Müşteriler" — Kumaş Kataloğu ·
 * Ayarlar · Profil sahibi kararıyla çizilmez (contract §2/4: "çalışmayan
 * düğme ustada 'bozuk' hissi yaratır").
 *
 * Üstteki uygulama adı/firma bloğu ve alttaki kullanıcı bloğu **temsilidir**
 * (contract: "Temsilidir: ad girişi yok" / "Temsili") — `MeasurementScreen`in
 * `demoOrderContext`iyle aynı gerekçe: gerçek bir hesap/oturum kaydı Faz
 * 1'in bu turunda yok. Metinler contract §7a-4'te netleşti ("Yıldırım Perde" ·
 * "Yasin Usta" · "Saha ekibi") — önceki sürümdeki "Perde Dükkanı"/"Kullanıcı"/
 * "Yönetici" gerçek yer tutucuydu, PM tasarımdan doğrulayıp düzeltti.
 */
export function CustomerRail() {
  return (
    <View className="h-full bg-primary-dark px-5 py-5">
      <View className="gap-0.5">
        <AppText variant="body" className="font-sans-bold text-[19px] text-white">
          Ölçüm
        </AppText>
        <AppText variant="body" className="font-sans-semibold text-[12.5px]" style={{ color: RAIL_WHITE.companyName }}>
          Yıldırım Perde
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

      <View className="gap-0.5 pt-3" style={{ borderTopWidth: 1, borderTopColor: RAIL_WHITE.divider }}>
        <AppText variant="body" className="font-sans-bold text-sm text-white">
          Yasin Usta
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[12.5px]" style={{ color: RAIL_WHITE.role }}>
          Saha ekibi
        </AppText>
      </View>
    </View>
  );
}
