import { Text, type TextProps } from 'react-native';

import { mergeTextClassName } from './textClassName';

/**
 * Tipografi varyantları — contract §4: gövde metni `font-sans/medium/semibold/bold`
 * (Barlow), ölçü SAYILARI `font-num*` (Barlow Semi Condensed) ailesinde yazılır.
 *
 * Ekranlar font ailesi/boyut kombinasyonunu kendi başına seçmez, buradan alır —
 * aksi halde aynı rol (başlık, etiket, ölçü sayısı) ekrandan ekrana kayar.
 */
type Variant =
  /** Bölüm/panel başlığı — "Odalar · 6" gibi. */
  | 'title'
  /** İkincil başlık / açıklama satırı. */
  | 'subtitle'
  /** Normal gövde metni — buton, satır, çip etiketi. */
  | 'body'
  /** Küçük büyük-harf etiket. */
  | 'label'
  /** Ölçü sayısı — Barlow Semi Condensed, sayısal ekranlarda kullanılır. */
  | 'measurement';

const VARIANT_CLASSES: Record<Variant, string> = {
  title: 'font-sans-semibold text-base text-text',
  subtitle: 'font-sans-medium text-sm text-text-secondary',
  body: 'font-sans text-base text-text',
  label: 'font-sans-medium text-xs uppercase text-text-label',
  measurement: 'font-num text-base text-text',
};

interface AppTextProps extends TextProps {
  variant?: Variant;
}

/**
 * `className` bir boyut sınıfı taşıyorsa (`text-[22px]` gibi) varyantın
 * KENDİ boyut sınıfı (`text-base` vb.) elenir — G10g-4, contract §7m; kök
 * neden ve gerekçe `mergeTextClassName`in JSDoc'unda (`textClassName.ts`).
 */
export function AppText({ variant = 'body', className, ...rest }: AppTextProps) {
  const combinedClassName = mergeTextClassName(VARIANT_CLASSES[variant], className);
  return <Text className={combinedClassName} {...rest} />;
}
