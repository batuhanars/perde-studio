# Teslim Revize BK — Renk kaydı: son kullanılan renkler — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: emülatör release APK — boşken satır yok, storda yeşil seç → öbür storda "Son kullanılanlar" başta, dokun = seç + kapat; panel güneşlikte aynı yeşil, tıkla → yazıldı, tablete indi; push). Not: sıralama işin tarihine göre (Order.updatedAt yok); eski işte seçilen renk başa çıkmaz, gerekirse sonra.
**Kapsam:** tablet (`mobile/`) + panel (`panel/`) + saf yardımcı `shared/`. **Yeni tablo/alan YOK, migration YOK, bulut şeması değişmez, paket yok.** Hazır renk listesi YOK (iptal edildi); adlı renk kaydı YOK (perdecinin şeması gelince ayrıca konuşulur).

## 1. Kaynak: siparişlerde kullanılmış renkler
- Saf yardımcı `shared/` içinde (örn. `shared/domain/recentColors.ts`): `recentColors(orders, limit = 10): string[]`.
- Kaynak alanlar: kullanıcının serbest renk seçiciyle seçtiği **bütün hex renk alanları** — perde rengi (`options.color`: jaluzi, stor, zebra, tül stor, fon … hangi türlerde varsa), kurdele rengi (`ribbonColor`), Ürün Ekle'den gelen kurdele bileşeni rengi (nerede saklanıyorsa). Hangi alanları topladığını koddan bul ve raporla; katalog kaydının `color` metni (marka/model/renk adı) DAHİL DEĞİL (o hex değil, ad).
- Silinmiş iş dahil değil; arşivli ve iptal dahil (renk yine kullanılmış renk). Değerler büyük harf `#RRGGBB`'ye normalize; geçersiz değer atlanır; tekrarlar tekilleşir.
- Sıra: **en yeni üstte** — işin son değişme zamanına göre (`updatedAt` ya da mevcut eşdeğeri), aynı iş içinde sıra önemsiz. İlk `limit` renk.
- Testler: tekilleştirme, normalize, silinmiş hariç, sıralama, limit, boş liste.

## 2. Tablet: `ColorPickerModal`
- Seçicinin üstünde **"Son kullanılanlar"** satırı: en fazla 10 renk yuvarlağı (mevcut renk örneği görünümü, dokunma hedefi `TOUCH` kuralına uygun, piksel sabiti yok). Liste boşsa satır hiç görünmez.
- Yuvarlağa dokunmak o rengi **seçer ve pencereyi kapatır** (`onSelect(hex)` — Tamam'a basmış gibi). Seçili olan (açılıştaki `value`) halka ile işaretlenir.
- Liste modal içinde store'dan okunur (çağıranlar değişmesin) ya da tek bir hook ile verilir; `recentColors` her açılışta hesaplanır (bellekte, sorgu yok — "gereksiz sorgu yok" kuralı).
- Erişilebilirlik etiketi: "Son kullanılan renk, <hex>".

## 3. Panel: renk alanları
- Panelin renk girdileri (`OptionsSheet.vue`, `ProductAddSheet.vue`; `type="color"`) yanına aynı **"Son kullanılanlar"** yuvarlakları; tıklayınca o renk yazılır (mevcut yazım yolu, tutuş kuralları aynen). Liste panelin firma verisinden (`useCompanyData`) aynı `recentColors` ile.

## 4. Kontroller
- mobile tsc + jest, panel build + lint; `panel/src/auto-imports.d.ts` geri alınır.

Kurallar: push yok, migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BK: son kullanilan renkler`. Rapor: commit, toplanan renk alanları listesi, sıralama alanı, değişen dosyalar, test sayısı, contract dışı gözlemler.

## Kabul (PM, emülatör release APK + panel)
1. Tablette bir storda renk seç (yeni bir renk) → başka bir pencerede renk seçici açılınca o renk "Son kullanılanlar"ın başında; dokununca seçilir ve pencere kapanır.
2. Kurdele rengi seçicisinde de aynı liste.
3. Senkron sonrası panelde renk alanının yanında aynı renkler; tıklayınca yazılır ve tablete iner.
4. Hiç renk kullanılmamış firmada satır görünmez (kod/test ile).
