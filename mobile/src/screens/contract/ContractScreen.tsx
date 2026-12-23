import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import { useCommitOnLeave } from '../../components/shared/useCommitOnLeave';
import { useExportRunner } from '../../components/shared/useExportRunner';
import { previewContractDocument, printContractDocument, shareContractDocument } from '../../documents/exportDocument';

import {
  buildContractDocument,
  buildContractSnapshot,
  isContractComplete,
  signaturePadSubtitle,
  type ContractRole,
} from '@shared/domain/contract';
import { customerOrderSequence, type Order } from '@shared/domain/order';
import type { Signature } from '@shared/domain/signature';
import { hasAnySignature } from '@shared/domain/contract';
import { normalizeOptionalText } from '@shared/lib/text';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT, SCREEN_BOTTOM_GAP, SUMMARY_STACK_BELOW, withBottomInset } from '../../theme/layout';
import { ContractDocumentView } from './components/ContractDocumentView';
import { ContractPanel, type ContractExportAction } from './components/ContractPanel';
import { ContractTopBar } from './components/ContractTopBar';
import { draftAfterCommit, shownTerms } from './termsDraft';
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
  const variants = useCatalogStore((state) => state.productVariants);
  const customer = useCustomerStore(
    (state) => state.customers.find((candidate) => candidate.id === order.customerId) ?? null,
  );
  const sequence = useMeasurementStore((state) => customerOrderSequence(state.orders, order));
  const signContract = useMeasurementStore((state) => state.signContract);
  const setOrderPaymentTerms = useMeasurementStore((state) => state.setOrderPaymentTerms);

  const [signing, setSigning] = useState<ContractRole | null>(null);
  // Ödeme şartları taslağı (P2): yazarken yalnız burada durur ve belge önizlemesine girer; depoya odak
  // kaybında, imza açılmadan önce, ekrandan çıkarken ve arkaya alınırken yazılır (her tuşta kalıcı yazım yok). İlk imzadan sonra salt okunur.
  // `null` = dokunulmadı: uzaktan gelen değer görünür (`termsDraft.ts`, Tablet Canlı B2-3).
  const [draft, setDraft] = useState<string | null>(null);
  const termsDraft = shownTerms(draft, order.paymentTerms);
  const termsLocked = hasAnySignature(order.contract);
  const [exporting, setExporting] = useState<ContractExportAction | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const { busy, run: runExport } = useExportRunner();

  const document = useMemo(
    () =>
      order.contract?.snapshot.document ??
      buildContractDocument({ order: { ...order, paymentTerms: normalizeOptionalText(termsDraft) }, customer, shop, clauses }),
    [order, customer, shop, clauses, termsDraft],
  );
  const stacked = screenWidth < SUMMARY_STACK_BELOW;
  const panelWidth = clampWidth(screenWidth, LAYOUT.contractPanel);
  const bottomPadding = 24; // yalnız tasarım payı; sistem çubuğu payı kökte (Teslim X)

  function goBack() {
    // Sözleşme Sipariş Özeti'nden açılır; derin bağlantıyla açıldıysa geri yığını boştur.
    if (router.canGoBack()) router.back();
    else router.replace(`/orders/${order.id}/summary`);
  }

  function commitTerms() {
    if (termsLocked || draft === null) return;
    setOrderPaymentTerms(order.id, draft);
    const stored = useMeasurementStore.getState().orders.find((candidate) => candidate.id === order.id)?.paymentTerms ?? null;
    setDraft(draftAfterCommit(draft, stored));
  }

  useCommitOnLeave(commitTerms); // blur gelmeden çıkış: geri düğmeleri, arkaya alma

  function openSigning(role: ContractRole) {
    commitTerms(); // imza anındaki görüntü taslağı da içersin
    setSigning(role);
  }

  function handleConfirm(signature: Signature, nationalId: string | null) {
    if (signing === null) return;
    // Görüntü yalnız ilk imzada alınır; sonraki imzalarda store mevcut görüntüyü korur.
    const snapshot = order.contract?.snapshot ??
      buildContractSnapshot({ order: { ...order, paymentTerms: normalizeOptionalText(termsDraft) }, customer, shop, clauses, fabrics, pleatTypes, variants });
    signContract(order.id, signing, signature, snapshot, new Date().toISOString(), signing === 'customer' ? nationalId : undefined);
    setSigning(null);
  }

  async function handleExport(action: ContractExportAction) {
    const contract = order.contract;
    if (!isContractComplete(contract)) return; // yalnız iki imza da varken (S-j)
    setExporting(action);
    await runExport(async () => {
      const name = customer?.name ?? null;
      if (action === 'preview') setPreviewUri(await previewContractDocument(contract, name, sequence));
      else if (action === 'share') await shareContractDocument(contract, name, sequence);
      else await printContractDocument(contract, name, sequence);
    });
    setExporting(null);
  }

  const documentView = <ContractDocumentView document={document} contract={order.contract} onSign={openSigning} />;
  const panel = (
    <ContractPanel
      contract={order.contract}
      paymentTerms={termsLocked ? (order.paymentTerms ?? '') : termsDraft}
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
          onClose={() => setPreviewUri(null)}
        />
      )}
    </View>
  );
}
