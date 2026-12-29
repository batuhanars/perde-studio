import { Linking, Pressable, View } from 'react-native';

import { ActionIcon, type ActionName } from '../../../components/ui/actionIcons';
import { AppText } from '../../../components/ui/AppText';
import { addressMapUrl, canCallCustomer, canLocateCustomer, phoneCallUrl } from '@shared/domain/customer';
import { TOUCH } from '../../../theme/layout';
import { ACTIONS_WIDTH } from './customerInfoLayout';

interface CustomerActionButtonsProps {
  phone: string | null;
  address: string | null;
  /**
   * Yığılmış yerleşimde (dar ekran) grup satırın tamamını kaplar; yan yana
   * yerleşimde `ACTIONS_WIDTH` sabit genişliğini alır. Kararı `CustomerInfoCard`
   * verir (`shouldStackCustomerActions`), bu component yalnız uygular.
   */
  stacked: boolean;
}

interface ActionButtonProps {
  icon: ActionName;
  label: string;
  enabled: boolean;
  /** Etkin hâlin kenarlık ve metin sınıfları — pasif hâl ikisinde de aynı. */
  enabledBorderClassName: string;
  enabledTextClassName: string;
  onPress: () => void;
}

/**
 * Ara/Konum düğmelerinin tek gövdesi. İki düğme yapı olarak birebir aynıydı
 * (aynı `Pressable` + `AppText` + yükseklik + köşe + iç boşluk), yalnız
 * etiket ve etkin hâlin rengi değişiyordu — DRY ihlali, tek yere alındı.
 *
 * **Pasif hâl** (contract §7b): telefon ya da adres `null` ise düğme
 * "görünürde pasif" — `disabled` hem dokunmayı engelliyor hem soluk
 * kenarlık/metni veriyor, ustanın boşuna dokunmaması için.
 */
function ActionButton({ icon, label, enabled, enabledBorderClassName, enabledTextClassName, onPress }: ActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityLabel={label}
      className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border-[1.5px] px-2 ${
        enabled ? enabledBorderClassName : 'border-line'
      }`}
      style={{ height: TOUCH.buttonMax }}
    >
      <ActionIcon action={icon} className={enabled ? enabledTextClassName : 'text-text-label'} />
      <AppText
        variant="body"
        className={`font-sans-bold text-base ${enabled ? enabledTextClassName : 'text-text-label'}`}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Müşteri bilgi kartının Ara/Konum düğme grubu (contract §7b).
 *
 * `Linking` ile açılır, **yeni paket eklenmez** (contract §7b) — hedefi
 * üreten `phoneCallUrl`/`addressMapUrl` ve etkinlik kararını veren
 * `canCallCustomer`/`canLocateCustomer` saf ve testli, `domain/customer.ts`te.
 *
 * Karttan AYRI dosyada: kart 180 satıra dayanmıştı (dağılma sinyali) ve bu
 * grup artık iki ayrı yerleşim yuvasından birine giriyor (satır içi sağda ya
 * da dar ekranda alt satırda) — tek tanım, iki yuva.
 */
export function CustomerActionButtons({ phone, address, stacked }: CustomerActionButtonsProps) {
  const canCall = canCallCustomer(phone);
  const canLocate = canLocateCustomer(address);

  function handleCall() {
    if (!canCall || phone === null) return;
    Linking.openURL(phoneCallUrl(phone));
  }

  function handleLocate() {
    if (!canLocate || address === null) return;
    Linking.openURL(addressMapUrl(address));
  }

  return (
    <View className="flex-row gap-3" style={stacked ? undefined : { width: ACTIONS_WIDTH }}>
      <ActionButton
        icon="call"
        label="Ara"
        enabled={canCall}
        enabledBorderClassName="border-primary"
        enabledTextClassName="text-primary-dark"
        onPress={handleCall}
      />
      <ActionButton
        icon="directions"
        label="Konum"
        enabled={canLocate}
        enabledBorderClassName="border-line-strong"
        enabledTextClassName="text-text-secondary"
        onPress={handleLocate}
      />
    </View>
  );
}
