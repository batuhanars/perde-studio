# TASK — Faz 0 canlı ilerleme

> **FAZ 0 KODU BİTTİ — 2026-09-11.** F0-1 … F0-11 tamam, hepsi cihazda doğrulandı,
> 145 test geçiyor, depo temiz, `main` push edildi.
>
> **Sıradaki adım kod DEĞİL.** Contract §1 ve CLAUDE.md: kod durur, ustayla
> kronometreli süre testi yapılır. O kapı geçilmeden Faz 1'e başlanmaz.
>
> Sahibine sunulacak revizyon paketi: kararlar + gerekçeler contract §7b…§7j'de,
> açık sorular contract §8'de, süre testi protokolü aşağıda.

> Contract: `contracts/FAZ0_CONTRACT.md`. **Yeni madde ekleme PM'in işidir**; dev kutu işaretler, madde açmaz.

## Bitti

- [x] **Iskelet** — Expo SDK 54 + TS + Skia + NativeWind, yatay Android tablet hedefi. Cihazda doğrulandı. (`e511a80`)
- [x] **Veri tipleri** — isterler §5'in tuvale düşen parçası, `Olcu = number | null`. (`0aca2d1`)
- [x] **`parseNum` + toplam + satır içi toplama** — 19 test geçiyor. (`0aca2d1`)

## Sırada

### G1 — Yerleşim + depo + oda listesi (F0-1)

- [x] `src/theme/layout.ts` — yerleşim oranları ve dokunma hedefi sabitleri (contract §3)
- [x] `src/lib/id.ts` — `yeniId()`, `expo-crypto` `randomUUID()`
- [x] Barlow fontları yüklenir; yüklenmeden ekran render edilmez
- [x] `src/components/ui/AppText.tsx` — tipografi token'ı tek yerden
- [x] `src/store/olcuStore.ts` — Zustand: `odalar`, `seciliOdaId`, `odaEkle`, `odaSil`, `odaSec`
- [x] Üç parçalı esnek yerleşim (sol liste · orta tuval yeri · sağ panel yeri)
- [x] `OdaListesi` — kaydırılabilir (10 odalı ev senaryosu), başlıkta "Odalar · N"
- [x] ~~Oda ekleme: serbest metin girişi~~ → **G1b ile değişti**, contract §7b

### G1b — Oda ekleme yeniden tasarımı (F0-1, sahibi kararı 2026-09-10)

- [x] "Oda Ekle" hiçbir şey sormaz, odayı anında `Oda N` adıyla oluşturur ve seçer
- [x] `Oda N` numarası oda sayısından değil, mevcut `^Oda (\d+)$` adlarının en büyüğünden türetilir
- [x] Ekleme anında metin girişi / çip / modal **yok**
- [x] Seçili odanın adı orta tuval alanının üstünde, dokununca düzenlenebilir
- [x] Ekleme sonrası isim alanı otomatik odaklanır, klavye açılır
- [x] Ad boş bırakılırsa `Oda N` geri gelir; boş adlı oda oluşmaz
- [x] Oda silme, oda seçme (seçili satır görsel olarak belli)

### G1c — Kalem ikonu + güvenli silme (F0-1, sahibi kararı 2026-09-10)

- [x] Satırdaki `Sil` yazısı kalem ikonuyla değişir, dokunma hedefi en az 44dp
- [x] Kalem → üç seçenekli `Alert`: Adı Değiştir · Odayı Sil · Vazgeç
- [x] "Adı Değiştir" odayı seçer ve tuval başlığını düzenleme moduna alır (mevcut mekanizma)
- [x] "Odayı Sil" ikinci onay sorar; metin oda **ve içindeki ölçülerin** gideceğini söyler
- [x] Başlığa doğrudan dokunma hızlı yol olarak kalır

### G2 — Şablon seçici → pencere ekleme (F0-2)

- [x] `src/domain/sablon.ts` — 5 şablon tanımı, şablon başına parça sayısı/oranları
- [x] Şablon seçici; "Pencere Ekle" akışı
- [x] Pencere parçaları `genislik: null` doğar

### G3 — Ölçekli render + `?` + dokunma katmanı (F0-5, F0-6, F0-10)

- [x] Skia geometri: pencere ve parçalar gerçek orana göre
- [x] Üstte mutlak konumlu `Pressable` katmanı, her hedef en az 44dp
- [x] Boş ölçü `?` olarak, kehribar tonda

### G4 — Tuş takımı (F0-7)

- [x] 4x4 pad: `1 2 3 Sil / 4 5 6 ⌫ / 7 8 9 + / , 0 00 Tamam`, tuş 74
- [x] Satır içi toplama, cm/mt geçişi
- [x] "Sil" alanı boşaltır (`null`), sıfırlamaz
- [x] Pad konumu düzenlenen alanın ölçülen konumundan kaçırılır

### G5 — Genişlik parçaları + yükseklik (F0-3, F0-4)

- [x] Sağ panelde parça ekle / sil / sırala (panel sayı kutusu tutmaz)
- [x] Toplam otomatik, parantez içinde, kağıttaki konumda
- [x] Yükseklik parça başına ayrı — tuvalde sağ sütun + sağ panelde salt okunur liste
- [x] Parça silinince yüksekliği de düşer, yetim nokta kalmaz (testli + cihazda doğrulandı)
- [x] Çizim anatomisi (contract §7e): hat 2px, tam boy ayırıcılar kalktı, üst kenar
      parça başına ⊓, dolu değer için sayı kutusu stili

### G6 — Ürün katmanı + konum (F0-8, F0-9)

- [x] 6 ürün tipi, dokunma hedefi 80 — altıncısı "Toplama" (tasarımın "Aksesuar"ı değil, isterler F0-8)
- [x] Katmanın çizime görsel karşılığı (stor = ortada kutu, fon = taralı dikey panel, korniş = üst çizgi + ayak)
- [x] Konum şeması gerçek parça sayısından üretilir + "Tam genişlik"; jenerik "sol kanat" yok
- [x] Parçası silinen katmanın konumu `null` olur — katman silinmez, konumu uydurulmaz, tuvale çizilmez

### G7 — Eksik ölçü özeti + işaretler (F0-11)

- [x] "N ölçü eksik" özeti, hatırlatma tonunda (kehribar, üst şeritte, oda kapsamında)
- [x] Konumsuz perde ayrı sayılır, "N ölçü eksik"in içine karıştırılmaz
- [x] 4 işaret: kavis · çentik · kalorifer payı · eşik — aç/kapa çipler
- [x] Dördünün de çizime karşılığı düşüyor (hepsi tasarımda çiziliydi, uydurma yok)

## Faz 0 kapısı

- [ ] **Kronometreli süre testi.** Ustanın 3 gerçek kağıdındaki 3 iş, ustanın kendi eliyle.
      Kağıt süresi ve tablet süresi ayrı yazılır. **Yavaşsa Faz 1'e geçilmez.**
