import { useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';
import type { Customer } from '@shared/domain/customer';
import { initialsFromName } from '@shared/domain/customer';
import { CustomerActionButtons } from './CustomerActionButtons';
import {
  ADDRESS_COLUMN_BASIS,
  AVATAR_SIZE,
  MORE_BUTTON_WIDTH,
  PHONE_COLUMN_BASIS,
  shouldStackCustomerActions,
} from './customerInfoLayout';

interface CustomerInfoCardProps {
  customer: Customer;
  /** ⋮ menüsünden "Bilgileri Düzenle"ye dokununca (contract §7b). */
  onEdit: () => void;
  /** ⋮ menüsünden "Arşivle"ye dokununca (Kalıcılık contract §6c); onay çağıranda. */
  onArchive: () => void;
  /** ⋮ menüsünden "Kalıcı Olarak Sil"e dokununca (Teslim S1b); onay çağıranda. */
  onDelete: () => void;
}

/**
 * Müşteri detayının bilgi kartı (Sipariş Akışı Tur 1b, contract §7b).
 *
 * **Müşteri No Tur 1'de ÇİZİLMEZ** (§9-2, ustaya sorulacak açık soru) —
 * geriye Telefon · Adres iki sütun kalıyor.
 *
 * **Ara/Konum'un yeri (contract §7b-2 madde 3 → §7b-3, cihazda ölçüldü).**
 * İlk sürüm kartın ALTINDA tam genişlikte ayrı bir satırdı; ikinci sürüm
 * düğmeleri üst satıra aldı ama satırı `flex-wrap` yapıp bilgi bloğuna
 * genişlik kısıtı koymadı — `flexGrow`lu sütunlar satırın tamamını yiyince
 * düğmeler 1280dp tablette bile alt satıra, sola düştü (ölçüm ve kök neden:
 * `customerInfoLayout.ts`). Şimdi:
 *
 * - Üst satır **sarmıyor** — düğmelerin kendiliğinden alta düşme yolu kapalı.
 * - Bilgi bloğu `flex-1`, sütun kapsayıcısı da `flex-1`: sütunlar artık
 *   KESİN bir genişliği paylaşıyor, `flexGrow 1/1.4` contract'ın "1fr ·
 *   1.4fr" oranını doğru uyguluyor ve blok ⋮'nin altına taşamıyor.
 * - Alt satıra inme kararı ölçülen genişlikten, saf ve testli
 *   `shouldStackCustomerActions` ile veriliyor — "gerçekten dar ekran"
 *   kuralının kod karşılığı bu.
 *
 * `onLayout` satırın KAPSAYICISINDA, satırın kendisinde değil: kapsayıcı her
 * zaman tam genişlik olduğu için ölçüm, verdiği karardan etkilenmiyor (aksi
 * hâlde yerleşim ↔ ölçüm geri besleme döngüsü olurdu).
 *
 * **⋮ menüsü** G10k kalıbının aynısı, `ActionMenu` (`src/components/shared/`,
 * Tur 2b promosyonu — eskiden bu ekrana özgü `CustomerInfoMenu`) tek satırla
 * kullanılıyor. Sağ üst köşede, contract bunun tam konumunu tarif etmiyor —
 * dev kararı, PM cihaz doğrulamasında bu konuma bir düzeltme istemedi.
 */
export function CustomerInfoCard({ customer, onEdit, onArchive, onDelete }: CustomerInfoCardProps) {
  const readOnly = useAccountReadOnly(); // ⋮ menüsünün üçü de yazma eylemi (W5b)
  const moreButtonRef = useRef<View>(null);
  const [menuAnchor, setMenuAnchor] = useState<Rect | null>(null);
  const [rowWidth, setRowWidth] = useState(0);

  const stacked = shouldStackCustomerActions({ rowWidth });

  function handleRowLayout(event: LayoutChangeEvent) {
    setRowWidth(event.nativeEvent.layout.width);
  }

  function handleMorePress() {
    moreButtonRef.current?.measureInWindow((x, y, width, height) => {
      setMenuAnchor({ x, y, width, height });
    });
  }

  function handleEditFromMenu() {
    setMenuAnchor(null);
    onEdit();
  }

  function handleArchiveFromMenu() {
    setMenuAnchor(null);
    onArchive();
  }

  function handleDeleteFromMenu() {
    setMenuAnchor(null);
    onDelete();
  }

  return (
    <View className="mx-6 mt-5 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <View onLayout={handleRowLayout}>
        <View className="flex-row items-start gap-3">
          <View className="flex-1 flex-row items-start gap-5">
            <View
              className="items-center justify-center rounded-2xl bg-primary-light"
              style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
            >
              <AppText variant="body" className="font-sans-bold text-[23px] text-primary-dark">
                {initialsFromName(customer.name)}
              </AppText>
            </View>

            <View className="flex-1 flex-row flex-wrap gap-5">
              <View className="gap-1.5" style={{ flexGrow: 1, flexBasis: PHONE_COLUMN_BASIS }}>
                <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
                  Telefon
                </AppText>
                <AppText variant="measurement" className="text-[23px] font-num-semibold text-text">
                  {customer.phone ?? '—'}
                </AppText>
              </View>

              <View className="gap-1.5" style={{ flexGrow: 1.4, flexBasis: ADDRESS_COLUMN_BASIS }}>
                <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
                  Adres
                </AppText>
                <AppText
                  variant="body"
                  className={
                    customer.address === null
                      ? 'font-sans-medium text-[17px] text-eksik-dark'
                      : 'font-sans-medium text-[17px] text-text-secondary'
                  }
                  style={{ lineHeight: 22 }}
                >
                  {customer.address ?? 'Adres girilmedi'}
                </AppText>
              </View>
            </View>
          </View>

          {/* Contract §7b "sağda iki düğme": bilgi bloğuyla AYNI satırda,
              ⋮'nin solunda. Yalnız dar ekranda aşağıdaki yuvaya geçer. */}
          {!stacked && <CustomerActionButtons phone={customer.phone} address={customer.address} stacked={false} />}

          {!readOnly && (
          <Pressable
            ref={moreButtonRef}
            onPress={handleMorePress}
            accessibilityLabel="Müşteri seçenekleri"
            className="items-center justify-center rounded-full"
            style={{ width: MORE_BUTTON_WIDTH, height: MORE_BUTTON_WIDTH }}
          >
            <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
          </Pressable>
          )}
        </View>

        {stacked && (
          <View className="mt-5">
            <CustomerActionButtons phone={customer.phone} address={customer.address} stacked />
          </View>
        )}
      </View>

      {menuAnchor && (
        <ActionMenu
          anchorRect={menuAnchor}
          rows={[
            { label: 'Bilgileri Düzenle', icon: 'edit', onPress: handleEditFromMenu },
            { label: 'Arşivle', icon: 'archive', onPress: handleArchiveFromMenu },
            { label: 'Kalıcı Olarak Sil', icon: 'delete-forever', danger: true, onPress: handleDeleteFromMenu },
          ]}
          onClose={() => setMenuAnchor(null)}
        />
      )}
    </View>
  );
}
