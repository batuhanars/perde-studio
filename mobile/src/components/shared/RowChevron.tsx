import { View } from 'react-native';

import { MaterialIcons } from '../ui/Icon';
import { ROW_CHEVRON_WIDTH } from './rowChevronStyle';

/** Satır sonu `›` işareti (Teslim Revize AL2, kurallar `rowChevronStyle.ts`te). Dokunmayı yutmaz: satırın kendisi basılır. */
export function RowChevron() {
  return (
    <View pointerEvents="none" className="items-center justify-center" style={{ width: ROW_CHEVRON_WIDTH }}>
      <MaterialIcons name="chevron-right" size={22} className="text-text-label" />
    </View>
  );
}

/** Başlık şeridinde `›` sütununun boş yer tutucusu (başlık hizası korunur). */
export function RowChevronSpacer() {
  return <View style={{ width: ROW_CHEVRON_WIDTH }} />;
}
