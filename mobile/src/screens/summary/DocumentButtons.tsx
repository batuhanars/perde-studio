import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { ActionMenu } from '../../components/shared/ActionMenu';
import { openWithMissingWarning } from '../../components/shared/confirmOrderLock';
import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import type { Rect } from '../../components/shared/keypadPosition';
import { useExportRunner } from '../../components/shared/useExportRunner';
import { ActionIcon, useRoomForIcons } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { hasAnySignature } from '@shared/domain/contract';
import { buildOrderDocument, documentTitle, type DocumentKind } from '@shared/domain/document';
import { liveClauses } from '@shared/domain/contractClause';
import { customerOrderSequence, isOrderLocked, type Order } from '@shared/domain/order';
import { previewOrderDocument, printOrderDocument, shareOrderDocument } from '../../documents/exportDocument';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { SupplierSheetFlow } from './SupplierSheetFlow';

const BUTTONS: { kind: DocumentKind; label: string }[] = [
  { kind: 'quote', label: 'Müşteri Teklifi' },
  { kind: 'production', label: 'İmalat Föyü' },
];

/**
 * İşin belge düğmeleri (PDF Belge B-b, B-c, B-f; Sözleşme + İmza S-e). Teklif ve föyler açık işte de açılır
 * (eksik varsa önce uyarı); sözleşme onay ister, onaysız işte soluk ve açıklamalı. Düğmeye
 * dokununca `ActionMenu` "Paylaş" / "Yazdır" ile açılır. Firma adı boşsa menü
 * açılmaz, uyarı Ayarlar'a götürür. Hazırlanırken iki düğme de kilitlenir
 * (çift üretim yok); basılan düğmenin metni "Hazırlanıyor…" olur.
 */
export function DocumentButtons({ order }: { order: Order }) {
  const router = useRouter();
  const withIcons = useRoomForIcons();
  const shop = useCatalogStore((state) => state.settings);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const clauses = useCatalogStore((state) => state.contractClauses);
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === order.customerId) ?? null);

  const sequence = useMeasurementStore((state) => customerOrderSequence(state.orders, order));

  const [menu, setMenu] = useState<{ kind: DocumentKind; anchor: Rect } | null>(null);
  const [preview, setPreview] = useState<{ kind: DocumentKind; uri: string } | null>(null);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [activeKind, setActiveKind] = useState<DocumentKind | null>(null);
  const { busy: running, run: runExport } = useExportRunner();
  const busy = running ? activeKind : null;
  const approved = isOrderLocked(order);
  const refs = { quote: useRef<View>(null), production: useRef<View>(null) };

  /** Firma adı boşsa B-f uyarısı (üç belge için de aynı); `true` = devam edilebilir. */
  function requireShopName(): boolean {
    if (shop.shopName !== null) return true;
    AppAlert.alert('Firma adı eksik', "Belgenin başlığı için Ayarlar'dan firma adını girin.", [
      { text: 'Vazgeç', style: 'cancel' },
      { text: "Ayarlar'a Git", onPress: () => router.push('/settings?tab=shop') },
    ]);
    return false;
  }

  /**
   * "Sözleşme" (S-e): menü açmaz, ekrana gider. Önce firma adı; sonra madde yoksa
   * uyarı (Ayarlar'ın Sözleşme Metni sekmesine götürür). İmzalı sözleşmede madde
   * kontrolü yapılmaz: ekran anlık görüntüden çizilir.
   */
  function openContract() {
    if (running || !requireShopName()) return;
    if (!hasAnySignature(order.contract) && liveClauses(clauses).length === 0) {
      AppAlert.alert('Sözleşme metni eksik', "Sözleşmede basılacak maddeleri Ayarlar'dan ekleyin.", [
        { text: 'Vazgeç', style: 'cancel' },
        { text: "Ayarlar'a Git", onPress: () => router.push('/settings?tab=contract') },
      ]);
      return;
    }
    router.push(`/orders/${order.id}/contract`);
  }

  function open(kind: DocumentKind) {
    if (running || !requireShopName()) return;
    openWithMissingWarning(order, () =>
      refs[kind].current?.measureInWindow((x, y, width, height) => setMenu({ kind, anchor: { x, y, width, height } }))
    );
  }

  async function run(kind: DocumentKind, action: 'preview' | 'share' | 'print') {
    setMenu(null);
    setActiveKind(kind);
    await runExport(async () => {
      const doc = buildOrderDocument({ order, customer, shop, fabrics, pleatTypes, variants, sequence, at: new Date().toISOString() }, kind);
      if (action === 'preview') setPreview({ kind, uri: await previewOrderDocument(doc) });
      else if (action === 'share') await shareOrderDocument(doc);
      else await printOrderDocument(doc);
    });
  }

  return (
    <View className="flex-row flex-wrap gap-2.5">
      {BUTTONS.map(({ kind, label }) => (
        <Pressable
          key={kind}
          ref={refs[kind]}
          onPress={() => open(kind)}
          disabled={running}
          accessibilityLabel={label}
          className="flex-row items-center justify-center gap-1 rounded-xl border border-primary-border bg-white px-3"
          style={{ minHeight: TOUCH.buttonMin, flexGrow: 1, flexBasis: '45%', opacity: running && busy !== kind ? 0.5 : 1 }}
        >
          {withIcons && busy !== kind && <ActionIcon action={kind === 'quote' ? 'quote' : 'production'} size={16} className="text-primary" />}
          <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
            {busy === kind ? 'Hazırlanıyor…' : label}
          </AppText>
        </Pressable>
      ))}

      <Pressable
        onPress={openContract}
        disabled={running || !approved}
        accessibilityLabel="Sözleşme"
        accessibilityState={{ disabled: running || !approved }}
        className="flex-row items-center justify-center gap-1 rounded-xl border border-primary-border bg-white px-3"
        style={{ minHeight: TOUCH.buttonMin, flexGrow: 1, flexBasis: '45%', opacity: running || !approved ? 0.5 : 1 }}
      >
        {withIcons && <ActionIcon action="contract" size={16} className="text-primary" />}
        <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
          Sözleşme
        </AppText>
      </Pressable>

      <Pressable
        onPress={() => openWithMissingWarning(order, () => setSupplierOpen(true))}
        disabled={running}
        accessibilityLabel="Sipariş Geç"
        className="flex-row items-center justify-center gap-1 rounded-xl border border-primary-border bg-white px-3"
        style={{ minHeight: TOUCH.buttonMin, flexGrow: 1, flexBasis: '45%', opacity: running ? 0.5 : 1 }}
      >
        {withIcons && <ActionIcon action="supplierOrder" size={16} className="text-primary" />}
        <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
          Sipariş Geç
        </AppText>
      </Pressable>
      {!approved && (
        <AppText variant="subtitle" className="w-full text-center text-[13px] text-text-label">
          Sözleşme için önce siparişi onaylayın.
        </AppText>
      )}
      <SupplierSheetFlow order={order} open={supplierOpen} onClose={() => setSupplierOpen(false)} />

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            { label: 'Önizle', icon: 'visibility', onPress: () => void run(menu.kind, 'preview') },
            { label: 'Paylaş', icon: 'share', onPress: () => void run(menu.kind, 'share') },
            { label: 'Yazdır', icon: 'print', onPress: () => void run(menu.kind, 'print') },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      {preview !== null && (
        <DocumentPreviewModal
          uri={preview.uri}
          title={documentTitle(preview.kind)}
          onShare={() => void run(preview.kind, 'share')}
          onPrint={() => void run(preview.kind, 'print')}
          onClose={() => setPreview(null)}
        />
      )}
    </View>
  );
}
