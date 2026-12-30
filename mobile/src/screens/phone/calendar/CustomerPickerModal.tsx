import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { useCustomerStore } from '../../../store/customerStore';
import { CustomerList } from '../newJob/CustomerList';

/** Randevu formunda müşteri seçimi (tam ekran); yeni eklenen müşteri seçili döner. */
export function CustomerPickerModal({
  allowNew = true,
  onPick,
  onClose,
}: {
  /** Montajda yeni müşterinin işi olmaz. */
  allowNew?: boolean;
  onPick: (customerId: string) => void;
  onClose: () => void;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-surface" style={{ paddingTop: top }}>
        <View className="flex-row items-center gap-3 border-b border-line bg-white px-3 py-2">
          <BackButton onPress={onClose} />
          <AppText variant="title" className="flex-1 text-[20px]">
            Müşteri Seç
          </AppText>
        </View>
        <CustomerList
          onPick={(customer) => onPick(customer.id)}
          createLabel="Kaydet ve Seç"
          onCreate={
            allowNew
              ? (input) => {
                  const id = withCustomerMessage(MESSAGES.customerAdded, () => useCustomerStore.getState().addCustomer(input));
                  if (id !== null) onPick(id);
                  return id !== null;
                }
              : undefined
          }
        />
      </View>
    </Modal>
  );
}
