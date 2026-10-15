import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { contractStatus, type ContractRole, type OrderContract } from '../../../domain/contract';
import { TOUCH } from '../../../theme/layout';

interface ContractPanelProps {
  contract: OrderContract | null;
  onSign: (role: ContractRole) => void;
}

/**
 * Sağ "İMZA" paneli (S-e): durum kutusu ve iki imza düğmesi. İmzalı tarafın
 * düğmesi "…İmzasını Yenile" olur. Paylaş / Yazdır C3'te gelir, burada çizilmez.
 */
export function ContractPanel({ contract, onSign }: ContractPanelProps) {
  const status = contractStatus(contract);
  const complete = status.kind === 'complete';
  const customerSigned = contract?.customerSignature != null;
  const sellerSigned = contract?.sellerSignature != null;

  return (
    <View className="gap-2.5">
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        İmza
      </AppText>

      <View
        className={`rounded-xl border px-4 py-3 ${complete ? 'border-primary-border bg-primary-light' : 'border-eksik-border bg-eksik-bg-alt'}`}
        accessibilityLabel="İmza durumu"
      >
        <AppText variant="body" className={`font-sans-bold text-[15px] ${complete ? 'text-primary-dark' : 'text-eksik-dark'}`}>
          {status.text}
        </AppText>
      </View>

      <Pressable
        onPress={() => onSign('customer')}
        accessibilityLabel={customerSigned ? 'Müşteri İmzasını Yenile' : 'Müşteri İmzası Al'}
        className={`items-center justify-center rounded-xl px-3 ${customerSigned ? 'border border-primary-border bg-white' : 'bg-primary'}`}
        style={{ minHeight: TOUCH.buttonMin }}
      >
        <AppText variant="body" className={`font-sans-bold text-base ${customerSigned ? 'text-primary-dark' : 'text-white'}`}>
          {customerSigned ? 'Müşteri İmzasını Yenile' : 'Müşteri İmzası Al'}
        </AppText>
      </Pressable>

      <Pressable
        onPress={() => onSign('seller')}
        accessibilityLabel={sellerSigned ? 'Satıcı İmzasını Yenile' : 'Satıcı İmzası Al'}
        className={`items-center justify-center rounded-xl px-3 ${sellerSigned ? 'border border-primary-border bg-white' : 'bg-primary'}`}
        style={{ minHeight: TOUCH.buttonMin }}
      >
        <AppText variant="body" className={`font-sans-bold text-base ${sellerSigned ? 'text-primary-dark' : 'text-white'}`}>
          {sellerSigned ? 'Satıcı İmzasını Yenile' : 'Satıcı İmzası Al'}
        </AppText>
      </Pressable>
    </View>
  );
}
