import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, type LayoutChangeEvent, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/ui/AppText';
import { formatBackupAge } from '@shared/domain/backup';
import { isLogoDataUri, shopInitials } from '@shared/domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { useSyncMode } from '../../store/syncMode';
import { useSyncStore } from '../../store/syncStore';
import { BRAND_BADGE, logoInnerSize, railBadgeSize, railLogoSize, TOUCH, withBottomInset } from '../../theme/layout';
import { BackupPanel } from '../backup/BackupPanel';
import { useBackupStatus } from '../backup/useBackupStatus';
import { NotificationBell } from '../notifications/NotificationBell';
import { SyncPanel } from '../sync/SyncPanel';
import { useSyncPanelStore } from '../sync/syncPanelStore';
import type { SyncLineTone } from '../sync/syncTexts';
import { useRefreshPendingOnMount, useSyncLine } from '../sync/useSyncStatus';
import { activeRailItem, railNavigationTarget, RAIL_ITEMS } from './railItems';

/** Firma adı girilmemişken menü tepesinin metni (Rozet Rail R3). */
const NO_COMPANY_TEXT = 'Firma adı girilmedi';

/** Rail'in kendi TASARIM alt boşluğu (`py-5` = 20dp) — inset bunun ÜSTÜNE eklenir. */
const RAIL_BASE_PADDING = 20;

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
 * logo yuvasının altında, tasarımın kendi ölçüsü TAM opak beyaz
 * ("17/700 beyaz" — opaklık yüzdesi yok), bu yüzden `text-white` yeterli,
 * inline renk gerekmiyor. Logo yuvasının `rgba(255,255,255,.14)` zemini de
 * aynı gerekçeyle inline (`bg-` değil `backgroundColor`, opaklıklı ton).
 */
/** `eksik-border` (#E79B23): hatırlatma gerekiyorsa yedek satırı (contract §6a). Inline, rail'in opaklık dersi. */
const BACKUP_DUE_COLOR = '#E79B23';

/** Senkron satırı alt metin rengi (Senkron K4c §2): kırmızı = `danger.fg`, kehribar = yedek satırıyla aynı, nötr = rol rengi. Inline (opaklık dersi). */
const SYNC_LINE_COLOR: Record<SyncLineTone, string> = { error: '#B3453F', warn: BACKUP_DUE_COLOR, neutral: 'rgba(255,255,255,0.6)' };

/** Logo varken yuva zemini opak beyaz: koyu logolar koyu lacivert rail üstünde kaybolmasın (Logo contract §2). */
const LOGO_BACKGROUND = '#FFFFFF';

const RAIL_WHITE = {
  /** Kullanıcı rolü ("Saha ekibi") — tasarım: beyazın %60'ı. */
  role: 'rgba(255,255,255,0.6)',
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
 * **Rail tepesi Teslim AJ'de değişti** (sahibi 2026-11-05): dikey ve ortalı;
 * üstte kare logo yuvası (kenar `railLogoSize`: menü genişliğinin %40ı, 56-96,
 * `rgba(255,255,255,.14)` zemin), altında firma adı. Logo verisi henüz
 * yok — yuvanın içinde firma adının baş harfleri. **Rozet Rail R3:** ad ve baş
 * harfler firma ayarından (`settings.shopName`, `shopInitials`); boşken yuva
 * boş, yanında soluk "Firma adı girilmedi".
 *
 * Bu component `app/(shell)/_layout.tsx`in `AppShell`i üzerinden BİR KEZ
 * mount edilir; menü öğeleri arasında gezinirken unmount OLMAZ (vault Routing
 * & View Mimarisi kuralı: kalıcı UI layout'ta yaşar).
 *
 * Alttaki temsili kullanıcı bloğu (usta adı / "Saha ekibi") 2026-10-15'te
 * kaldırıldı (sahibi kararı); gerçek hesap/oturum Faz 2'de gelecek.
 *
 * **Alt boşluk cihazın güvenli alanını hesaba katar** (contract §12a):
 * `theme/layout.ts`teki `withBottomInset` — rail'in zemini hâlâ `h-full`
 * tam boyda, yalnız içeriğin ALTI inset kadar yukarı çekiliyor.
 */
export function AppRail() {
  const router = useRouter();
  const pathname = usePathname();
  const activeKey = activeRailItem(pathname);
  const insetBottom = useSafeAreaInsets().bottom;
  const companyName = useCatalogStore((state) => state.settings.shopName);
  const logo = useCatalogStore((state) => state.settings.shopLogo);
  const [backupOpen, setBackupOpen] = useState(false);
  // Marka rozeti (Rozet R1): menü genişliği ve öğelerin altında KALAN boşluk ölçülür.
  const [railWidth, setRailWidth] = useState(0);
  const [freeHeight, setFreeHeight] = useState(0);
  const logoSize = railLogoSize(railWidth);
  const badgeSize = railBadgeSize(railWidth, freeHeight);
  const backup = useBackupStatus();
  const syncMode = useSyncMode();
  const syncLine = useSyncLine();
  const syncOpen = useSyncPanelStore((state) => state.open);
  useRefreshPendingOnMount(syncMode);
  const backupLine = backup.kind === 'taken' ? `Son yedek: ${formatBackupAge(backup.days)}` : 'Henüz yedek alınmadı';

  return (
    <View
      className="h-full bg-primary-dark px-5 pt-5"
      style={{ paddingBottom: withBottomInset(RAIL_BASE_PADDING, insetBottom) }}
      onLayout={(event: LayoutChangeEvent) => setRailWidth(event.nativeEvent.layout.width)}
    >
      <View className="items-center gap-3">
        <View
          className="items-center justify-center overflow-hidden"
          style={{ width: logoSize, height: logoSize, borderRadius: (logoSize * 10) / 44, backgroundColor: isLogoDataUri(logo) ? LOGO_BACKGROUND : RAIL_WHITE.logoBackground }}
        >
          {isLogoDataUri(logo) ? (
            <Image source={{ uri: logo }} resizeMode="contain" accessibilityLabel="Firma logosu" style={{ width: logoInnerSize(logoSize), height: logoInnerSize(logoSize) }} />
          ) : (
            <AppText variant="body" className="font-sans-bold text-white" style={{ fontSize: Math.max(17, (logoSize * 17) / 44), lineHeight: Math.max(17, (logoSize * 17) / 44) * 1.25, includeFontPadding: false, textAlignVertical: 'center' }}>
              {shopInitials(companyName)}
            </AppText>
          )}
        </View>
        {/* R5/R5b: ad en çok 2 satıra sarar, sığmazsa 2. satırda "…" ile kesilir (küçültme yok: Android minimumFontScale'i yok sayar). AJ: logonun altında, ortalı, tam genişlik. */}
        <View className="self-stretch">
          {companyName === null ? (
            <AppText variant="body" className="text-center font-sans-medium text-[13px]" style={{ color: RAIL_WHITE.role }} numberOfLines={1}>
              {NO_COMPANY_TEXT}
            </AppText>
          ) : (
            <AppText
              variant="body"
              className="text-center font-sans-bold text-[17px] text-white"
              style={{ textAlign: 'center' }}
              numberOfLines={2}
            >
              {companyName}
            </AppText>
          )}
        </View>
      </View>

      {/* Logodan sonra çizilir: köşede üstte kalır. */}
      <NotificationBell railWidth={railWidth} />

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

        {syncMode ? (
          <Pressable
            onPress={() => {
              useSyncStore.getState().refreshPending();
              useSyncPanelStore.getState().setOpen(true);
            }}
            accessibilityLabel="Senkron"
            className="items-start justify-center rounded-[10px] px-3.5"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[16.5px] text-white">
              Senkron
            </AppText>
            {syncLine.text !== null && (
              <AppText variant="body" numberOfLines={1} className="font-sans-medium text-[12.5px]" style={{ color: SYNC_LINE_COLOR[syncLine.tone] }}>
                {syncLine.text}
              </AppText>
            )}
          </Pressable>
        ) : (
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
        )}
      </View>

      {/* Kalan boşluk: öğelerin altı; -mx-5 rail'in px-5 dolgusunu geri alır, rozet TAM rail genişliğinde ortalanır. Rozet buraya oturur, öğeleri itmez; yer yoksa küçülür/gizlenir. */}
      <View
        className="-mx-5 flex-1 items-center justify-end"
        onLayout={(event: LayoutChangeEvent) => setFreeHeight(event.nativeEvent.layout.height)}
      >
        {badgeSize !== null && (
          <Image
            source={require('../../../assets/brand/badge.png')}
            accessible={false}
            resizeMode="contain"
            style={{ width: badgeSize, height: badgeSize, marginBottom: railWidth * BRAND_BADGE.railBottomGapRatio }}
          />
        )}
      </View>

      {syncMode ? (
        <SyncPanel visible={syncOpen} onClose={() => useSyncPanelStore.getState().setOpen(false)} />
      ) : (
        <BackupPanel visible={backupOpen} onClose={() => setBackupOpen(false)} />
      )}
    </View>
  );
}
