import { Text, type TextProps } from 'react-native';

/**
 * Tipografi varyantları — contract §4: gövde metni `font-sans/medium/semibold/bold`
 * (Barlow), ölçü SAYILARI `font-num*` (Barlow Semi Condensed) ailesinde yazılır.
 *
 * Ekranlar font ailesi/boyut kombinasyonunu kendi başına seçmez, buradan alır —
 * aksi halde aynı rol (başlık, etiket, ölçü sayısı) ekrandan ekrana kayar.
 */
type Varyant =
  /** Bölüm/panel başlığı — "Odalar · 6" gibi. */
  | 'baslik'
  /** İkincil başlık / açıklama satırı. */
  | 'altBaslik'
  /** Normal gövde metni — buton, satır, çip etiketi. */
  | 'govde'
  /** Küçük büyük-harf etiket. */
  | 'etiket'
  /** Ölçü sayısı — Barlow Semi Condensed, sayısal ekranlarda kullanılır. */
  | 'olcu';

const VARYANT_SINIFI: Record<Varyant, string> = {
  baslik: 'font-sans-semibold text-base text-text',
  altBaslik: 'font-sans-medium text-sm text-text-secondary',
  govde: 'font-sans text-base text-text',
  etiket: 'font-sans-medium text-xs uppercase text-text-label',
  olcu: 'font-num text-base text-text',
};

interface AppTextProps extends TextProps {
  varyant?: Varyant;
}

export function AppText({ varyant = 'govde', className, ...rest }: AppTextProps) {
  const varyantSinifi = VARYANT_SINIFI[varyant];
  const birlesikSinif = className ? `${varyantSinifi} ${className}` : varyantSinifi;
  return <Text className={birlesikSinif} {...rest} />;
}
