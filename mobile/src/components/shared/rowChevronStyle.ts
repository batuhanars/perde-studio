/**
 * Bir yere götüren satırların işareti (Teslim Revize AL2): satır dokununca başka ekran ya da form açıyorsa sağ ucunda
 * `›` (`RowChevron`) vardır ve basılıyken zemini değişir (`ROW_PRESSED_CLASS`). Dokunulmayan satırda ikisi de yoktur.
 * `⋮` varsa `›` onun solunda durur. Genişlik ve basılı durum TEK yerde tanımlanır; ekranlar kopyalamaz.
 */

/** `›` sütununun genişliği (sütun düzenleri bunu sabit sütun olarak hesaba katar). */
export const ROW_CHEVRON_WIDTH = 24;

/** Basılıyken satır zemini (tema `surface.alt`); satırın `className`ine eklenir. */
export const ROW_PRESSED_CLASS = 'active:bg-surface-alt';
