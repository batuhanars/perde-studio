# Web Rapor + Muhasebe (panel ana sayfası, Muhasebe sayfası, Excel/PDF)

**Durum:** BİTTİ 2026-12-23, canlıda doğrulandı (rakamlar SQL ile karşılaştırıldı). Ek: `orderMoney` Genel Toplam ve Kalan kuruşa yuvarlanır (tablete sonraki AAB ile).
**Amaç:** ana sayfa bugün yalnız aboneliği gösteriyor; dükkânın durumunu göstersin. Muhasebeciye verilebilir çıktı olsun.
**Sınır:** yalnız panel + `shared/`. Sunucu, migration, senkron, tablet ekranı değişmez (tablet rapor ekranı sade kalır, sahibi kararı).

## 1. Hesap (`shared/domain/`, saf, önce test)
Mevcut `buildReport` tek kaynaktır, sonucu ve tablet ekranı değişmez. Yeni hesaplar yeni dosyada (`accounting.ts`), para yalnız `orderMoney`dan; ortak kurallar `report.ts`ten dışa açılarak kullanılır, ikinci kez yazılmaz.

- **Kurallar (BL ile aynı):** silinmiş yok, arşivli dahil, iptal işin hiçbir tutarı girmez. Ciro = tamamlanmış (kilitli) işlerin Genel Toplamı, **iş tarihine** göre. Kapora iş tarihinde alınmış sayılır, ödemeler `paidOn` gününde.
- `monthlySeries(orders, today, 12)`: son 12 ay (bu ay dahil), her ay ciro ve alınan ödeme; boş ay 0.
- `completedJobs(range)`: iş no, müşteri, iş tarihi, tamamlanma (`lockedAt`), teslim, Genel Toplam, ödenen, kalan, fiyatı eksik mi.
- `receivedPayments(range)`: tarih, müşteri, iş no, tür (Kapora / Ödeme), ödeme türü, tutar; tarih artan. Tamamlanmamış işlerin tahsilatı da girer.
- `receivables(today)`: tamamlanmış, Kalan > 0 işler; müşteriye göre toplanır, kalan azalan; işler altında; bekleme günü = `lockedAt` günü (İstanbul) → bugün. Yaş dilimleri 0–30, 31–60, 61–90, 90+.
- `upcomingDeliveries(today, 14)`: açık işlerden teslim tarihi geçmiş olanlar ve 14 gün içindekiler, tarih artan; tamamlanmış/iptal/arşivli yok.
- **Tutarlılık testleri:** `completedJobs` toplamı = `revenue.total`; `receivedPayments` toplamı = `received.total`; `receivables` toplamı = `pending.total` ve yaş dilimleri toplamı; `monthlySeries`in bir ayı = o ayın `buildReport`u. İptal, arşivli, fiyatı eksik, kaporalı açık iş, fazla ödenmiş iş, ay ve yıl sınırı fikstürde.

## 2. Ana sayfa (`/`)
Firma adı + abonelik uyarıları (deneme, süre, salt okunur, pasif, silme talebi) en üstte aynen kalır. Kişi/rol kartları kalkar; abonelik bitişi tek satır küçük yazı. Play indirme kartı en alta.
Sonra, bu sırayla:
1. Aralık çipleri: Bu ay · Geçen ay · Bu yıl · tarih aralığı (tabletle aynı `reportPresetRange`).
2. Dört sayı kartı: **Ciro** (N tamamlanmış iş, fiyatı eksik uyarısı), **Alınan Ödeme**, **Açık Alacak** (bugün), **Açık İşler** (taslak / ölçü alınıyor / eksik ölçü; aralıkta iptal). Açık Alacak Muhasebe'ye götürür.
3. **Aylara göre ciro ve alınan ödeme:** son 12 ay, yan yana sütun (aralıktan bağımsız, başlıkta yazar).
4. Yan yana (dar ekranda alt alta): **En çok satan ürünler** yatay çubuk (tutar + adet) · **Ödeme türleri** yatay çubuk.
5. Yan yana: **Yaklaşan teslimler** (geçmişse "3 gün geçti" uyarı rengiyle) · **Ölçüsü eksik işler**. En çok 6 satır, satır işe götürür, fazlası için sayı.

## 3. Muhasebe (`/accounting`, menüde "Muhasebe", Kayıtlar grubunda; üst çubukta hızlı bağlantı)
- Aynı aralık çipleri. Üstte üç toplam: Ciro, Alınan Ödeme, Açık Alacak (bugün).
- **Açık alacak yaşı** grafiği (4 dilim, yatay çubuk).
- Sekmeler: **Tamamlanan İşler** · **Alınan Ödemeler** · **Açık Alacaklar** (müşteri satırı açılınca işleri). Tablo altında toplam. Satır işe/müşteriye götürür. 50'şer sayfalama; toplam her zaman bütün satırlardan.
- **Excel İndir** ve **Yazdır / PDF** (indirme kullanıcının tıklamasıyla).

## 4. Çıktı
- **Excel:** `write-excel-file` (MIT, bakımlı; tek yeni paket, yalnız düğmeye basınca `import()`). Dört sayfa: Özet, Tamamlanan İşler, Alınan Ödemeler, Açık Alacaklar. Tutar **sayı** hücresi (`#,##0.00`), tarih **gerçek tarih** (gün kayması yok), serbest metin her zaman metin hücresi (formül olmaz). Dosya adı `Muhasebe-<firma>-<baş>-<son>.xlsx`, mevcut dosya adı yardımcılarıyla.
- **PDF:** mevcut `DocumentPage` + `shared/documents` HTML kalıbı ve gömülü yazı tipi; A4 dikey, sayfa taşınca başlık satırı tekrar eder, satır bölünmez.
- İkisinde de: firma adı ve varsa vergi bilgileri, aralık, düzenleme tarihi, toplamlar ve notlar: "Fatura yerine geçmez." · "Tutarlara göre KDV ayrımı yapılmamıştır." · "Kaporalar iş tarihiyle gösterilir." KDV, kâr, maliyet hesaplanmaz.

## 5. Grafik kuralları
- Kurulu `chart.js` + `vue-chartjs`, `ChartCard.vue` ve `chart-register.ts`; başka grafik paketi yok. Yalnız kullanılan parçalar kaydedilir; ana paket büyümesin, rota/bileşen tembel yüklenir.
- Renk (ölçüldü, renk körlüğü dahil geçti): `--chart-1` açık `#2a5a92` / koyu `#5b8fd1`, `--chart-2` açık `#c97708` / koyu `#c97f1f`. Ciro hep 1, alınan ödeme hep 2. Tek serili çubuklar hep 1. Tema değişince grafik yeniden boyanır.
- Tek eksen; ince sütun, uç köşe 4px, sütunlar arası 2px; soluk ızgara. İki seride açıklama var, tekte yok. Yazılar metin renginde. Üzerine gelince tam tutar (₺, Türkçe biçim). Eksen kısa biçim ("120 B").
- Her grafiğin ekran okuyucu özeti ve "Tablo olarak gör" karşılığı var. Veri yokken boş grafik değil metin. 360 px'te taşma yok.

## 6. Diğer
- Veri `useCompanyData`'dan; yeni sorgu yok, canlı yenileme kendiliğinden yansır. Firması olmayan yönetici ve yükleme/hata durumları bugünkü gibi. Salt okunur hesap raporu ve çıktıyı görür.
- Mock'a rapor için anlamlı veri eklenir (12 ay, üç yaş dilimi, ödeme türleri).
- Metinler `tr.json`'da. "Ciro" kelimesi tabletle aynı kalır.

**Kapsam dışı:** gider, stok, KDV, kâr, e-fatura, zamanlanmış rapor, tablet, Hesabım değişikliği (sonraki iş).

## 7. Adımlar (her biri ayrı commit)
- **RM1** §1 hesap + testler. mobile tsc + jest tamamı.
- **RM2** §3 Muhasebe + §4 çıktı. vue-tsc + lint + build.
- **RM3** §2 ana sayfa. vue-tsc + lint + build; 360/768/1280/1568, açık + koyu ekran görüntüleri; paket boyutu öncesi/sonrası.

## 8. PM kabul
Canlı panel, test firması: rakamlar tablet raporuyla aynı; toplamlar SQL ile karşılaştırılır; Excel açılıp hücre türleri denetlenir; PDF; koyu tema; dar ekran. Sonra push.
