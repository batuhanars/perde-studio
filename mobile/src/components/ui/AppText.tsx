import { Text, type TextProps } from 'react-native';

import { toTurkishUpperCase } from '@shared/lib/text';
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
  // `uppercase` (CSS text-transform) BİLEREK burada değil — Sipariş Akışı
  // contract §7b-2 madde 2 (PM cihaz doğrulaması 2026-09-15): "SİPARİŞLER"
  // yerine "SIPARIŞLER" çiziliyordu. Kök neden: `text-transform:uppercase`
  // çalıştığı ortamın (cihaz/JS motoru) varsayılan yerel ayarını kullanır,
  // Türkçe `i` → `İ` kuralını BİLMİYOR — o ayar Türkçe değilse `i` → `I`
  // olur. Düzeltme aşağıda, RENDER anında `toTurkishUpperCase` ile: metnin
  // KENDİSİ `tr-TR` kuralıyla büyütülüyor, CSS'e bırakılmıyor.
  label: 'font-sans-medium text-xs text-text-label',
  measurement: 'font-num text-base text-text',
};

interface AppTextProps extends TextProps {
  variant?: Variant;
}

/**
 * `className` bir boyut sınıfı taşıyorsa (`text-[22px]` gibi) varyantın
 * KENDİ boyut sınıfı (`text-base` vb.) elenir — G10g-4, contract §7m; kök
 * neden ve gerekçe `mergeTextClassName`in JSDoc'unda (`textClassName.ts`).
 *
 * **`label` varyantı metni Türkçe kuralıyla büyütür** (bkz. `VARIANT_CLASSES`in
 * yorumu). Yalnız `children` düz bir dize ise dönüştürülür — sayı, `null`,
 * dizi ya da başka JSX (ör. iç içe `AppText`) olduğu durumlarda dokunulmaz,
 * `toTurkishUpperCase` yalnız `string` alır.
 */
export function AppText({ variant = 'body', className, children, ...rest }: AppTextProps) {
  const combinedClassName = mergeTextClassName(VARIANT_CLASSES[variant], className);
  const content = variant === 'label' && typeof children === 'string' ? toTurkishUpperCase(children) : children;
  return (
    <Text allowFontScaling={false} className={combinedClassName} {...rest}>
      {content}
    </Text>
  );
}
