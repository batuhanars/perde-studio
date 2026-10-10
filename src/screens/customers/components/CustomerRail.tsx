import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { formatBackupAge } from '../../../domain/backup';
import { initialsFromName } from '../../../domain/customer';
import { TOUCH, withBottomInset } from '../../../theme/layout';
import { BackupPanel } from '../../backup/BackupPanel';
import { useBackupStatus } from '../../backup/useBackupStatus';

/** Demo firma adı (contract §12b, sahibi kararı 2026-10-01). */
const COMPANY_NAME = 'Diamond Perde';

/** Rail'in kendi TASARIM alt boşluğu (`py-5` = 20dp) — inset bunun ÜSTÜNE eklenir. */
const RAIL_BASE_PADDING = 20;

/** Logo yuvasının boyutu (contract §2 madde 5: "44x44, köşe 10"). */
const LOGO_SIZE = 44;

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
 * değil, aynı NativeWind sınırının BURADAKİ kullanım yerleri.
 *
 * **`companyName` girişi Tur 1b'de kalktı** (contract §2 madde 5): firma adı
 * artık logo yuvasıyla tek satırda, tasarımın kendi ölçüsü TAM opak beyaz
 * ("17/700 beyaz" — opaklık yüzdesi yok), bu yüzden `text-white` yeterli,
 * inline renk gerekmiyor. Logo yuvasının `rgba(255,255,255,.14)` zemini de
 * aynı gerekçeyle inline (`bg-` değil `backgroundColor`, opaklıklı ton).
 */
/** `eksik-border` (#E79B23): hatırlatma gerekiyorsa yedek satırı (contract §6a). Inline, rail'in opaklık dersi. */
const BACKUP_DUE_COLOR = '#E79B23';

const RAIL_WHITE = {
  /** Kullanıcı rolü ("Saha ekibi") — tasarım: beyazın %60'ı. */
  role: 'rgba(255,255,255,0.6)',
  /** Kullanıcı bloğunun üstündeki ayırıcı çizgi. */
  divider: 'rgba(255,255,255,0.16)',
  /** Logo yuvasının zemini — tasarım: beyazın %14'ü. */
  logoBackground: 'rgba(255,255,255,0.14)',
} as const;

/**
 * Sol menü (contract §7a). Tek gezinme öğesi "Müşteriler" — Kumaş Kataloğu ·
 * Ayarlar · Profil sahibi kararıyla çizilmez (contract §2/4: "çalışmayan
 * düğme ustada 'bozuk' hissi yaratır").
 *
 * **Rail tepesi Tur 1b'de değişti** (contract §2 madde 5, sahibi kararı
 * 2026-09-15): "Ölçüm" başlığı KALKTI. Tek satırda logo yuvası (44x44,
 * `rgba(255,255,255,.14)` zemin) + firma adı, yan yana. Logo verisi henüz
 * yok (Ayarlar ekranı ve logo saklama Faz 2) — yuvanın içinde firma adının
 * baş harfleri: `initialsFromName` (Tur 1a) yeniden kullanılıyor, kopyası
 * yazılmadı. Logo gelince yuva aynı kalacak, içi görsel olacak.
 *
 * Bu component artık `CustomersScreen` VE `CustomerDetailScreen`in İKİSİNDE
 * de kullanılıyor — `app/customers/_layout.tsx`'in `CustomersShell`i
 * üzerinden, tek bir yerde mount edilip iki ekran arasında geçişte unmount
 * OLMUYOR (contract §7a: "Rail yalnız müşteri listesi ve müşteri detayında
 * görünür"; vault Routing & View Mimarisi kuralı: kalıcı UI layout'ta yaşar).
 *
 * Alttaki kullanıcı bloğu **temsilidir** (contract: "Temsili") — gerçek bir
 * hesap/oturum kaydı Faz 1'in bu turunda yok (giriş ekranı ve roller bu
 * contract'ın dışında, §3 "OLMAYACAK"). İsimler contract §12b (sahibi kararı
 * 2026-10-01): "Usta" unvansız ("Usta yaz usta diye yazma"), "Saha ekibi"
 * şimdilik duruyor.
 *
 * **Alt boşluk cihazın güvenli alanını hesaba katar** (contract §12a: alt
 * gezinme çubuğu `edgeToEdgeEnabled` yüzünden bu bloğun altını örtüyordu —
 * "Saha ekibi" tamamen çubuğun altında kalıyordu). Kök neden ve tek düzeltme
 * `theme/layout.ts`teki `withBottomInset` — rail'in zemini (`bg-primary-dark`)
 * hâlâ `h-full` ile tam boyda, yalnız kullanıcı bloğunun ALTI inset kadar
 * yukarı çekiliyor.
 */
export function CustomerRail() {
  const insetBottom = useSafeAreaInsets().bottom;
  const [backupOpen, setBackupOpen] = useState(false);
  const backup = useBackupStatus();
  const backupLine = backup.kind === 'taken' ? `Son yedek: ${formatBackupAge(backup.days)}` : 'Henüz yedek alınmadı';

  return (
    <View
      className="h-full bg-primary-dark px-5 pt-5"
      style={{ paddingBottom: withBottomInset(RAIL_BASE_PADDING, insetBottom) }}
    >
      <View className="flex-row items-center gap-3">
        <View
          className="items-center justify-center rounded-[10px]"
          style={{ width: LOGO_SIZE, height: LOGO_SIZE, backgroundColor: RAIL_WHITE.logoBackground }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-white">
            {initialsFromName(COMPANY_NAME)}
          </AppText>
        </View>
        <AppText variant="body" className="flex-1 font-sans-bold text-[17px] text-white" numberOfLines={1}>
          {COMPANY_NAME}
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

        <Pressable
          onPress={() => setBackupOpen(true)}
          accessibilityLabel="Yedekleme"
          className="items-start justify-center rounded-[10px] px-3.5"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[16.5px] text-white">
            Yedekleme
          </AppText>
          <AppText
            variant="body"
            className="font-sans-medium text-[12.5px]"
            style={{ color: backup.due ? BACKUP_DUE_COLOR : RAIL_WHITE.role }}
          >
            {backupLine}
          </AppText>
        </Pressable>
      </View>

      <View className="flex-1" />

      <BackupPanel visible={backupOpen} onClose={() => setBackupOpen(false)} />

      <View className="gap-0.5 pt-3" style={{ borderTopWidth: 1, borderTopColor: RAIL_WHITE.divider }}>
        <AppText variant="body" className="font-sans-bold text-sm text-white">
          Usta
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[12.5px]" style={{ color: RAIL_WHITE.role }}>
          Saha ekibi
        </AppText>
      </View>
    </View>
  );
}
