import { useState } from 'react';

import { isContractComplete } from '@shared/domain/contract';
import { documentsAvailable } from '@shared/domain/jobPage';
import { isOrderCancelled, type Order } from '@shared/domain/order';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { SupplierSheetFlow } from '../../summary/SupplierSheetFlow';
import { JobLinkRow, JobSection } from './JobSection';
import type { JobDocumentKind } from './useJobDocuments';

export const SHOP_NAME_MISSING = 'Firma adını tabletten ya da bilgisayardan girin.';

/** Belge satırları; açılma koşulu panelle aynı. Salt okunurda da açılır. */
export function JobDocuments({ order, onOpen }: { order: Order; onOpen: (kind: JobDocumentKind) => void }) {
  const shopName = useCatalogStore((state) => state.settings.shopName);
  const [supplierOpen, setSupplierOpen] = useState(false);

  function content() {
    if (!documentsAvailable(order)) {
      return (
        <AppText variant="subtitle">
          {isOrderCancelled(order) ? 'İptal edilen işin belgesi açılmaz.' : 'Teklif ve föyler, iş tamamlanınca açılır.'}
        </AppText>
      );
    }
    if (shopName === null) return <AppText variant="subtitle">{SHOP_NAME_MISSING}</AppText>;
    return (
      <>
        <JobLinkRow icon="quote" label="Müşteri Teklifi" onPress={() => onOpen('quote')} />
        <JobLinkRow icon="production" label="İmalat Föyü" onPress={() => onOpen('production')} />
        {isContractComplete(order.contract) && <JobLinkRow icon="contract" label="İmzalı Sözleşme" onPress={() => onOpen('contract')} />}
        <JobLinkRow icon="supplierOrder" label="Sipariş Föyü" hint="Markaya sipariş geçmek için" onPress={() => setSupplierOpen(true)} />
        <SupplierSheetFlow order={order} open={supplierOpen} onClose={() => setSupplierOpen(false)} />
      </>
    );
  }

  return <JobSection title="Belgeler">{content()}</JobSection>;
}
