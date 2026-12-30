import { useRef, useState } from 'react';

import { isContractComplete } from '@shared/domain/contract';
import { buildOrderDocument, documentTitle, type DocumentKind } from '@shared/domain/document';
import { customerOrderSequence } from '@shared/domain/order';
import { DocumentPreviewModal } from '../../../components/shared/DocumentPreviewModal';
import { useExportRunner } from '../../../components/shared/useExportRunner';
import * as exporter from '../../../documents/exportDocument';
import { useCatalogStore } from '../../../store/catalogStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';

export type JobDocumentKind = DocumentKind | 'contract';

type Action = 'preview' | 'share' | 'print';

const titleOf = (kind: JobDocumentKind): string => (kind === 'contract' ? 'Satış Sözleşmesi' : documentTitle(kind));

/** İşin o anki halinden belgeyi üretir (tabletle aynı girdi ve aynı PDF); önizlemede dosya `uri`'si döner. */
async function exportJobDocument(orderId: string, kind: JobDocumentKind, action: Action): Promise<string | null> {
  const { orders } = useMeasurementStore.getState();
  const order = orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return null;
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === order.customerId) ?? null;
  const sequence = customerOrderSequence(orders, order);

  if (kind === 'contract') {
    const contract = order.contract;
    if (!isContractComplete(contract)) return null;
    const name = customer?.name ?? null;
    if (action === 'preview') return exporter.previewContractDocument(contract, name, sequence);
    if (action === 'share') await exporter.shareContractDocument(contract, name, sequence);
    else await exporter.printContractDocument(contract, name, sequence);
    return null;
  }

  const { settings, fabrics, pleatTypes, productVariants } = useCatalogStore.getState();
  const doc = buildOrderDocument(
    { order, customer, shop: settings, fabrics, pleatTypes, variants: productVariants, sequence, at: new Date().toISOString() },
    kind
  );
  if (action === 'preview') return exporter.previewOrderDocument(doc);
  if (action === 'share') await exporter.shareOrderDocument(doc);
  else await exporter.printOrderDocument(doc);
  return null;
}

/** Belge önizlemesi: `open` pencereyi açar, `preview` onu çizer. */
export function useJobDocuments(orderId: string) {
  const [shown, setShown] = useState<{ kind: JobDocumentKind; uri: string | null } | null>(null);
  // Hazırlanırken kapatılan pencere geri açılmasın.
  const ticket = useRef(0);
  const { busy, run } = useExportRunner();

  async function open(kind: JobDocumentKind): Promise<void> {
    if (busy) return;
    const current = ++ticket.current;
    setShown({ kind, uri: null });
    let uri: string | null = null;
    await run(async () => {
      uri = await exportJobDocument(orderId, kind, 'preview');
    });
    if (current === ticket.current) setShown(uri === null ? null : { kind, uri });
  }

  function send(kind: JobDocumentKind, action: 'share' | 'print'): void {
    void run(async () => {
      await exportJobDocument(orderId, kind, action);
    });
  }

  function close(): void {
    ticket.current += 1;
    setShown(null);
  }

  const preview = shown !== null && (
    <DocumentPreviewModal
      uri={shown.uri}
      title={titleOf(shown.kind)}
      onShare={() => send(shown.kind, 'share')}
      onPrint={() => send(shown.kind, 'print')}
      onClose={close}
    />
  );

  return { open, preview };
}
