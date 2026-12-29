import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';

import { signaturePadSubtitle, type ContractRole } from '@shared/domain/contract';
import type { Order } from '@shared/domain/order';
import type { Signature } from '@shared/domain/signature';
import { clampWidth, LAYOUT, SCREEN_BOTTOM_GAP, SUMMARY_STACK_BELOW, withBottomInset } from '../../theme/layout';
import { ContractDocumentView } from './components/ContractDocumentView';
import { ContractPanel } from './components/ContractPanel';
import { ContractTopBar } from './components/ContractTopBar';
import { SignaturePad } from './components/SignaturePad';
import { useContractFlow } from './useContractFlow';

/**
 * Sözleşme ekranı (Sözleşme + İmza S-e). Domain state `measurementStore`da
 * (`order.contract`); bu dosya compose eder. İmza yokken belge canlı veriden
 * çizilir (madde, firma bilgisi, kapora değişince güncellenir); ilk imzadan
 * sonra belge kayıttaki anlık görüntüden gelir (S-f) ve sonradan değişen ayar
 * ya da kapora imzalı belgeyi değiştirmez.
 *
 * Düzen: solda kaydırılan belge, sağda "İMZA" paneli; dar ekranda panel belgenin
 * altına iner (Sipariş Özeti'ndeki `SUMMARY_STACK_BELOW` eşiği).
 */
export function ContractScreen({ order }: { order: Order }) {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { document, termsDraft, termsLocked, setDraft, commitTerms, sign, exporting, busy, handleExport, previewUri, closePreview } =
    useContractFlow(order);
  const [signing, setSigning] = useState<ContractRole | null>(null);
  const stacked = screenWidth < SUMMARY_STACK_BELOW;
  const panelWidth = clampWidth(screenWidth, LAYOUT.contractPanel);
  const bottomPadding = 24; // yalnız tasarım payı; sistem çubuğu payı kökte (Teslim X)

  function goBack() {
    // Sözleşme Sipariş Özeti'nden açılır; derin bağlantıyla açıldıysa geri yığını boştur.
    if (router.canGoBack()) router.back();
    else router.replace(`/orders/${order.id}/summary`);
  }

  function openSigning(role: ContractRole) {
    commitTerms(); // imza anındaki görüntü taslağı da içersin
    setSigning(role);
  }

  function handleConfirm(signature: Signature, nationalId: string | null) {
    if (signing === null) return;
    sign(signing, signature, nationalId);
    setSigning(null);
  }

  const documentView = <ContractDocumentView document={document} contract={order.contract} onSign={openSigning} />;
  const panel = (
    <ContractPanel
      contract={order.contract}
      paymentTerms={termsDraft}
      paymentTermsLocked={termsLocked}
      onPaymentTermsChange={setDraft}
      onPaymentTermsBlur={commitTerms}
      onSign={openSigning}
      exporting={exporting} busy={busy} onExport={(action) => void handleExport(action)} />
  );

  return (
    <View className="flex-1 bg-page" style={{ paddingBottom: withBottomInset(SCREEN_BOTTOM_GAP, insets.bottom) }}>
      <ContractTopBar orderNumber={order.number} onBack={goBack} />

      {stacked ? (
        <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-4" contentContainerStyle={{ paddingBottom: bottomPadding }}>
          {documentView}
          {panel}
        </ScrollView>
      ) : (
        <View className="min-h-0 flex-1 flex-row gap-4 px-5 pt-4">
          <ScrollView className="min-w-0 flex-1" contentContainerStyle={{ paddingBottom: bottomPadding }}>
            {documentView}
          </ScrollView>
          <ScrollView style={{ width: panelWidth, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingBottom: bottomPadding }}>
            {panel}
          </ScrollView>
        </View>
      )}

      <SignaturePad
        visible={signing !== null}
        title={signing === 'seller' ? 'Satıcı İmzası' : 'Müşteri İmzası'}
        nationalId={signing === 'customer' ? (order.contract?.customerNationalId ?? '') : undefined}
        subtitle={signaturePadSubtitle({
          name: signing === 'seller' ? document.seller.name : document.buyer.name,
          orderNumber: order.number,
          total: document.money[0].value,
        })}
        onCancel={() => setSigning(null)}
        onConfirm={handleConfirm}
      />

      {previewUri !== null && (
        <DocumentPreviewModal
          uri={previewUri}
          title="Satış Sözleşmesi"
          onShare={() => void handleExport('share')}
          onPrint={() => void handleExport('print')}
          onClose={closePreview}
        />
      )}
    </View>
  );
}
