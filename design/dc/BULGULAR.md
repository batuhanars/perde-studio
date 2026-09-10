# Claude Design çıktısı — indirilen dosyalar ve çıkarılan değerler

> 2026-09-09'da `claude_design` MCP (DesignSync) ile çekildi.
> Kaynak proje: `iPad Oda Tasarımı`, id `0cfcd5e1-4fa0-48b5-a43a-62bfd41cb0ac`.
> Bu dosya `.dc.html`'lerin **özeti**; çelişki olursa HTML kazanır, HTML ile isterler
> belgesi çelişirse aşağıdaki "Düzeltmeler" bölümü geçerli.

## Diskte ne var

| Dosya | İçerik | Faz |
|---|---|---|
| `Perde Olcu Ekrani.dc.html` | Ölçü tuvali, 11 varyant | **Faz 0** |
| `Perde Cikti Ekranlari.dc.html` | teklif · föy · sözleşme · imza · katalog · ayarlar, 7 ekran | Faz 1/3 |
| `support.js` | dc-runtime (üretilmiş React sarmalayıcı) | tasarım değeri yok |

**`Perde Sipariş Akışı.dc.html` diskte YOK.** Okundu, değerleri buraya çıkarıldı, ama
dosya kaydedilmedi. Faz 1'e geçerken tek DesignSync `get_file` çağrısıyla iner.
Projede ayrıca 3 adet "- Genel Bakış" dosyası var; onlar `design/*.pdf`'lerin kaynağı.

Ölçü ekranının 11 varyantı: `main · w2 · collapsed · padEmpty · padSum · padTop ·
padLeft · tplPick · tplPlaced · product · marks`.

## Tasarım sistemi

**Renk**

- Birincil teal `#0E7C73` · koyu/gölge `#0B5D56` · açık zemin `#EAF4F3` · kenar `#BCDCD8`
- Metin `#14201F` · ikincil `#3A4C4D` · soluk `#6C7B7D` · etiket `#8B999B`
- Yüzey `#F8FAFA` / `#F1F4F4` / `#F6F8F8` · kenar `#D6DCDE` / `#CFD8D9` / `#DFE5E6` / `#E3E9E9`
- Tuval zemini `#EEF1F2` · sayfa zemini `#DFE4E6`
- **Eksik ölçü kehribarı (ayrı set):** kenar `#E79B23` · zemin `#FDF0DA` / `#FDF3E2` ·
  metin `#C97708` · ipucu `#A96A0B` · koyu `#8A5606`
- Ürün tipi rozetleri: Tül `#FBF1E3`/`#9A6510` · Fon `#EEF0F9`/`#3E4A8A` ·
  Stor `#EAF4F3`/`#0B5D56` · Plise `#F1EEF8`/`#5B4A8A` · Korniş `#F1F4F4`/`#5A6A6B`

**Tipografi** — Barlow 400/500/600/700 gövde; Barlow Semi Condensed 500/600/700
**sadece rakamlarda**. `expo-font` ile paketlenecek, yalnız bu ağırlıklar.

**Ölçü** — tuval 1366x1024 · sağ panel 320px (0'a katlanır) · tuş takımı kutusu 520px.
Dokunma hedefleri: ürün tipi 80px · tuş **74px** · buton 52-56px · çip/oda satırı 44-52px.
(Hedef Android tablet olduğu için hepsi **oran** olarak alınacak, piksel sabiti değil.)

## Faz 0 tuvalinden doğrulanan veri

- Genişlik parçaları: P1 `96/180/93 = 369` · P2 `60/244/60 = 364` · taslak `206/206 = 412`
- Yükseklik parça başına: P1 `255/258` · P2 `257/?` (ikincisi boş → kehribar `?`)
- Ürün tipleri (6): Tül · Fon · Stor · Plise · Korniş · Aksesuar
- Birimler: `mt` · `m²` · `adet`
- İşaretler (4): Kavis · Çentik · Kalorifer Payı · Eşik
- Şablonlar (5): Düz Pencere · Balkon Kapılı · Kademeli · Köşe Pencere · Boş/Serbest
- Tuş takımı 4x4: `1 2 3 Sil / 4 5 6 ⌫ / 7 8 9 + / , 0 00 Tamam`
- Oda listesi 10 satır (kaydırma şart)

## Düzeltmeler — HTML, isterler belgesini yanlışlıyor

1. **Tuş boyutu 74px, 76px değil.** İsterler F0-7 ve tasarım notları üç yerde "76px"
   diyor; HTML `keyStyle` → `height:74px`. HTML kazanır.
2. **"Kavisli" bir şablon DEĞİL, bir işaret.** İsterler F0-2 şablonları
   "düz · balkon kapılı · kademeli · kavisli · köşe" diye sayıyor. Tasarımda beşinci
   şablon **"Boş / Serbest"**, kavis ise `Kavis` çipi ("perde etek çizgisi kavisli
   çizilir"). Tasarım doğru: §5 veri modeli zaten `isaret = kavis | centik |
   kalorifer_payi | esik` diyor. F0-2'deki liste hatalı.

## Kırmızı çizgi durumu

| Madde | Durum |
|---|---|
| §7.4 virgül/NaN | 🔴 **Tasarımda var.** `Number(s.a) + Number(s.b)` iki yerde; state'te `qty:'5,60'` duruyor. `parseNum` şart. |
| F0-6 "Sil" boşaltır | ✅ `press('Sil')` → `{a:'',op:null,b:''}`; boşta kehribar `?` |
| Hızlı Ölçü m² | ✅ Uydurma kural gitmiş; kutu "Toplam m² · elle gir" |
| Grup başına ortak yükseklik | ✅ Üst Taraf 128 · Alt Taraf 85 |
| Sipariş Özeti toplamları | ✅ 6 oda = 160.348 tam tutuyor → −22.348 → 138.000 → +4.500 → 142.500 → kapora 73.500 → kalan 69.000 |
| Siparişi Kilitle | ✅ Buton + kilitli varyant var |

## Kodda kapanacak (tasarım böyle kalacak, kod düzeltecek)

1. **F0-9 konum modeli hâlâ çift.** `posLeft/posMid/posRight` (Sol kanat/Orta/Sağ kanat)
   ile `posParts:['Parça 1','Parça 2','Parça 3']` yan yana ve parça sayısı 3'e sabit.
   Tek modele inecek: şema gerçek parça sayısından üretilir, bölgeler gerçek veriyle
   etiketlenir (`Parça 1 · 96`), artı "Tam genişlik".
2. **`posSummary` ölçüyü `200 x 280` diye sabit veriyor.**
3. **Tuş takımı konumu elle eşleştirilmiş:** `br` = sağ alt · `tl` = `left:280;top:96` ·
   `left` = `left:270`. Kodda alanın ekran konumundan hesaplanacak.
4. Zoom kontrolleri dekoratif; arama alanının sonuç durumu yok.

## Faz 3 uyarısı — sözleşme metni

`Perde Cikti Ekranlari.dc.html` içinde uydurma 5 madde **hâlâ gömülü**. Riskli olanlar:

- Madde 3: *"Kapora iade edilmez; sipariş iptalinde kesilmiş kumaş bedeli alıcıya aittir."*
  Tüketici işleminde haksız şart sayılabilir.
- Madde 2: *"15 iş günü"* uydurma (kağıtta sipariş→teslim 11 gündü).

Tasarım turu etrafına uyarı şeridi + Ayarlar'da düzenlenebilir kart eklemiş ama
**varsayılan metni değiştirmemiş**. Koda varsayılan olarak GİRMEYECEK; boş şablon gelecek.
