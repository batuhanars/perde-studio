import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/ui/AppText';
import { formatBackupAge } from '../../domain/backup';
import { shopInitials } from '../../domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH, withBottomInset } from '../../theme/layout';
import { BackupPanel } from '../backup/BackupPanel';
import { useBackupStatus } from '../backup/useBackupStatus';
import { activeRailItem, railNavigationTarget, RAIL_ITEMS } from './railItems';

/** Firma adı girilmemişken menü tepesinin metni (Rozet Rail R3). */
const NO_COMPANY_TEXT = 'Firma adı girilmedi';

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
 * Sol menü (Sipariş Akışı contract §7a; Fiyat Tur P2'de `CustomerRail`den
 * `AppRail`e dönüştü, Fiyat contract §5a). Gezinme öğeleri `railItems.ts`te:
 * Müşteriler · Kumaş Kataloğu · Ayarlar, sonra Yedekleme satırı. Aktif öğe
 * teal zeminli (eski tek "Müşteriler" görünümü), diğerleri zeminsiz. Aktiflik
 * `usePathname`den; müşteri detayı "Müşteriler"i aktif tutar.
 *
 * Gezinme: yığın sıfırlanır (`dismissAll` + `replace`, Fiyat contract P3
 * madde 3); detaydan "Müşteriler"e basınca liste, "Kumaş Kataloğu"na basınca
 * katalog tek ekran olarak durur. Zaten o adresteyken no-op.
 *
 * **Rail tepesi Tur 1b'de değişti** (contract §2 madde 5, sahibi kararı
 * 2026-09-15): "Ölçüm" başlığı KALKTI. Tek satırda logo yuvası (44x44,
 * `rgba(255,255,255,.14)` zemin) + firma adı, yan yana. Logo verisi henüz
 * yok — yuvanın içinde firma adının baş harfleri. **Rozet Rail R3:** ad ve baş
 * harfler firma ayarından (`settings.shopName`, `shopInitials`); boşken yuva
 * boş, yanında soluk "Firma adı girilmedi".
 *
 * Bu component `app/(shell)/_layout.tsx`in `AppShell`i üzerinden BİR KEZ
 * mount edilir; menü öğeleri arasında gezinirken unmount OLMAZ (vault Routing
 * & View Mimarisi kuralı: kalıcı UI layout'ta yaşar).
 *
 * Alttaki kullanıcı bloğu **temsilidir** (contract: "Temsili") — gerçek bir
 * hesap/oturum kaydı yok. İsimler contract §12b (sahibi kararı 2026-10-01):
 * "Usta" unvansız, "Saha ekibi" şimdilik duruyor.
 *
 * **Alt boşluk cihazın güvenli alanını hesaba katar** (contract §12a):
 * `theme/layout.ts`teki `withBottomInset` — rail'in zemini hâlâ `h-full`
 * tam boyda, yalnız kullanıcı bloğunun ALTI inset kadar yukarı çekiliyor.
 */
export function AppRail() {
  const router = useRouter();
  const pathname = usePathname();
  const activeKey = activeRailItem(pathname);
  const insetBottom = useSafeAreaInsets().bottom;
  const companyName = useCatalogStore((state) => state.settings.shopName);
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
            {shopInitials(companyName)}
          </AppText>
        </View>
        {companyName === null ? (
          <AppText variant="body" className="flex-1 font-sans-medium text-[13px]" style={{ color: RAIL_WHITE.role }} numberOfLines={1}>
            {NO_COMPANY_TEXT}
          </AppText>
        ) : (
          <AppText variant="body" className="flex-1 font-sans-bold text-[17px] text-white" numberOfLines={1}>
            {companyName}
          </AppText>
        )}
      </View>

      <View className="mt-6 gap-1.5">
        {RAIL_ITEMS.map((item) => {
          const active = item.key === activeKey;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                // Üst düzey menü değişimi yığını sıfırlar (Fiyat contract P3 madde 3):
                // geri tuşu önceki menünün ekranlarına değil çıkışa gider.
                const target = railNavigationTarget(pathname, item);
                if (target === null) return;
                if (router.canDismiss()) router.dismissAll();
                router.replace(target);
              }}
              accessibilityLabel={item.label}
              className={active ? 'items-start justify-center rounded-[10px] bg-primary px-3.5' : 'items-start justify-center rounded-[10px] px-3.5'}
              style={{ minHeight: TOUCH.buttonMin }}
            >
              <AppText variant="body" className="font-sans-bold text-[16.5px] text-white">
                {item.label}
              </AppText>
            </Pressable>
          );
        })}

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
