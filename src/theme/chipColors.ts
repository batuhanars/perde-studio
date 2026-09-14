/**
 * `MeasurementChip`in inline stil renkleri (G10i-1, contract §7m).
 *
 * `Skia'dakiyle (`skiaColors.ts`) aynı zorunluluk, farklı sebep: RN inline
 * `style` NativeWind `className` token'larını okuyamıyor, bu yüzden kenar
 * genişlik/rengi ve gölge tamamen `style`den geliyorsa (aşağıdaki JSDoc'a
 * bkz.) renk değerleri de düz sayı olarak burada durmalı — component
 * içine hex GÖMÜLMEZ. Tek kaynak yine `tailwind.config.js`; buradaki
 * değerler oradaki karşılık gelen token'ın BİREBİR kopyası, token değişirse
 * burası da güncellenmeli.
 */
export const CHIP_COLORS = {
  /** `chip-border` — dolu kutunun soğuk gri kenarı. */
  border: '#D0DADB',
  /** `chip-accent` — dolu kutunun vurgu şeridi. */
  accent: '#7FB6B0',
  /** `eksik.border` — boş (kehribar) kutunun kenarı. */
  emptyBorder: '#E79B23',
  /** `text` DEFAULT — gölgenin rengi (tasarım: `rgba(20,32,31,.06)`). */
  shadow: '#14201F',
} as const;
