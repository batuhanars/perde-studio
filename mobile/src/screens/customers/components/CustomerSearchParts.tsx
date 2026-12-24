import { TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

/** Arama kutusunun daralabileceği en küçük genişlik; yanındaki düğmeler sığmazsa alt satıra iner. */
export const SEARCH_FIELD_MIN_WIDTH = 340;

/** Arama kutusu: Müşteriler, Arşiv ve müşteri detayındaki iş araması. */
export function SearchField({ query, onQueryChange, placeholder }: { query: string; onQueryChange: (query: string) => void; placeholder: string }) {
  return (
    <View
      className="flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
      style={{ height: TOUCH.fieldHeight }}
    >
      <MaterialIcons name="search" size={21} className="text-text-label" />
      <TextInput allowFontScaling={false}
        value={query}
        onChangeText={onQueryChange}
        placeholder={placeholder}
        // `placeholderTextColor` `className`den okuyamıyor: `text.label` token'ının (#8B999B) kopyası.
        placeholderTextColor="#8B999B"
        className="flex-1 font-sans text-[16.5px] text-text"
      />
    </View>
  );
}
