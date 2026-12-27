/** Türkiye'nin 81 ili (plaka sırasıyla). Kayıt sihirbazındaki şehir seçimi bu listeden yapılır. */
export const CITIES: readonly string[] = [
  'Adana',
  'Adıyaman',
  'Afyonkarahisar',
  'Ağrı',
  'Amasya',
  'Ankara',
  'Antalya',
  'Artvin',
  'Aydın',
  'Balıkesir',
  'Bilecik',
  'Bingöl',
  'Bitlis',
  'Bolu',
  'Burdur',
  'Bursa',
  'Çanakkale',
  'Çankırı',
  'Çorum',
  'Denizli',
  'Diyarbakır',
  'Edirne',
  'Elazığ',
  'Erzincan',
  'Erzurum',
  'Eskişehir',
  'Gaziantep',
  'Giresun',
  'Gümüşhane',
  'Hakkâri',
  'Hatay',
  'Isparta',
  'Mersin',
  'İstanbul',
  'İzmir',
  'Kars',
  'Kastamonu',
  'Kayseri',
  'Kırklareli',
  'Kırşehir',
  'Kocaeli',
  'Konya',
  'Kütahya',
  'Malatya',
  'Manisa',
  'Kahramanmaraş',
  'Mardin',
  'Muğla',
  'Muş',
  'Nevşehir',
  'Niğde',
  'Ordu',
  'Rize',
  'Sakarya',
  'Samsun',
  'Siirt',
  'Sinop',
  'Sivas',
  'Tekirdağ',
  'Tokat',
  'Trabzon',
  'Tunceli',
  'Şanlıurfa',
  'Uşak',
  'Van',
  'Yozgat',
  'Zonguldak',
  'Aksaray',
  'Bayburt',
  'Karaman',
  'Kırıkkale',
  'Batman',
  'Şırnak',
  'Bartın',
  'Ardahan',
  'Iğdır',
  'Yalova',
  'Karabük',
  'Kilis',
  'Osmaniye',
  'Düzce',
]

const FOLD_MAP: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ç: 'c',
  ğ: 'g',
  ö: 'o',
  ü: 'u',
  â: 'a',
  î: 'i',
  û: 'u',
}

/** Yeni kayda kapalı iller (sahibi kararı, 2026-12-27). Yalnız kayıt formunda uyarır; mevcut firmaları etkilemez. */
export const SIGNUP_CLOSED_CITIES: readonly string[] = ['Uşak']

/** Arama için: Türkçe küçük harf + aksan düşürme ("Istanbul", "istanbul" ve "İstanbul" aynı). */
export function foldTurkish(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/[ışçğöüâîû]/g, (ch) => FOLD_MAP[ch] ?? ch)
    .replace(/̇/g, '')
}

export function filterCities(query: string): string[] {
  const q = foldTurkish(query.trim())
  if (q === '') return [...CITIES]
  return CITIES.filter((city) => foldTurkish(city).includes(q))
}
