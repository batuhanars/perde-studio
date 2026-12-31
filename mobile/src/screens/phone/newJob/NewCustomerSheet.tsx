import { useState } from 'react';

import { isCustomerInputComplete } from '@shared/domain/customer';
import { placeholder } from '../../../lib/placeholder';
import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

export interface NewCustomerInput {
  name: string;
  phone: string;
  address: string;
}

interface NewCustomerSheetProps {
  /** Verilmezse "Yeni Müşteri"; düzenlemede "Müşteri Bilgileri". */
  title?: string;
  initialName: string;
  initialPhone: string;
  initialAddress?: string;
  onClose: () => void;
  submitLabel: string;
  onSubmit: (input: NewCustomerInput) => void;
}

export function NewCustomerSheet({
  title = 'Yeni Müşteri',
  initialName,
  initialPhone,
  initialAddress = '',
  submitLabel,
  onClose,
  onSubmit,
}: NewCustomerSheetProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [address, setAddress] = useState(initialAddress);

  return (
    <BottomSheet title={title} onClose={onClose}>
      <AppText variant="subtitle">Ad ve telefon zorunludur. Adresi sonra da girebilirsiniz.</AppText>
      <PhoneTextField label="Ad Soyad" value={name} onChangeText={setName} {...placeholder('Örn. Ayşe Yılmaz')} autoCapitalize="words" />
      <PhoneTextField label="Telefon" value={phone} onChangeText={setPhone} {...placeholder('Örn. 0532 000 00 00')} keyboardType="phone-pad" />
      <PhoneTextField label="Adres (isteğe bağlı)" value={address} onChangeText={setAddress} {...placeholder('Mahalle, sokak, kapı no, ilçe')} autoCapitalize="words" />
      <PhoneButton
        label={submitLabel}
        disabled={!isCustomerInputComplete({ name, phone })}
        onPress={() => onSubmit({ name, phone, address })}
      />
    </BottomSheet>
  );
}
