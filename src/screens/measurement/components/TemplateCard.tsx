import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { TemplateDefinition } from '../../../domain/template';
import { TemplatePreview } from './TemplatePreview';

interface TemplateCardProps {
  definition: TemplateDefinition;
  onSelect: (type: TemplateDefinition['type']) => void;
}

/**
 * Tek şablon kartı (contract §7d). Karta dokunmak **doğrudan pencereyi
 * oluşturur** — tasarımdaki gibi ayrı bir "Tuvale Ekle" adımı yok (bilinçli
 * sapma, contract §7d: seçim zaten sonradan değiştirilebilir).
 *
 * Sabit sütun sayısı yok: `flex-1 basis-[150px]` ile ebeveynin `flex-wrap`i
 * dar ekranda satırı kendiliğinden kaydırır, kart hiçbir zaman 150dp'nin
 * altına düşmez.
 */
export function TemplateCard({ definition, onSelect }: TemplateCardProps) {
  return (
    <Pressable
      onPress={() => onSelect(definition.type)}
      className="flex-1 basis-[150px] items-center gap-2 rounded-lg border border-line bg-surface p-3"
    >
      <View className="h-[104px] w-full items-center justify-center rounded-md bg-canvas">
        <View style={{ width: 112, height: 76 }}>
          <TemplatePreview type={definition.type} />
        </View>
      </View>

      <AppText variant="body" className="text-center text-[17px] font-sans-bold">
        {definition.name}
      </AppText>
      <AppText variant="subtitle" className="text-center text-[12.5px] text-text-muted">
        {definition.description}
      </AppText>
    </Pressable>
  );
}
