import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { buildSupplySheet, supplySheetExcludedMessage, type SupplySheetSelection } from '@shared/domain/supplySheet';
import type { SupplyTrackingGroup } from '@shared/domain/supplyTracking';
import { AppAlert } from '../../store/alertStore';
import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import { useExportRunner } from '../../components/shared/useExportRunner';
import { AppText } from '../../components/ui/AppText';
import { previewSupplierSheet, printSupplierSheet, shareSupplierSheet } from '../../documents/exportDocument';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';

/** Düğmeye basıldığı andaki föy isteği: kartın markası ve föye girecek katmanlar. */
export interface SupplySheetRequest extends SupplySheetSelection {
  group: Pick<SupplyTrackingGroup, 'name' | 'brand'>;
}

interface SupplySheetFlowProps {
  request: SupplySheetRequest;
  /** "Evet, sipariş verildi". */
  onSent: (layers: SupplySheetSelection['layers']) => void;
  onClose: () => void;
}

/**
 * Ürün Takibi'nden Sipariş Geç (SG3): Özet'teki föy akışının aynısı (önizleme, Paylaş, Yazdır). Paylaş'tan dönünce
 * "gönderdiniz mi?" sorulur; Yazdır'da ve paylaşım hata verirse sorulmaz. Çevrimdışı çalışır.
 */
export function SupplySheetFlow({ request, onSent, onClose }: SupplySheetFlowProps) {
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const shop = useCatalogStore((state) => state.settings);
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  const [uri, setUri] = useState<string | null>(null);
  const { run } = useExportRunner();

  // "Evet" sonrası `orders` değişir ama föyün içeriği (katman listesi) aynı kalır.
  const sheet = useMemo(
    () =>
      buildSupplySheet({ orders, customers, group: request.group, layers: request.layers, fabrics, pleatTypes, variants, shop, at: new Date().toISOString() }),
    [orders, customers, request, fabrics, pleatTypes, variants, shop]
  );

  const latest = useRef(0);
  useEffect(() => {
    if (sheet.empty) {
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

  async function share() {
    if (sheet.empty) return;
    let shared = false;
    await run(async () => {
      await shareSupplierSheet(sheet);
      shared = true;
    });
    if (!shared) return;
    AppAlert.alert('Föy gönderildi mi?', `Föyü ${request.group.name} firmasına gönderdiniz mi?`, [
      { text: 'Hayır', style: 'cancel' },
      { text: 'Evet, sipariş verildi', onPress: () => onSent(request.layers) },
    ]);
  }

  async function print() {
    if (sheet.empty) return;
    await run(() => printSupplierSheet(sheet));
  }

  const excluded = supplySheetExcludedMessage(request.excludedOpen);

  return (
    <DocumentPreviewModal
      uri={uri}
      title={`Sipariş Föyü · ${request.group.name}`}
      onShare={() => void share()}
      onPrint={() => void print()}
      onClose={onClose}
      actionsDisabled={sheet.empty}
      emptyText={sheet.empty ? 'Gönderilecek ürün yok' : null}
      toolbar={
        excluded === null ? undefined : (
          <View className="border-b border-eksik-border bg-eksik-bg px-4 py-3">
            <AppText variant="body" className="font-sans-bold text-[15px] text-eksik-dark">
              {excluded}
            </AppText>
          </View>
        )
      }
    />
  );
}
