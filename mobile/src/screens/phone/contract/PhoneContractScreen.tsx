import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { contractReopenNotice, contractStatus, isContractComplete, type ContractRole } from '@shared/domain/contract';
import { formatOrderNumber, isOrderCancelled, type Order } from '@shared/domain/order';
import type { Signature } from '@shared/domain/signature';
import { DocumentPreviewModal } from '../../../components/shared/DocumentPreviewModal';
import { ReopenedNotice } from '../../../components/shared/ReopenedNotice';
import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { placeholder } from '../../../lib/placeholder';
import { useAccountReadOnly } from '../../../store/authStore';
import { useEditHolder } from '../../../store/editHoldStore';
import { withBottomInset } from '../../../theme/layout';
import { ContractDocumentView } from '../../contract/components/ContractDocumentView';
import { useContractFlow } from '../../contract/useContractFlow';
import { EditHoldStrip } from '../../../components/shared/EditHoldStrip';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { PhoneTextField } from '../PhoneTextField';
import { PhoneSignatureSheet } from './PhoneSignatureSheet';

/** Telefonun sözleşme ekranı; belge, kayıt ve PDF tabletle aynı (`useContractFlow`). */
export function PhoneContractScreen({ order }: { order: Order }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  const flow = useContractFlow(order);
  const accountReadOnly = useAccountReadOnly();
  const held = useEditHolder(order.id) !== null;
  const canSign = !accountReadOnly && !held && !isOrderCancelled(order);
  const [signing, setSigning] = useState<{ roles: ContractRole[]; index: number } | null>(null);
  const { contract } = order;
  const complete = isContractComplete(contract);
  const notice = contractReopenNotice(contract);
  const missing: ContractRole[] = (['seller', 'customer'] as const).filter(
    (role) => (role === 'seller' ? contract?.sellerSignature : contract?.customerSignature) == null,
  );

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace(`/orders/${order.id}/summary`);
  }

  function openSigning(roles: ContractRole[]) {
    flow.commitTerms(); // imza anındaki görüntü taslağı da içersin
    setSigning({ roles, index: 0 });
  }

  function handleConfirm(signature: Signature, nationalId: string | null) {
    if (signing === null) return;
    const saved = flow.sign(signing.roles[signing.index], signature, nationalId);
    const next = signing.index + 1;
    setSigning(saved && next < signing.roles.length ? { ...signing, index: next } : null);
  }

  const signLabel = missing.length > 1 ? 'İmzala' : missing[0] === 'customer' ? 'Müşteri İmzası Al' : 'Satıcı İmzası Al';
  const exportLabel = (action: 'preview' | 'share' | 'print', label: string) => (flow.exporting === action ? 'Hazırlanıyor…' : label);

  return (
    <View className="flex-1 bg-surface" style={{ paddingBottom: keyboardHeight }}>
      <PhoneHeader
        title="Sözleşme"
        subtitle={`${flow.customer?.name ?? flow.document.buyer.name} · ${formatOrderNumber(order.number)}`}
        onBack={goBack}
      />
      <EditHoldStrip orderId={order.id} />

      <ScrollView
        {...scrollProps}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 14, padding: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="rounded-xl border border-line bg-white px-4 py-3">
          <AppText className="font-sans-bold text-[15px]">{contractStatus(contract).text}</AppText>
        </View>
        {notice !== null && <ReopenedNotice text={notice} />}
        {!(flow.termsLocked && flow.termsDraft === '') && (
          <PhoneTextField
            label="Ödeme Şartları"
            value={flow.termsDraft}
            onChangeText={flow.setDraft}
            onBlur={flow.commitTerms}
            editable={canSign && !flow.termsLocked}
            multiline
            textAlignVertical="top"
            style={{ minHeight: 88, paddingVertical: 10 }}
            {...(canSign && !flow.termsLocked ? placeholder('Örn. Kapora peşin, kalan teslimde') : {})}
          />
        )}
        <ContractDocumentView
          document={flow.document}
          contract={contract}
          onSign={canSign ? (role) => openSigning([role]) : undefined}
          narrow
        />
      </ScrollView>

      {(complete || canSign) && (
        <View className="gap-2 border-t border-line bg-white px-4 pt-3" style={{ paddingBottom: withBottomInset(12, bottom) }}>
          {complete ? (
            <>
              <PhoneButton label={exportLabel('share', 'Paylaş')} onPress={() => void flow.handleExport('share')} disabled={flow.busy} />
              <View className="flex-row gap-2">
                <PhoneButton label={exportLabel('preview', 'Önizle')} tone="outline" onPress={() => void flow.handleExport('preview')} disabled={flow.busy} grow />
                <PhoneButton label={exportLabel('print', 'Yazdır')} tone="outline" onPress={() => void flow.handleExport('print')} disabled={flow.busy} grow />
              </View>
            </>
          ) : (
            <PhoneButton label={signLabel} onPress={() => openSigning(missing)} />
          )}
        </View>
      )}

      {signing !== null && canSign && (
        <PhoneSignatureSheet
          roles={signing.roles}
          index={signing.index}
          subtitle={{
            name: signing.roles[signing.index] === 'seller' ? flow.document.seller.name : flow.document.buyer.name,
            orderNumber: order.number,
            total: flow.document.money[0].value,
          }}
          nationalId={contract?.customerNationalId ?? ''}
          onClose={() => setSigning(null)}
          onConfirm={handleConfirm}
        />
      )}

      {flow.previewUri !== null && (
        <DocumentPreviewModal
          uri={flow.previewUri}
          title="Satış Sözleşmesi"
          onShare={() => void flow.handleExport('share')}
          onPrint={() => void flow.handleExport('print')}
          onClose={flow.closePreview}
        />
      )}
    </View>
  );
}
