import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { ActionMenu } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { buildOrderDocument, type DocumentKind } from '../../domain/document';
import type { Order } from '../../domain/order';
import { printOrderDocument, shareOrderDocument, ShareUnavailableError } from '../../documents/exportDocument';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { TOUCH } from '../../theme/layout';

const BUTTONS: { kind: DocumentKind; label: string }[] = [
  { kind: 'quote', label: 'Müşteri Teklifi' },
  { kind: 'production', label: 'İmalat Föyü' },
];

/**
 * Kilitli siparişin belge düğmeleri (PDF Belge B-b, B-c, B-f). Düğmeye
 * dokununca `ActionMenu` "Paylaş" / "Yazdır" ile açılır. Firma adı boşsa menü
 * açılmaz, uyarı Ayarlar'a götürür. Hazırlanırken iki düğme de kilitlenir
 * (çift üretim yok); basılan düğmenin metni "Hazırlanıyor…" olur.
 */
export function DocumentButtons({ order }: { order: Order }) {
  const router = useRouter();
  const shop = useCatalogStore((state) => state.settings);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === order.customerId) ?? null);

  const [menu, setMenu] = useState<{ kind: DocumentKind; anchor: Rect } | null>(null);
  const [busy, setBusy] = useState<DocumentKind | null>(null);
  const running = useRef(false);
  const refs = { quote: useRef<View>(null), production: useRef<View>(null) };

  function open(kind: DocumentKind) {
    if (running.current) return;
    if (shop.shopName === null) {
      Alert.alert('Firma adı eksik', "Belgenin başlığı için Ayarlar'dan firma adını girin.", [
        { text: 'Vazgeç', style: 'cancel' },
        { text: "Ayarlar'a Git", onPress: () => router.push('/settings?tab=shop') },
      ]);
      return;
    }
    refs[kind].current?.measureInWindow((x, y, width, height) => setMenu({ kind, anchor: { x, y, width, height } }));
  }

  async function run(kind: DocumentKind, action: 'share' | 'print') {
    setMenu(null);
    if (running.current) return;
    running.current = true;
    setBusy(kind);
    try {
      const doc = buildOrderDocument({ order, customer, shop, fabrics, pleatTypes }, kind);
      if (action === 'share') await shareOrderDocument(doc);
      else await printOrderDocument(doc);
    } catch (error) {
      if (error instanceof ShareUnavailableError) Alert.alert(error.message);
      else Alert.alert('Belge hazırlanamadı', error instanceof Error ? error.message : String(error));
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return (
    <View className="flex-row flex-wrap gap-2.5">
      {BUTTONS.map(({ kind, label }) => (
        <Pressable
          key={kind}
          ref={refs[kind]}
          onPress={() => open(kind)}
          disabled={busy !== null}
          accessibilityLabel={label}
          className="items-center justify-center rounded-xl border border-primary-border bg-white px-3"
          style={{ minHeight: TOUCH.buttonMin, flexGrow: 1, flexBasis: '45%', opacity: busy !== null && busy !== kind ? 0.5 : 1 }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-primary-dark" numberOfLines={1}>
            {busy === kind ? 'Hazırlanıyor…' : label}
          </AppText>
        </Pressable>
      ))}

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            { label: 'Paylaş', icon: 'share', onPress: () => void run(menu.kind, 'share') },
            { label: 'Yazdır', icon: 'print', onPress: () => void run(menu.kind, 'print') },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </View>
  );
}
