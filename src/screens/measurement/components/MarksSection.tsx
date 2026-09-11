import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { hasMark, MARKS } from '../../../domain/mark';
import type { MarkType, Window } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

interface MarksSectionProps {
  win: Window;
  onToggle: (type: MarkType) => void;
}

/**
 * Sağ panelin "İşaretler" bölümü (F0-11 — contract §7j).
 *
 * Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 422-430 ve çip stili satır
 * 734): hap biçimli çipler, en az 44 yüksek (F0-10), seçili `primary` zemin +
 * beyaz, seçili değil beyaz zemin + `1.5px line-strong`. Altındaki ipucu metni
 * de tasarımın kendi cümlesi: "Seçilen işaret çizime otomatik işlenir."
 *
 * Dört işaret **aç/kapa**: tasarımın veri modeli (`s.chips`) tip → boolean
 * haritası, bir tip en fazla bir kez. `toggleMark` bunu koruyor.
 */
export function MarksSection({ win, onToggle }: MarksSectionProps) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
        İşaretler
      </AppText>

      <View className="flex-row flex-wrap gap-2">
        {MARKS.map((definition) => {
          const on = hasMark(win.marks, definition.type);
          return (
            <Pressable
              key={definition.type}
              onPress={() => onToggle(definition.type)}
              style={{ minHeight: TOUCH.rowMin }}
              className={
                on
                  ? 'justify-center rounded-full border-[1.5px] border-primary bg-primary px-3.5'
                  : 'justify-center rounded-full border-[1.5px] border-line-strong bg-white px-3.5'
              }
            >
              <AppText
                variant="body"
                className={
                  on
                    ? 'font-sans-semibold text-[15px] text-white'
                    : 'font-sans-semibold text-[15px] text-text-secondary'
                }
              >
                {definition.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <AppText variant="body" className="text-[12px] font-sans-semibold text-hint-muted">
        Seçilen işaret çizime otomatik işlenir.
      </AppText>
    </View>
  );
}
