import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { placeholder } from '../../lib/placeholder';
import { AppText } from '../../components/ui/AppText';
import { brandChoices, type Brand } from '@shared/domain/brand';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';
/** Listede aynı anda gösterilen en çok marka satırı; fazlası yazarak süzülür. */
const MAX_ROWS = 6;

interface BrandComboProps {
  brands: readonly Brand[];
  value: string;
  onChangeText: (text: string) => void;
  /** Listeden bir marka seçildi (metin marka adına çekilir). */
  onPick: (brand: Brand) => void;
  /** "Yeni marka: X" satırına basıldı: metin kırpılmış ad olur, kayıt anında marka açılır. */
  onPickNew: (name: string) => void;
  /** Zincirleme alan özellikleri (`useFieldChain`). */
  fieldProps: Partial<TextInputProps>;
}

/**
 * Marka combo'su (Teslim Revize BC §2): yazdıkça mevcut markalar süzülür. Eşleşen marka yoksa son satır "Yeni marka: X",
 * "zaten var" eşleşmesinde bu satır HİÇ çıkmaz ve eşleşen marka üstte "Bu marka zaten var" notuyla gösterilir; benzer
 * bir ad varsa uyarı çıkar ama yeni marka yine açılabilir. Kural `brandChoices`ta (saf); bu bileşen yalnız görünümdür.
 */
export function BrandCombo({ brands, value, onChangeText, onPick, onPickNew, fieldProps }: BrandComboProps) {
  const [open, setOpen] = useState(false);
  const choices = brandChoices(brands, value);
  const rows = choices.matches.slice(0, MAX_ROWS);
  const showList = open && (rows.length > 0 || choices.canCreate);

  return (
    <View className="gap-1.5">
      <TextInput
        allowFontScaling={false}
        {...fieldProps}
        value={value}
        autoCapitalize="words"
        onFocus={() => setOpen(true)}
        onChangeText={(text) => {
          setOpen(true);
          onChangeText(text);
        }}
        accessibilityLabel="Marka"
        {...placeholder('Marka adı')}
        className={FIELD_CLASS}
        style={{ height: TOUCH.fieldHeight }}
      />
      {choices.existing !== null && value.trim() !== '' && value.trim() !== choices.existing.name && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-text-secondary">
          Bu marka zaten var: {choices.existing.name}
        </AppText>
      )}
      {choices.canCreate && choices.similar.length > 0 && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
          Benzer marka var: {choices.similar.map((brand) => brand.name).join(', ')}. Kontrol edin.
        </AppText>
      )}
      {showList && (
        <View className="overflow-hidden rounded-xl border-[1.5px] border-line-strong bg-white">
          {rows.map((brand) => (
            <Pressable
              key={brand.id}
              onPress={() => {
                setOpen(false);
                onPick(brand);
              }}
              accessibilityLabel={brand.name}
              className="justify-center border-b border-line px-4"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText variant="body" className="font-sans-semibold text-[16px] text-text">
                {brand.name}
              </AppText>
            </Pressable>
          ))}
          {choices.canCreate && (
            <Pressable
              onPress={() => {
                setOpen(false);
                onPickNew(choices.newName);
              }}
              accessibilityLabel={`Yeni marka: ${choices.newName}`}
              className="justify-center px-4"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText variant="body" className="font-sans-bold text-[16px] text-primary">
                Yeni marka: {choices.newName}
              </AppText>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
