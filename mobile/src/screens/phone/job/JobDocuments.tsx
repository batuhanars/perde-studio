import { useRouter } from 'expo-router';
import { useState } from 'react';

import { contractStatus, hasAnySignature, isContractComplete } from '@shared/domain/contract';
import { liveClauses } from '@shared/domain/contractClause';
import { documentsAvailable } from '@shared/domain/jobPage';
import { isOrderCancelled, isOrderLocked, type Order } from '@shared/domain/order';
import { AppAlert } from '../../../store/alertStore';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { openWithMissingWarning } from '../../../components/shared/confirmOrderLock';
import { SupplierSheetFlow } from '../../summary/SupplierSheetFlow';
import { ClausesSheet } from '../contract/ClausesSheet';
import { PhoneButton } from '../PhoneButton';
import { ENTER_SHOP_INFO, SHOP_INFO_HREF, SHOP_NAME_MISSING } from '../shopName';
import { JobLinkRow, JobSection } from './JobSection';
import type { JobDocumentKind } from './useJobDocuments';

export const CONTRACT_CLAUSES_MISSING = 'Sözleşme maddesi girilmemiş.';

/** Belge satırları; açılma koşulu panelle aynı. Salt okunurda da açılır. */
export function JobDocuments({ order, onOpen }: { order: Order; onOpen: (kind: JobDocumentKind) => void }) {
  const router = useRouter();
  const clauses = useCatalogStore((state) => state.contractClauses);
  const shopName = useCatalogStore((state) => state.settings.shopName);
  const accountReadOnly = useAccountReadOnly();
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [clausesOpen, setClausesOpen] = useState(false);

  function openContract() {
    if (hasAnySignature(order.contract) || liveClauses(clauses).length > 0) goToContract();
    else if (accountReadOnly) AppAlert.alert(CONTRACT_CLAUSES_MISSING);
    else setClausesOpen(true);
  }

  function goToContract() {
    setClausesOpen(false);
    router.push(`/orders/${order.id}/contract`);
  }

  /** Arşivdeki işte sözleşme ekranının route'u açılmaz: yalnız imzalı belge, yerinde önizlenir. */
  function contractRow() {
    const complete = isContractComplete(order.contract);
    if (order.archivedAt !== null) {
      return complete && <JobLinkRow icon="contract" label="İmzalı Sözleşme" onPress={() => onOpen('contract')} />;
    }
    return (
      <JobLinkRow
        icon="contract"
        label={complete ? 'İmzalı Sözleşme' : 'Sözleşme'}
        hint={complete ? undefined : contractStatus(order.contract).text}
        onPress={openContract}
      />
    );
  }

  function content() {
    if (!documentsAvailable(order)) {
      return (
        <AppText variant="subtitle">
          {isOrderCancelled(order) ? 'İptal edilen işin belgesi açılmaz.' : 'Teklif ve föyler için önce ölçü ya da aksesuar ekleyin.'}
        </AppText>
      );
    }
    if (shopName === null) {
      return (
        <>
          <AppText variant="subtitle">{SHOP_NAME_MISSING}</AppText>
          {!accountReadOnly && (
            <PhoneButton label={ENTER_SHOP_INFO} tone="outline" onPress={() => router.push(SHOP_INFO_HREF as never)} />
          )}
        </>
      );
    }
    return (
      <>
        <JobLinkRow icon="quote" label="Müşteri Teklifi" onPress={() => openWithMissingWarning(order, () => onOpen('quote'))} />
        <JobLinkRow icon="production" label="İmalat Föyü" onPress={() => openWithMissingWarning(order, () => onOpen('production'))} />
        {isOrderLocked(order) && contractRow()}
        <JobLinkRow icon="supplierOrder" label="Sipariş Föyü" hint="Markaya sipariş geçmek için" onPress={() => openWithMissingWarning(order, () => setSupplierOpen(true))} />
        {clausesOpen && <ClausesSheet onClose={() => setClausesOpen(false)} onContinue={goToContract} />}
        <SupplierSheetFlow order={order} open={supplierOpen} onClose={() => setSupplierOpen(false)} />
      </>
    );
  }

  return <JobSection title="Belgeler">{content()}</JobSection>;
}
