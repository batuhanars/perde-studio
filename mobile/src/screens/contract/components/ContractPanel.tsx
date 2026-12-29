import { Pressable, TextInput, View } from 'react-native';

import { placeholder } from '../../../lib/placeholder';
import { ReopenedNotice } from '../../../components/shared/ReopenedNotice';
import { AppText } from '../../../components/ui/AppText';
import { contractReopenNotice, contractStatus, type ContractRole, type OrderContract } from '@shared/domain/contract';
import { useAccountReadOnly } from '../../../store/authStore';
import { TOUCH } from '../../../theme/layout';

export type ContractExportAction = 'preview' | 'share' | 'print';

const EXPORT_LABEL: Record<ContractExportAction, string> = { preview: 'Önizle', share: 'Paylaş', print: 'Yazdır' };

interface ContractPanelProps {
  contract: OrderContract | null;
  /** Ödeme şartları metni (P2); `paymentTermsLocked` iken (ilk imzadan sonra) salt okunur. */
  paymentTerms: string;
  paymentTermsLocked: boolean;
  onPaymentTermsChange: (text: string) => void;
  onPaymentTermsBlur: () => void;
  onSign: (role: ContractRole) => void;
  /** Hazırlanan dışa aktarım (`null` = boşta); hazırlanırken iki düğme de kilitlenir. */
  exporting: ContractExportAction | null;
  busy: boolean;
  onExport: (action: ContractExportAction) => void;
}

/**
 * Sağ "İMZA" paneli (S-e): durum kutusu ve iki imza düğmesi. İmzalı tarafın
 * düğmesi "…İmzasını Yenile" olur. İki imza da varken altta "Önizle", "Paylaş" ve "Yazdır"
 * (S-e, S-j); hazırlanırken ikisi de kilitlenir, basılanın metni "Hazırlanıyor…" olur.
 */
export function ContractPanel({
  contract,
  paymentTerms,
  paymentTermsLocked,
  onPaymentTermsChange,
  onPaymentTermsBlur,
  onSign,
  exporting,
  busy,
  onExport,
}: ContractPanelProps) {
  const accountReadOnly = useAccountReadOnly(); // salt okunur hesap: ödeme şartları ve imza yazma eylemi (W5b)
  const status = contractStatus(contract);
  const termsLocked = paymentTermsLocked || accountReadOnly;
  const complete = status.kind === 'complete';
  const reopenNotice = contractReopenNotice(contract);
  const customerSigned = contract?.customerSignature != null;
  const sellerSigned = contract?.sellerSignature != null;

  return (
    <View className="gap-2.5">
      <View className="gap-1.5">
        <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
          Ödeme Şartları
        </AppText>
        <TextInput
          allowFontScaling={false}
          value={paymentTerms}
          onChangeText={onPaymentTermsChange}
          onBlur={onPaymentTermsBlur}
          editable={!termsLocked}
          multiline
          autoCapitalize="sentences"
          {...(termsLocked ? {} : placeholder('Örn. Kapora peşin, kalan teslimde'))}
          accessibilityLabel="Ödeme Şartları"
          className={`rounded-xl border-[1.5px] px-3.5 font-sans text-[15px] text-text ${termsLocked ? 'border-line-softer bg-surface-alt' : 'border-line-strong bg-white'}`}
          style={{ minHeight: TOUCH.fieldHeight * 1.8, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </View>

      <AppText variant="label" className="mt-1 font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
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
      {reopenNotice !== null && <ReopenedNotice text={reopenNotice} />}

      {!accountReadOnly && (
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
      )}

      {!accountReadOnly && (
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
      )}

      {complete && (
        <View className="mt-2 flex-row flex-wrap gap-2.5">
          {(['preview', 'share', 'print'] as const).map((action) => (
            <Pressable
              key={action}
              onPress={() => onExport(action)}
              disabled={busy}
              accessibilityLabel={EXPORT_LABEL[action]}
              className="items-center justify-center rounded-xl border border-primary-border bg-white px-3"
              style={{ minHeight: TOUCH.buttonMin, flexGrow: 1, flexBasis: '30%', opacity: busy && exporting !== action ? 0.5 : 1 }}
            >
              <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
                {exporting === action ? 'Hazırlanıyor…' : EXPORT_LABEL[action]}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
