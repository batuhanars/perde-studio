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
  /** Mekanik kutu etiketinin beyaz konturu (Teslim Z); `theme/labelBackdrop` ile aynı beyaz. */
  labelHalo: '#FFFFFF',
  glassFill: '#F1F4F4',
  /** Pencere çizimi katman renkleri (C3): `SKIA_COLORS` ile BİREBİR aynı değerler (tuvalle bire bir). */
  /** Fon (Teslim F1): `tailwind.config.js` `fon.bg` / `fon.fg`, `SKIA_COLORS.fonFill/fonEdge` ile BİREBİR. */
  fonFill: '#EEF0F9',
  fonEdge: '#3E4A8A',
  panelEdge: '#C6D0D1',
  plainFill: '#F6F8F8',
  storBorder: '#16304E',
  storFill: '#ECEEF1',
  pliseBorder: '#8A9A9B',
  pliseBase: '#F4F7F7',
  pliseStripe: '#E2E9E9',
  tulLine: '#C6D0D1',
  /** Toplamalı tül (Revize AF/2): `SKIA_COLORS` ile BİREBİR. */
  tulGatherEdge: '#7C8B8D',
  tulGatherFold: '#A9B4B6',
  guneslikFill: '#E2E9E9',
  /** Duvar kağıdı (L2): `SKIA_COLORS.wallFill` ile BİREBİR (duvar dolgusu, yeni renk yok). */
  wallFill: '#F1F4F4',
  /** Rustik (Teslim AZ): koyu ahşap çubuk ve başlık; `SKIA_COLORS.rustik` ile BİREBİR. */
  rustik: '#5B3A1E',
  /** Rustik başlığının iç halkası; `SKIA_COLORS.rustikInner` ile BİREBİR. */
  rustikInner: '#D9B98C',
  /** Katman detayı renkleri (Teslim Revize M1): `SKIA_COLORS` ile BİREBİR (testle bağlı). */
  frame: '#14201F',
  slat: '#B7791F',
  laser: '#8B3A62',
  motor: '#16304E',
  ribbon: '#6B4F2A',
  trim: '#8B3A62',
  pattern: '#C6D0D1',
  patternFill: '#8A9A9B',
  /** Katlama (Teslim BM): koyu dolguda kat çizgisi ve gölgesi. `SKIA_COLORS` ile BİREBİR. */
  white: '#FFFFFF',
  black: '#000000',
  amberText: '#C97708',
  amberBg: '#FDF0DA',
  amberBorder: '#E79B23',
  amberDark: '#8A5606',
  accentBg: '#F1F4F4',
  accentBorder: '#CFD8D9',
  /** Ürün tipi rozetleri: [zemin, yazı]. Stor ailesi (stor, dikey stor, zebra, tül stor, katlama) stor rengini, jaluzi/güneşlik/rustik/duvar kağıdı nötr tonu paylaşır. */
  badge: {
    tul: ['#FAEEF2', '#9A3A5E'],
    fon: ['#EEF0F9', '#3E4A8A'],
    stor: ['#EAF4F3', '#0B5D56'],
    dikey_stor: ['#EAF4F3', '#0B5D56'],
    zebra: ['#EAF4F3', '#0B5D56'],
    tul_stor: ['#EAF4F3', '#0B5D56'],
    katlama: ['#EAF4F3', '#0B5D56'],
    plise: ['#F1EEF8', '#5B4A8A'],
    jaluzi: ['#F1F4F4', '#3A4C4D'],
    guneslik: ['#F1F4F4', '#3A4C4D'],
    rustik: ['#F1F4F4', '#3A4C4D'],
    duvar_kagidi: ['#F1F4F4', '#3A4C4D'],
  },
} as const;
