import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { MessageHost } from '../../components/shared/MessageHost';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import { useExportRunner } from '../../components/shared/useExportRunner';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { buildSupplierSheet, brandGroupLabel, isBrandGroupAllSent, noProductWarning, supplierBrandGroups } from '@shared/domain/supplierSheet';
import type { Order } from '@shared/domain/order';
import { previewSupplierSheet, printSupplierSheet, shareSupplierSheet } from '../../documents/exportDocument';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { ToggleSwitch } from '../measurement/components/ToggleSwitch';

interface SupplierSheetFlowProps {
  order: Order;
  /** Akış açık mı (`DocumentButtons`taki "Sipariş Geç" düğmesi açar). */
  open: boolean;
  onClose: () => void;
}

/**
 * Sipariş Geç (Teslim Revize BH): kilitli siparişte önce marka seçilir, sonra o markanın Sipariş Föyü önizlenir.
 * Paylaş'tan dönünce "gönderdiniz mi?" sorulur; "Evet" föydeki `not_ordered` satırları tek yazımla `ordered` yapar.
 * Paylaşım hata verirse ya da yapılamazsa soru sorulmaz.
 */
export function SupplierSheetFlow({ order, open, onClose }: SupplierSheetFlowProps) {
  const { width: screenWidth } = useWindowDimensions();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const brands = useCatalogStore((state) => state.brands);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const shop = useCatalogStore((state) => state.settings);
  const customerName = useCustomerStore((state) => state.customers.find((customer) => customer.id === order.customerId)?.name ?? null);
  const markLayersOrdered = useMeasurementStore((state) => state.markLayersOrdered);

  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [includeSent, setIncludeSent] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const { run } = useExportRunner();

  const summary = useMemo(() => supplierBrandGroups(order, fabrics, brands, pleatTypes, variants), [order, fabrics, brands, pleatTypes, variants]);
  const group = groupKey === null ? undefined : summary.groups.find((candidate) => candidate.key === groupKey);
  const sheet = useMemo(
    // `at` her geçerli üretimde yeniden alınır (gün değişimi için); `order` değişince (Evet sonrası) satırlar da güncellenir.
    () => (group === undefined ? null : buildSupplierSheet({ order, customerName, group, shop, includeSent, at: new Date().toISOString() })),
    [order, customerName, group, shop, includeSent],
  );

  const latest = useRef(0);
  useEffect(() => {
    if (sheet === null || sheet.empty) {
      setUri(null);
      return;
    }
    const ticket = ++latest.current;
    setUri(null);
    void previewSupplierSheet(sheet)
      .then((next) => {
        if (ticket === latest.current) setUri(next);
      })
      .catch((error: unknown) => {
        console.warn('Sipariş föyü önizlemesi başarısız', error);
      });
  }, [sheet]);

  function closeAll() {
    setGroupKey(null);
    setIncludeSent(false);
    setUri(null);
    onClose();
  }

  async function share() {
    if (sheet === null || group === undefined || sheet.empty) return;
    let shared = false;
    await run(async () => {
      await shareSupplierSheet(sheet);
      shared = true;
    });
    if (!shared) return;
    const ids = sheet.layerIds;
    AppAlert.alert('Föy gönderildi mi?', `Föyü ${group.name} firmasına gönderdiniz mi?`, [
      { text: 'Hayır', style: 'cancel' },
      { text: 'Evet, sipariş verildi', onPress: () => withOrderMessage(order.id, MESSAGES.supplyOrdered, () => markLayersOrdered(order.id, ids)) },
    ]);
  }

  async function print() {
    if (sheet === null || sheet.empty) return;
    await run(() => printSupplierSheet(sheet));
  }

  if (!open) return null;

  if (group === undefined || sheet === null) {
    const warning = noProductWarning(summary.noProductCount);
    const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
    return (
      <Modal visible transparent animationType="fade" onRequestClose={closeAll}>
        <View className="flex-1 items-center justify-center bg-black/40">
          <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '85%', flexShrink: 1 }}>
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">Sipariş Geç</AppText>
              <Pressable
                onPress={closeAll}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>
            <ScrollView style={{ flexShrink: 1 }} contentContainerClassName="gap-3 p-5">
              {warning !== null && (
                <View className="rounded-[10px] border border-eksik-border bg-eksik-bg px-3.5 py-3">
                  <AppText variant="body" className="font-sans-bold text-[15px] text-eksik-dark">
                    {warning}
                  </AppText>
                </View>
              )}
              {summary.groups.length === 0 ? (
                <AppText variant="body" className="text-base text-text-secondary">
                  Markalı ürün yok. Ürün seçilen satırlar burada markalara göre listelenir.
                </AppText>
              ) : (
                summary.groups.map((candidate) => {
                  const allSent = isBrandGroupAllSent(candidate);
                  return (
                    <Pressable
                      key={candidate.key}
                      onPress={() => setGroupKey(candidate.key)}
                      accessibilityLabel={brandGroupLabel(candidate)}
                      className="rounded-[10px] border border-line bg-white px-4 py-3"
                      style={{ minHeight: TOUCH.buttonMin, opacity: allSent ? 0.55 : 1, justifyContent: 'center' }}
                    >
                      <AppText variant="body" className="font-sans-bold text-base text-text">
                        {brandGroupLabel(candidate)}
                      </AppText>
                      {allSent && (
                        <AppText variant="body" className="text-[13px] text-text-secondary">
                          Hepsi gönderildi
                        </AppText>
                      )}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
          <MessageHost inModal />
        </View>
      </Modal>
    );
  }

  return (
    <DocumentPreviewModal
      uri={uri}
      title={`Sipariş Föyü · ${group.name}`}
      onShare={() => void share()}
      onPrint={() => void print()}
      onClose={() => {
        // Önizlemeden marka listesine dön.
        setGroupKey(null);
        setIncludeSent(false);
      }}
      actionsDisabled={sheet.empty}
      emptyText={sheet.empty ? 'Gönderilecek ürün yok' : null}
      toolbar={
        <Pressable
          onPress={() => setIncludeSent((value) => !value)}
          accessibilityRole="switch"
          accessibilityState={{ checked: includeSent }}
          accessibilityLabel="Daha önce gönderilenler de olsun"
          className="flex-row items-center justify-between gap-3 border-b border-line-softer bg-white px-4 py-3"
        >
          <AppText variant="body" className="text-base text-text">
            Daha önce gönderilenler de olsun
          </AppText>
          <ToggleSwitch on={includeSent} />
        </Pressable>
      }
    />
  );
}
