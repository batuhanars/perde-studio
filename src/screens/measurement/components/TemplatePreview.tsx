import { View } from 'react-native';

import type { TemplateType } from '../../../domain/types';

interface TemplatePreviewProps {
  type: TemplateType;
}

/**
 * Şablon kartının 112x76'lık önizleme şekli (contract §7d). **Kasıtlı olarak
 * kaba** — gerçek geometri (ölçekli, orana göre) G3'ün işi; burada Skia yok,
 * yalnız birkaç `View` ile şablonun genel hissini veriyoruz.
 */
export function TemplatePreview({ type }: TemplatePreviewProps) {
  switch (type) {
    case 'straight':
      return (
        <View className="h-full w-full items-center justify-center p-2">
          <View className="h-full w-full rounded-sm border-2 border-line-strong bg-surface" />
        </View>
      );

    case 'balconyDoor':
      return (
        <View className="h-full w-full flex-row gap-1 p-2">
          <View className="h-full flex-1 rounded-sm border-2 border-line-strong bg-surface" />
          <View className="h-full flex-1 rounded-sm border-2 border-line-strong bg-surface" />
        </View>
      );

    case 'stepped':
      return (
        <View className="h-full w-full flex-row items-end gap-1 p-2">
          <View className="h-full flex-1 rounded-sm border-2 border-line-strong bg-surface" />
          <View className="h-2/3 flex-1 rounded-sm border-2 border-line-strong bg-surface" />
        </View>
      );

    case 'corner':
      return (
        <View className="h-full w-full p-2">
          <View className="h-1/2 w-full rounded-sm border-2 border-line-strong bg-surface" />
          <View className="h-1/2 w-1/2 rounded-sm border-2 border-line-strong bg-surface" />
        </View>
      );

    case 'blank':
      return (
        <View className="h-full w-full items-center justify-center p-2">
          <View className="h-full w-full rounded-sm border-2 border-dashed border-line-strong" />
        </View>
      );
  }
}
