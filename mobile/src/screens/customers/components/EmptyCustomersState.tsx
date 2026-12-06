import { Pressable, View } from 'react-native';

import { BrandWatermark } from '../../../components/shared/BrandWatermark';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';

/** Sol paneldeki "Oda Ekle" ile aynı yükseklik (G10h kalıbı, contract §7a). */
const ADD_CUSTOMER_BUTTON_HEIGHT = 54;
const TEXT_BUTTON_GAP = 12;

interface EmptyCustomersStateProps {
  /** Boş durum metni (`emptyCustomersMessage`, Tasarım Uyumu K4). */
  message: string;
  onAddCustomer: () => void;
}

/**
 * Hiç müşteri yokken üst şeridin altındaki alan (contract §7a, G10h kalıbı:
 * `EmptyCanvasState`in aynı görsel dili — kesikli `add-border`/`add-bg`
 * kenarlık, `MaterialIcons` `add`, Unicode `+` YOK). Rail ve üst şerit BU
 * component'in dışında, `CustomersScreen` onları zaten koşulsuz render
 * ediyor (contract: "rail ve üst şerit durur, arama/filtre çizilmez") —
 * burası yalnız arama/filtre/ızgaranın YERİNE geçen içerik alanı.
 */
export function EmptyCustomersState({ message, onAddCustomer }: EmptyCustomersStateProps) {
  const readOnly = useAccountReadOnly();
  return (
    <BrandWatermark>
      <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
        {message}
      </AppText>

      {!readOnly && (
      <>
      <View style={{ height: TEXT_BUTTON_GAP }} />

      <Pressable
        onPress={onAddCustomer}
        accessibilityLabel="Yeni Müşteri"
        className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-add-border bg-add-bg px-6"
        style={{ height: ADD_CUSTOMER_BUTTON_HEIGHT }}
      >
        <MaterialIcons name="add" size={20} className="text-primary-dark" />
        <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
          Yeni Müşteri
        </AppText>
      </Pressable>
      </>
      )}
    </BrandWatermark>
  );
}
