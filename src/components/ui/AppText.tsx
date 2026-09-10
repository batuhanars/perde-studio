import { Text, type TextProps } from 'react-native';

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

export function AppText({ variant = 'body', className, ...rest }: AppTextProps) {
  const variantClass = VARIANT_CLASSES[variant];
  const combinedClassName = className ? `${variantClass} ${className}` : variantClass;
  return <Text className={combinedClassName} {...rest} />;
}
