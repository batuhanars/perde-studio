import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useExportRunner } from '../../components/shared/useExportRunner';
import { printContractDocument, shareContractDocument } from '../../documents/exportDocument';

import {
  buildContractDocument,
  buildContractSnapshot,
  isContractComplete,
  signaturePadSubtitle,
  type ContractRole,
} from '../../domain/contract';
import type { Order } from '../../domain/order';
import type { Signature } from '../../domain/signature';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT, SUMMARY_STACK_BELOW, withBottomInset } from '../../theme/layout';
import { ContractDocumentView } from './components/ContractDocumentView';
import { ContractPanel, type ContractExportAction } from './components/ContractPanel';
import { ContractTopBar } from './components/ContractTopBar';
import { SignaturePad } from './components/SignaturePad';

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
  const clauses = useCatalogStore((state) => state.contractClauses);
  const shop = useCatalogStore((state) => state.settings);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const customer = useCustomerStore(
    (state) => state.customers.find((candidate) => candidate.id === order.customerId) ?? null,
  );
  const signContract = useMeasurementStore((state) => state.signContract);

  const [signing, setSigning] = useState<ContractRole | null>(null);
  const [exporting, setExporting] = useState<ContractExportAction | null>(null);
  const { busy, run: runExport } = useExportRunner();

  const document = useMemo(
    () => order.contract?.snapshot.document ?? buildContractDocument({ order, customer, shop, clauses }),
    [order, customer, shop, clauses],
  );
  const stacked = screenWidth < SUMMARY_STACK_BELOW;
  const panelWidth = clampWidth(screenWidth, LAYOUT.contractPanel);
  const bottomPadding = withBottomInset(24, insets.bottom);

  function goBack() {
    // Sözleşme Sipariş Özeti'nden açılır; derin bağlantıyla açıldıysa geri yığını boştur.
    if (router.canGoBack()) router.back();
    else router.replace(`/orders/${order.id}/summary`);
  }

  function handleConfirm(signature: Signature) {
    if (signing === null) return;
    // Görüntü yalnız ilk imzada alınır; sonraki imzalarda store mevcut görüntüyü korur.
    const snapshot = order.contract?.snapshot ?? buildContractSnapshot({ order, customer, shop, clauses, fabrics, pleatTypes });
    signContract(order.id, signing, signature, snapshot, new Date().toISOString());
    setSigning(null);
  }

  async function handleExport(action: ContractExportAction) {
    const contract = order.contract;
    if (!isContractComplete(contract)) return; // yalnız iki imza da varken (S-j)
    setExporting(action);
    await runExport(() =>
      action === 'share'
        ? shareContractDocument(contract, order.number, customer?.name ?? null)
        : printContractDocument(contract, order.number, customer?.name ?? null),
    );
    setExporting(null);
  }

  const documentView = <ContractDocumentView document={document} contract={order.contract} onSign={setSigning} />;
  const panel = (
    <ContractPanel contract={order.contract} onSign={setSigning} exporting={exporting} busy={busy} onExport={(action) => void handleExport(action)} />
  );

  return (
    <View className="flex-1 bg-page">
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
        subtitle={signaturePadSubtitle({
          name: signing === 'seller' ? document.seller.name : document.buyer.name,
          orderNumber: order.number,
          total: document.money[0].value,
        })}
        onCancel={() => setSigning(null)}
        onConfirm={handleConfirm}
      />
    </View>
  );
}
