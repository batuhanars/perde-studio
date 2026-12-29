import { useMemo, useState } from 'react';

import { buildContractDocument, buildContractSnapshot, hasAnySignature, isContractComplete, type ContractRole } from '@shared/domain/contract';
import { customerOrderSequence, type Order } from '@shared/domain/order';
import type { Signature } from '@shared/domain/signature';
import { normalizeOptionalText } from '@shared/lib/text';
import { useCommitOnLeave } from '../../components/shared/useCommitOnLeave';
import { useExportRunner } from '../../components/shared/useExportRunner';
import { previewContractDocument, printContractDocument, shareContractDocument } from '../../documents/exportDocument';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import type { ContractExportAction } from './components/ContractPanel';
import { draftAfterCommit, shownTerms } from './termsDraft';

/**
 * Sözleşmenin belge, ödeme şartları taslağı, imza kaydı ve dışa aktarma mantığı; tablet (`ContractScreen`) ve telefon
 * (`PhoneContractScreen`) aynısını kullanır.
 */
export function useContractFlow(order: Order) {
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

  function commitTerms() {
    if (termsLocked || draft === null) return;
    setOrderPaymentTerms(order.id, draft);
    const stored = useMeasurementStore.getState().orders.find((candidate) => candidate.id === order.id)?.paymentTerms ?? null;
    setDraft(draftAfterCommit(draft, stored));
  }

  useCommitOnLeave(commitTerms); // blur gelmeden çıkış: geri düğmeleri, arkaya alma

  /** İmzayı kaydeder; yazılamadıysa `false`. */
  function sign(role: ContractRole, signature: Signature, nationalId: string | null): boolean {
    // Görüntü yalnız ilk imzada alınır; sonraki imzalarda store mevcut görüntüyü korur.
    const snapshot = order.contract?.snapshot ??
      buildContractSnapshot({ order: { ...order, paymentTerms: normalizeOptionalText(termsDraft) }, customer, shop, clauses, fabrics, pleatTypes, variants });
    return signContract(order.id, role, signature, snapshot, new Date().toISOString(), role === 'customer' ? nationalId : undefined);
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

  return {
    customer,
    document,
    /** Alanda görünen metin: ilk imzadan önce taslak, sonra kayıt. */
    termsDraft: termsLocked ? (order.paymentTerms ?? '') : termsDraft,
    termsLocked,
    setDraft,
    commitTerms,
    sign,
    exporting,
    busy,
    handleExport,
    previewUri,
    closePreview: () => setPreviewUri(null),
  };
}
