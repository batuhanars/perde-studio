/**
 * Belge gönderme bağlantıları (Teslim Revize BH3): WhatsApp (`wa.me`) ve e-posta (`mailto`). Saf; dosya eklenemez,
 * kullanıcı PDF'i ayrıca alıp sohbete/e-postaya ekler.
 */

/**
 * Türkiye numarasını `wa.me` biçimine çevirir: rakam dışı atılır, baştaki `00` (uluslararası önek) düşer,
 * `90` ile başlıyorsa aynen, `0` ile başlıyorsa `0` yerine `90`, başında hiçbiri yoksa (10 hane) `90` eklenir.
 * Sonuç `90` + 10 hane değilse (eksik, fazla, yabancı numara) `null`: numarasız açılır.
 */
export function whatsappNumber(raw: string | null): string | null {
  if (raw === null) return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('90')) {
    // aynen
  } else if (digits.startsWith('0')) {
    digits = `90${digits.slice(1)}`;
  } else {
    digits = `90${digits}`;
  }
  return /^90\d{10}$/.test(digits) ? digits : null;
}

/** "Merhaba, Sipariş Föyü (#8) ektedir." + alt satırda firma adı (varsa). Konu hariç, iki kanalın ortak metni. */
export function sendMessage(documentTitle: string, orderLabel: string, shopName: string | null): string {
  const body = `Merhaba, ${documentTitle} (${orderLabel}) ektedir.`;
  return shopName === null || shopName === '' ? body : `${body}\n${shopName}`;
}

/** "Sipariş Föyü #8". */
export function sendSubject(documentTitle: string, orderLabel: string): string {
  return `${documentTitle} ${orderLabel}`;
}

/** `phone` numarası geçerliyse numaralı, değilse numarasız (kişi seçtiren) WhatsApp bağlantısı. */
export function whatsappUrl(phone: string | null, text: string): string {
  const number = whatsappNumber(phone) ?? '';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** `address` boşsa adressiz `mailto:`. */
export function mailtoUrl(address: string | null, subject: string, body: string): string {
  const to = address === null ? '' : address.trim();
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
