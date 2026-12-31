/** @type {import('tailwindcss').Config} */
// Renk ve tipografi değerleri design/dc/BULGULAR.md'den alındı (Claude Design .dc.html
// çıktısından çıkarıldı). Göz kararı değer eklenmez; yeni değer gerekiyorsa önce oraya yazılır.
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Birincil ailesi logodan (lacivert), MARKA_CONTRACT §3. Ara tonlar lacivertin beyazla karışımı.
        primary: { DEFAULT: '#16304E', dark: '#11243B', light: '#ECEEF1', border: '#C5CBD3' },
        // Metin
        text: { DEFAULT: '#14201F', secondary: '#3A4C4D', muted: '#6C7B7D', label: '#8B999B' },
        // Yüzeyler ve kenarlar
        surface: { DEFAULT: '#F8FAFA', alt: '#F1F4F4', raised: '#F6F8F8' },
        line: { DEFAULT: '#D6DCDE', strong: '#CFD8D9', soft: '#DFE5E6', softer: '#E3E9E9', faint: '#EDF1F1' },
        canvas: '#EEF1F2',
        page: '#DFE4E6',
        // Eksik ölçü (NULL = "?") kehribar seti — bilinçli olarak hata kırmızısı DEĞİL
        eksik: {
          border: '#E79B23',
          bg: '#FDF0DA',
          'bg-alt': '#FDF3E2',
          text: '#C97708',
          hint: '#A96A0B',
          dark: '#8A5606',
        },
        // Montaja hazır iş (bütün ürünler mağazada) ve işlem mesajı: panelin `alert-success` değerleri.
        ready: { bg: '#E8F5EE', border: '#2F8F5B', text: '#14532D' },
        // Ürün tipi rozetleri
        tul: { bg: '#FAEEF2', fg: '#9A3A5E' },
        // İlk kurulumdaki pencere resminin camı.
        glass: '#9CC0D8',
        fon: { bg: '#EEF0F9', fg: '#3E4A8A' },
        stor: { bg: '#EAF4F3', fg: '#0B5D56' },
        plise: { bg: '#F1EEF8', fg: '#5B4A8A' },
        kornis: { bg: '#F1F4F4', fg: '#5A6A6B' },
        // "Ekle" butonları — kesikli kenarlıklı görsel dil (design/dc/Perde
        // Olcu Ekrani.dc.html satır 73-76, ilk kullanım: oda ekleme).
        // Bu iki ton mevcut palette'te yok — tasarım burada bilinçli olarak
        // daha soluk bir kesikli kenar seçmiş (primary-border/primary-light'a
        // yuvarlamak bu farkı kaybederdi), bu yüzden ayrı token açıldı. Adı
        // odaya bağlanmadı (`add-*`) — aynı görsel dil başka "ekle" alanlarında
        // da kullanılabilir.
        add: { border: '#A2ACB8', bg: '#F1F3F4' },
        // Tuş takımı yardımcı tuşu (Sil · ⌫ · +) zemini (contract §7f).
        // Mevcut palette'te tam karşılığı yok.
        'key-alt-bg': '#E9EEEE',
        // Koyu kaplama tonu — tuş takımının arka perdesi (rgba(14,32,31,.28))
        // ve kutu gölgesi (rgba(14,32,31,.35)) aynı rengi kullanıyor
        // (contract §7f). `text` token'ından (#14201F) kasıtlı olarak farklı
        // — tasarımın kendi ayrı bir kaplama tonu.
        overlay: '#0E201F',
        // Sağ panel "Genişlik Parçaları" satırı (contract §7g, tasarımdan:
        // Perde Olcu Ekrani.dc.html satır 368-388). Mevcut palette'te tam
        // karşılığı yok.
        'row-border': '#E3E9E9',
        'row-bg': '#FCFDFD',
        'dashed-line': '#B9C4C5',
        'hint-muted': '#A5B1B2',
        // Tuvaldeki DOLU ölçü kutusu (contract §7e, tasarımdan: Perde Olcu
        // Ekrani.dc.html satır 116). Beyaz zemin + soğuk gri kenar + altında
        // (yükseklikte: solunda) lacivert vurgu. `line`/`primary-border`
        // token'larına yuvarlanmadı: `chip-border` ikisinden de açık,
        // `chip-accent` ise `primary`nin soluk bir tonu — tasarım burada
        // kutunun kenarını değil VURGUSUNU renklendiriyor.
        'chip-border': '#D0DADB',
        'chip-accent': '#8B98A7',
        // Yükseklik sütunundaki cetvel çizgisi (tasarım satır 149: dolu değer
        // yanında `#B9C4C5`). `dashed-line` ile aynı değer ama farklı iş —
        // ayrı isim verilmedi, `dashed-line` yeniden kullanılıyor.
        // Tehlike tonu — sağ panelin "Pencereyi Sil" düğmesi (G10c, contract
        // §7m: "Bu renkler için tailwind.config.js'te tehlike tonu token'ı
        // yoksa tasarım hex'iyle eklenir"). Mevcut palette'te kırmızı/tehlike
        // tonu yok (kural 1'in "eksik ölçü kırmızı DEĞİL" ayrımı gereği) —
        // burada gerçekten yıkıcı bir eylem (silme) söz konusu, `eksik-*`
        // kehribar setiyle karıştırılmaz.
        danger: { border: '#EBD3D3', bg: '#FDF5F5', fg: '#B3453F' },
      },
      fontFamily: {
        // Gövde metni. Ağırlık anahtarları bilerek `sans-` önekli: Tailwind'in
        // kendi fontWeight yardımcıları da `medium`/`semibold`/`bold` adını
        // taşıyor, aynı adı fontFamily'e vermek tek sınıfın hem font-family
        // hem font-weight basmasına yol açar (bkz. contract §4).
        sans: ['Barlow_400Regular'],
        'sans-medium': ['Barlow_500Medium'],
        'sans-semibold': ['Barlow_600SemiBold'],
        'sans-bold': ['Barlow_700Bold'],
        // SADECE rakamlar — ölçü sayıları bu ailede yazılır
        num: ['BarlowSemiCondensed_500Medium'],
        'num-semibold': ['BarlowSemiCondensed_600SemiBold'],
        'num-bold': ['BarlowSemiCondensed_700Bold'],
      },
    },
  },
  plugins: [],
};
