# Çok Kayıtla Hız Ölçümü — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Amaç:** perdeci gerçek kullanıma geçince kayıt birikecek (Faz 1: hepsi açılışta belleğe yüklenir, K4; arama bellekte, A-g). Yavaşlık varsa perdeci değil biz bulalım. **Bu tur ölçümdür, özellik değildir.** Sahibi onayı 2026-10-13 ("başla"); sıra: `memory/sira-2026-10-13`.

**Kod kuralı:** `main`'e ürün kodu girmez. Ölçüm için gereken geçici satırlar (zaman damgası `console.log`, `performance.now()`) yalnız yerel çalışma kopyasında; ölçüm bitince `git checkout` / `git stash drop` ile geri alınır. **Commit edilen tek şeyler:** veri üreten script (`scripts/perf/` altında, Node ya da Python, uygulama koduna import edilmez) ve bu contract'a yazılan sonuçlar. Dev push etmez, **tablete dokunmaz** (tablet ölçümü PM'in, §5).

## 1. Hacim (PM varsayımı)
Tasarımdaki sipariş numaraları (#142) ve tek dükkân, haftada ~15–20 sipariş → yılda ~1000. İki seviye:
| Seviye | Müşteri | Sipariş | Sipariş başına | Arşivli |
|---|---|---|---|---|
| **Y1** (1 yıl) | 350 | 1000 | 1–6 oda (ort. 3), oda başına 1–3 pencere, pencere başına 1–4 katman, %70'i fiyatlı, %40'ı kilitli, %30'unda aksesuar | %10 müşteri, %5 sipariş |
| **Y3** (3 yıl) | 1000 | 3000 | aynı dağılım | aynı oran |
| **Büyük sipariş** | — | Y3 içinde 1 adet | 12 oda × 3 pencere × 3 katman, tamamı fiyatlı, 6 aksesuar, kilitli | — |
Ad, oda adı (Salon, Salon 1, Mutfak, Yatak Odası, Çocuk Odası …), kumaş (katalogda 150 kumaş, 8 marka), tarihler 3 yıla yayılmış; gerçekçi Türkçe karakterli metinler. Veri, mevcut v6 şemasıyla **yedek dosyası** olarak üretilir (önceki turların `mkbackup.py` / `rz-mk.py` / `ar-mk.py` deseni) ve uygulamaya "Yedekten Geri Yükle" ile yüklenir; yani yükleme yolu da ölçülür. Script tekrar üretilebilir olsun (sabit tohum).

## 2. Ölçülecekler (her biri Y1 ve Y3'te, release APK, emülatör)
Her ölçüm **5 tekrar**, medyan ve en kötü yazılır.
1. **Soğuk açılış:** `am force-stop` → başlatma → müşteri listesinin ilk kartları ekranda (geçici log: uygulama başı, `loadAll` bitişi, liste ilk render). Ayrıca `am start -W` TotalTime.
2. **`loadAll` süresi** ve yüklenen satır sayısı.
3. **Arama:** "s" → "sa" → "sal" → "salon" tuş tuş (her harfte sorgu değişiminden sonuç render'ına kadar), "tul", bir telefon parçası, "142", tarih aralığı (3 ay), Arşivdekiler + boş arama. `searchArchive` süresi ve ekran render süresi ayrı.
4. **Müşteri detayı:** en çok siparişi olan müşteri (≥20 sipariş) açılış süresi.
5. **Büyük sipariş:** ölçü ekranı açılışı (tuval ilk çizim), oda değiştirme, bir ölçü girişinin kalıcı yazıma kadar süresi (persister flush), Sipariş Özeti açılışı.
6. **PDF:** büyük siparişin teklifi ve föyü (`printToFileAsync` süresi, sayfa sayısı, dosya boyutu).
7. **Yedek:** Yedek Al süresi ve dosya boyutu; Geri Yükle süresi.
8. **Bellek:** liste ekranında ve büyük sipariş açıkken `dumpsys meminfo` (TOTAL PSS).
9. **Karşılaştırma:** bugünkü küçük veriyle (5–10 sipariş) aynı ölçümlerden 1, 3, 5 (temel çizgi).

## 3. Eşikler (PM; aşan "sorun" diye işaretlenir, düzeltilmez)
- Soğuk açılış ≤ 2,5 sn (Y3) · arama her tuşta ≤ 100 ms (sonuç render dahil ≤ 150 ms) · müşteri detayı ≤ 300 ms · büyük sipariş ölçü ekranı ≤ 1 sn, özet ≤ 500 ms · ölçü girişi kalıcı yazım ≤ 200 ms · PDF ≤ 4 sn · Geri Yükle ≤ 10 sn.
- Eşik aşılırsa dev **sebebi ölçerek** yazar (hangi fonksiyon, hangi render; ör. "her tuşta `buildFabricLabelMap` yeniden kuruluyor", "liste sanallaştırılmamış, 1000 kart render ediliyor") ama **düzeltmez**; düzeltme ayrı contract.

## 4. Çıktı
Bu contract'ın §6'sına tablo: ölçüm · temel · Y1 · Y3 · eşik · durum (✓ / ⚠ / ✗), sonra bulgular (kök neden adayları, kanıtıyla). Emülatörün donanım bilgisi (AVD, RAM, host CPU) yazılır: emülatör tablet değildir, PM §5'te karşılaştırır. Ekran görüntüleri/loglar scratchpad'e `perf-` önekiyle.

## 5. PM: tablet karşılaştırması
SM-X210 (Snapdragon 695 sınıfı, emülatörden yavaş olabilir) üzerinde: tablette **önce Yedek Al** (mevcut test verisi) → Y3 yedeğini geri yükle → §2/1, 3, 5, 6 elle (kronometre + `am start -W`) → kendi yedeğini geri yükle, veri eski hâline döner. Sonuç §6'ya; düzeltme gerekiyorsa ayrı contract.

## 6. Sonuçlar
(Dev buraya yazar.)
