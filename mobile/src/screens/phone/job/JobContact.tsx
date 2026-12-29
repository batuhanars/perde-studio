import { Linking, Pressable, View } from 'react-native';

import { whatsappUrl } from '@shared/documents/sendLinks';
import { addressMapUrl, phoneCallUrl, type Customer } from '@shared/domain/customer';
import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

function ContactButton({ label, url }: { label: string; url: string }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(url).catch((error: unknown) => console.warn('Bağlantı açılamadı', error))}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-grow items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-2"
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText numberOfLines={1} className="font-sans-bold text-[16px]">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Ara / WhatsApp / Yol Tarifi. Telefonu ya da adresi olmayanda o düğme çizilmez. */
export function JobContact({ customer }: { customer: Customer }) {
  if (customer.phone === null && customer.address === null) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {customer.phone !== null && (
        <>
          <ContactButton label="Ara" url={phoneCallUrl(customer.phone)} />
          <ContactButton label="WhatsApp" url={whatsappUrl(customer.phone, '')} />
        </>
      )}
      {customer.address !== null && <ContactButton label="Yol Tarifi" url={addressMapUrl(customer.address)} />}
    </View>
  );
}
