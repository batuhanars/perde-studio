import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { LineItemFormBox } from '../../components/shared/LineItemFormBox';
import type { OrderItem } from '@shared/domain/order';
import { useMeasurementStore } from '../../store/measurementStore';

interface AccessoryFormBoxProps {
  visible: boolean;
  orderId: string;
  /** Verilirse düzenleme kipi (alanlar dolu); yoksa yeni kalem. */
  item: OrderItem | null;
  onClose: () => void;
}

/**
 * Aksesuar kalemi ekle/düzenle formu (Ö2, Ö7; Teslim K5): alanlar ve davranış ortak `LineItemFormBox`ta (Teslim
 * Revize L6'da katman ek kalem formuyla paylaşılsın diye çıkarıldı); burada yalnız başlık, aksesuar kataloğu
 * ("Katalogdan Seç") ve sipariş kalemine kaydetme var.
 */
export function AccessoryFormBox({ visible, orderId, item, onClose }: AccessoryFormBoxProps) {
  const addOrderItem = useMeasurementStore((state) => state.addOrderItem);
  const updateOrderItem = useMeasurementStore((state) => state.updateOrderItem);

  return (
    <LineItemFormBox
      visible={visible}
      title={item !== null ? 'Kalemi Düzenle' : 'Yeni Kalem'}
      initial={item === null ? null : { name: item.name, unit: item.unit, quantity: item.quantity, unitPrice: item.unitPrice }}
      initialKey={item?.id ?? null}
      category="accessory"
      pickTitle="Aksesuar Kataloğu"
      onSave={(input) =>
        item !== null
          ? withOrderMessage(orderId, MESSAGES.accessorySaved, () => updateOrderItem(orderId, item.id, input))
          : withOrderMessage(orderId, MESSAGES.accessoryAdded, () => addOrderItem(orderId, input))
      }
      onClose={onClose}
    />
  );
}
