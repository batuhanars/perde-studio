import { ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Customer } from '../../../domain/customer';
import { CustomerCard } from './CustomerCard';

interface CustomerGridProps {
  customers: Customer[];
  /** Filtre öncesi toplam müşteri sayısı — sıfır sonuç mesajını "hiç müşteri yok" (ayrı ekran) durumundan ayırmak için. */
  totalCustomerCount: number;
}

/**
 * Kart ızgarası (contract §7a). Sabit sütun sayısı yazılmaz — `TemplateCard`
 * ile aynı teknik (`flex-1 basis-[px]` + `flex-wrap`): geniş ekranda birden
 * fazla kart yan yana sığar, dar ekranda otomatik tek sütuna düşer.
 *
 * **Arama/filtre sonucu boşsa** (müşteri var ama hiçbiri eşleşmiyor) sessiz
 * bir boşluk yerine kısa bir ipucu gösterilir — bu, "Henüz müşteri
 * eklenmedi" boş durumundan (`EmptyCustomersState`, sıfır müşteri) AYRI bir
 * durum: contract'ta yazılı değil ama arama özelliğinin kendi sınır durumu
 * (disiplin: "sınır durumu eksikse tamamla" — boş sonuç ekranı görmezden
 * gelinmez, aksi hâlde arama "bozuk" görünür, contract §2/4'ün ruhuyla aynı).
 */
export function CustomerGrid({ customers, totalCustomerCount }: CustomerGridProps) {
  if (customers.length === 0 && totalCustomerCount > 0) {
    return (
      <View className="flex-1 items-center justify-center px-6">
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Eşleşen müşteri bulunamadı.
        </AppText>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="px-6 pb-6 pt-1.5">
      <View className="flex-row flex-wrap gap-3">
        {customers.map((customer) => (
          <CustomerCard key={customer.id} customer={customer} />
        ))}
      </View>
    </ScrollView>
  );
}
