import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useCustomerStore } from '../../store/customerStore';
import { CustomerDetailTopBar } from './components/CustomerDetailTopBar';
import { CustomerInfoCard } from './components/CustomerInfoCard';
import { CustomerOrdersSection } from './components/CustomerOrdersSection';
import { NewCustomerBox } from './components/NewCustomerBox';

interface CustomerDetailScreenProps {
  customerId: string;
}

/**
 * Müşteri detay ekranı (Sipariş Akışı Tur 1b, contract §7b). Sadece compose
 * eder — domain state `customerStore`da, geçici UI durumu (düzenleme kutusu
 * açık/kapalı) burada.
 *
 * **Rail artık burada DEĞİL** — `app/customers/_layout.tsx`'in
 * `CustomersShell`i besliyor (bkz. o dosyanın JSDoc'u), `CustomersScreen`le
 * aynı gerekçe.
 *
 * **Tur 1b'nin sınırları burada somutlaşıyor** (contract §3): "+ Yeni
 * Sipariş" yok (`CustomerDetailTopBar`), ölçü ekranına giden bir düğme yok
 * (Tur 1c'ye kadar `Order` yok), sipariş bölümü yalnız başlık + boş durum
 * (`CustomerOrdersSection`).
 *
 * **Müşteri bulunamazsa** (deep link'le rastgele bir id, ya da Faz 0'ın
 * RAM-only gerçeği: uygulama yeniden açılınca müşteri gider) sınır durumu —
 * sessizce boş bir ekran yerine kısa bir mesaj, geri düğmesi yine çalışır.
 * Bu contract'ta ayrıca yazılı değil ama disiplin kuralı "sınır durumu
 * eksikse tamamla": aksi hâlde çökme ya da anlamsız boşluk olurdu.
 */
export function CustomerDetailScreen({ customerId }: CustomerDetailScreenProps) {
  const router = useRouter();
  const customer = useCustomerStore((state) => state.customers.find((item) => item.id === customerId) ?? null);
  const [editOpen, setEditOpen] = useState(false);

  function goBack() {
    router.back();
  }

  if (customer === null) {
    return (
      <View className="flex-1">
        <CustomerDetailTopBar customerName="Müşteri bulunamadı" onBack={goBack} />
        <View className="flex-1 items-center justify-center">
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Bu müşteri artık bulunamıyor.
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <CustomerDetailTopBar customerName={customer.name} onBack={goBack} />

      <ScrollView className="flex-1">
        <CustomerInfoCard customer={customer} onEdit={() => setEditOpen(true)} />
        <CustomerOrdersSection />
      </ScrollView>

      <NewCustomerBox visible={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
    </View>
  );
}
