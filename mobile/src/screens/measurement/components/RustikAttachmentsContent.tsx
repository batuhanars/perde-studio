import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { rustikChoices } from '../../../domain/product';
import type { ProductLayer } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

interface RustikAttachmentsContentProps {
  /** Penceredeki bütün katmanlar (etiketler ve "başka rustikte" durumu buradan türer). */
  layers: readonly ProductLayer[];
  /** Düzenlenen rustik; yeni eklenirken `undefined` (kendi seçimi pasif sayılmaz). */
  rustikId?: string;
  /** Açılışta seçili idler. */
  initialIds: readonly string[];
  confirmLabel: string;
  /** `true` ise en az bir seçim olmadan onay pasif (yeni ekleme, H2/4). */
  requireSelection: boolean;
  onConfirm: (ids: string[]) => void;
}

/**
 * Rustiğin asıldığı perdeleri seçtiren çoklu seçim (Teslim Revize H2/4, H2/5):
 * penceredeki tül ve fonlar panel etiketleriyle çip olarak, pencere sırasıyla. Başka
 * rustikte olan çip pasif ve altında "başka rustikte" yazar. Hem "Perde Ekle"nin
 * "Rustik · Perdeler" adımı hem de panelden sonradan değiştirme bunu kullanır.
 */
export function RustikAttachmentsContent({
  layers,
  rustikId,
  initialIds,
  confirmLabel,
  requireSelection,
  onConfirm,
}: RustikAttachmentsContentProps) {
  const choices = rustikChoices(layers, rustikId);
  const [selected, setSelected] = useState<string[]>(() =>
    initialIds.filter((id) => choices.some((choice) => choice.layer.id === id && !choice.taken))
  );
  const canConfirm = !requireSelection || selected.length > 0;

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((candidate) => candidate !== id) : [...current, id]));
  }

  return (
    <View className="gap-4 p-6">
      <ScrollView style={{ maxHeight: 360 }} contentContainerClassName="flex-row flex-wrap gap-3">
        {choices.map((choice) => {
          const on = selected.includes(choice.layer.id);
          return (
            <Pressable
              key={choice.layer.id}
              onPress={() => toggle(choice.layer.id)}
              disabled={choice.taken}
              accessibilityLabel={choice.label}
              accessibilityState={{ selected: on, disabled: choice.taken }}
              style={{ minHeight: TOUCH.productType, minWidth: 120, flexGrow: 1, flexBasis: 0 }}
              className={
                choice.taken
                  ? 'items-center justify-center rounded-xl bg-line py-2'
                  : on
                    ? 'items-center justify-center rounded-xl border-[1.5px] border-primary bg-primary-light py-2'
                    : 'items-center justify-center rounded-xl border-[1.5px] border-line-soft bg-white py-2'
              }
            >
              <AppText
                variant="body"
                className={choice.taken ? 'font-sans-bold text-[19px] text-text-label' : 'font-sans-bold text-[19px] text-text'}
              >
                {choice.label}
              </AppText>
              {choice.taken && (
                <AppText variant="body" className="font-sans-semibold text-[13px] text-text-label">
                  başka rustikte
                </AppText>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable
        onPress={() => canConfirm && onConfirm(selected)}
        disabled={!canConfirm}
        accessibilityLabel={confirmLabel}
        accessibilityState={{ disabled: !canConfirm }}
        className={canConfirm ? 'items-center justify-center rounded-xl bg-primary' : 'items-center justify-center rounded-xl bg-line'}
        style={{ height: TOUCH.buttonMax }}
      >
        <AppText variant="body" className={canConfirm ? 'font-sans-bold text-lg text-white' : 'font-sans-bold text-lg text-text-label'}>
          {confirmLabel}
        </AppText>
      </Pressable>
    </View>
  );
}
