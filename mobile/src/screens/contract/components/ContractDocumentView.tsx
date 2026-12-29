import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { nationalIdLine, partyTaxLine, PAYMENT_TERMS_TITLE, signatureLabel, type ContractDocument, type ContractParty, type ContractRole, type OrderContract } from '@shared/domain/contract';
import { SignatureBox } from './SignatureBox';

const SECTION_LABEL = 'font-sans-bold text-[10.5px] tracking-[0.1em] text-text-label';

function PartyBox({ title, party, extraLine = null, narrow }: { title: string; party: ContractParty; extraLine?: string | null; narrow: boolean }) {
  const tax = partyTaxLine(party);
  const detail = [party.address, party.phone, tax, extraLine].filter((line): line is string => line !== null);
  return (
    <View className={`${narrow ? '' : 'flex-1'} gap-[3px] rounded-lg border border-line-softer px-3 py-2.5`}>
      <AppText variant="label" className={SECTION_LABEL}>
        {title}
      </AppText>
      <AppText variant="body" className="font-sans-bold text-[14px] text-text">
        {party.name}
      </AppText>
      {detail.map((line) => (
        <AppText key={line} variant="body" className="text-[11.5px] leading-[16px] text-text-muted">
          {line}
        </AppText>
      ))}
    </View>
  );
}

interface ContractDocumentViewProps {
  document: ContractDocument;
  contract: OrderContract | null;
  /** Verilmezse imza kutuları dokunulmaz. */
  onSign?: (role: ContractRole) => void;
  /** Telefon: taraflar, tutarlar ve imzalar alt alta. */
  narrow?: boolean;
}

/**
 * Sözleşmenin uygulama içi belge önizlemesi (S-e; dc.html "SÖZLEŞME İÇERİĞİ"
 * sırası): başlık, taraflar, sipariş özeti, Tutar/Kapora/Kalan, numaralı
 * maddeler, teyit cümlesi, iki imza kutusu. Metinler hazır gelir (`ContractDocument`),
 * bu bileşen hesap yapmaz. İmzalıysa ekrana verilen belge anlık görüntüden gelir (S-f).
 */
export function ContractDocumentView({ document, contract, onSign, narrow = false }: ContractDocumentViewProps) {
  return (
    <View className="gap-[14px] rounded-[14px] border border-line-softer bg-white p-5">
      <View className="flex-row items-start justify-between gap-3">
        <AppText variant="body" className="font-sans-bold text-[20px] tracking-[0.04em] text-text">
          {document.title}
        </AppText>
        <View className="items-end gap-0.5">
          <AppText variant="measurement" className="font-num-semibold text-[14px] text-text-muted">
            {document.date}
          </AppText>
        </View>
      </View>

      <View className={narrow ? 'gap-2' : 'flex-row gap-3'}>
        <PartyBox title="Satıcı" party={document.seller} narrow={narrow} />
        <PartyBox title="Alıcı" party={document.buyer} extraLine={nationalIdLine(contract?.customerNationalId)} narrow={narrow} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label" className={SECTION_LABEL}>
          Sipariş Özeti
        </AppText>
        <View className="overflow-hidden rounded-lg border border-line-softer">
          {document.summary.map((row, index) => (
            <View
              key={row.label}
              className={`flex-row items-center justify-between gap-3 px-3 py-2 ${index > 0 ? 'border-t border-line-faint' : ''}`}
            >
              <AppText variant="body" className="font-sans-semibold text-[13px] text-text-secondary">
                {row.label}
              </AppText>
              <AppText variant="measurement" className="shrink font-num-semibold text-[16px] text-text" numberOfLines={2}>
                {row.value}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View className={narrow ? 'gap-2' : 'flex-row gap-2.5'}>
        {document.money.map((box) => (
          <View
            key={box.label}
            className={`${narrow ? '' : 'flex-1'} gap-0.5 rounded-lg border px-[11px] py-[9px] ${
              box.tone === 'hero' ? 'border-primary-border bg-primary-light' : 'border-line-softer'
            }`}
          >
            <AppText
              variant="label"
              className={`font-sans-bold text-[10.5px] tracking-[0.08em] ${box.tone === 'hero' ? 'text-primary-dark' : 'text-text-label'}`}
            >
              {box.label}
            </AppText>
            <AppText
              variant="measurement"
              className={`font-num-bold text-[20px] ${box.tone === 'hero' ? 'text-primary-dark' : 'text-text'}`}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {box.value}
            </AppText>
          </View>
        ))}
      </View>

      {document.paymentTerms != null && document.paymentTerms.trim() !== '' && (
        <View className="gap-1 rounded-lg border border-line-softer px-3 py-2.5" accessibilityLabel={PAYMENT_TERMS_TITLE}>
          <AppText variant="label" className={SECTION_LABEL}>
            {PAYMENT_TERMS_TITLE}
          </AppText>
          <AppText variant="body" className="font-sans-bold text-[16px] leading-[22px] text-text">
            {document.paymentTerms}
          </AppText>
        </View>
      )}

      <View className="gap-[5px]">
        <AppText variant="label" className={SECTION_LABEL}>
          Maddeler
        </AppText>
        {document.clauses.map((text, index) => (
          <View key={`${index}-${text}`} className="flex-row items-start gap-2">
            <AppText variant="measurement" className="font-num-bold text-[13px] text-primary" style={{ minWidth: 16 }}>
              {index + 1}
            </AppText>
            <AppText variant="body" className="flex-1 text-[12.5px] leading-[18px] text-text-secondary">
              {text}
            </AppText>
          </View>
        ))}
      </View>

      <View className="mt-1.5 gap-2.5 border-t border-dashed border-dashed-line pt-3">
        <AppText variant="body" className="font-sans-bold text-[12.5px] text-text-secondary">
          {document.confirmation}
        </AppText>
        <View className={narrow ? 'gap-3' : 'flex-row gap-4'}>
          <SignatureBox
            stacked={narrow}
            signature={contract?.sellerSignature ?? null}
            label={signatureLabel('seller', document.seller.name, contract?.sellerSignedAt ?? null)}
            accessibilityLabel="Satıcı imza kutusu"
            onPress={onSign && (() => onSign('seller'))}
          />
          <SignatureBox
            stacked={narrow}
            signature={contract?.customerSignature ?? null}
            label={signatureLabel('customer', document.buyer.name, contract?.customerSignedAt ?? null)}
            accessibilityLabel="Alıcı imza kutusu"
            onPress={onSign && (() => onSign('customer'))}
          />
        </View>
      </View>
    </View>
  );
}
