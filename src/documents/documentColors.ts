/**
 * Belge HTML'inin renkleri (PDF Belge B-h), tek nesnede. Değerler tasarımdan
 * (`design/dc/Perde Cikti Ekranlari.dc.html`) ve `tailwind.config.js`
 * token'larından BİREBİR kopya: tailwind yapılandırması JS ve NativeWind preset'i
 * çalışma zamanında paketlenmez, bu yüzden `theme/` altında tek bir TS kaynağı
 * yok (`chipColors.ts` / `skiaColors.ts` ile aynı gerekçe). Token değişirse
 * burası da güncellenir.
 *
 * Vurgu rengi (`accent`, `accentBg`, `accentBorder`, `glassFill`) BİLEREK nötr:
 * belgede tek renkli öğe perdecinin logosu olmalı, dolu bantlar siyah-beyaz
 * yazıcıda okunur kalmalı (`contracts/PDF_NOTR_CONTRACT.md`).
 */
export const DOC_COLORS = {
  /** Vurgu: başlık çizgisi, bant, belge başlığı. Nötr, `text` ile aynı değer. */
  accent: '#14201F',
  text: '#14201F',
  secondary: '#3A4C4D',
  muted: '#6C7B7D',
  label: '#8B999B',
  line: '#E3E9E9',
  lineFaint: '#EDF1F1',
  rowLine: '#F4F7F7',
  /** Tablo başlık satırı zemini (tasarım `headRowStyle`). */
  headBg: '#F6F8F8',
  sketchBody: '#FCFDFD',
  glassFill: '#F1F4F4',
  /** Tül ve güneşlik deseni (Teslim C2 C-b); `SKIA_COLORS.tulLine`/`guneslikLine` ile BİREBİR. */
  /** Pencere çizimi katman renkleri (C3): `SKIA_COLORS` ile BİREBİR aynı değerler (tuvalle bire bir). */
  fonBase: '#F2F5F5',
  fonStripe: '#E4EAEA',
  panelEdge: '#C6D0D1',
  plainFill: '#F6F8F8',
  storBorder: '#16304E',
  storFill: '#ECEEF1',
  pliseBorder: '#8A9A9B',
  pliseBase: '#F4F7F7',
  pliseStripe: '#E2E9E9',
  tulLine: '#C6D0D1',
  guneslikLine: '#8A9A9B',
  amberText: '#C97708',
  amberBg: '#FDF0DA',
  amberBorder: '#E79B23',
  amberDark: '#8A5606',
  accentBg: '#F1F4F4',
  accentBorder: '#CFD8D9',
  /** Ürün tipi rozetleri: [zemin, yazı]. Jaluzi/güneşlik/rüstik uygulamadaki gibi nötr. */
  badge: {
    tul: ['#FBF1E3', '#9A6510'],
    fon: ['#EEF0F9', '#3E4A8A'],
    stor: ['#EAF4F3', '#0B5D56'],
    plise: ['#F1EEF8', '#5B4A8A'],
    jaluzi: ['#F1F4F4', '#3A4C4D'],
    guneslik: ['#F1F4F4', '#3A4C4D'],
    rustik: ['#F1F4F4', '#3A4C4D'],
  },
} as const;
