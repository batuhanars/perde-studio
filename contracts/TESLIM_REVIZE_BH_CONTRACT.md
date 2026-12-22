# Teslim Revize BH — Sipariş Föyü (tablet) + imalat föyünde müşteri bilgisi kalkar — 2026-12-22

**Durum:** DEVREDİLDİ (sahibi onayı 2026-12-22, perdeci revizesi madde 2; beyin fırtınası önerilerinin hepsi + "müşteri adı föyde olmasın" + imalat föyü için seçenek A).
**Kapsam:** tablet (`mobile/`) + saf model `shared/`. Panel ve "aynı ürün başka pencerede, onlar da geçilsin mi?" sorusu **BH2** turunda (bu contract'ta değil). **Bulut şeması DEĞİŞMEZ** (tedarikçi bilgisi `brands` üstünde, durum `SupplyStatus` zaten senkronda). Yeni paket yok.

## 1. Sipariş Geç girişi
- Sipariş Özeti'nde **"Sipariş Geç"** düğmesi, belge düğmelerinin yanında. **Yalnız kilitli siparişte** (öteki belgeler gibi); iptal edilmiş siparişte YOK.
- Basınca seçim penceresi: o siparişte ürünü seçilmiş satırların **marka başına** listesi, satır sayısıyla: "D8 · 3 ürün (2 sipariş edilmedi)". Varsayılan sayım `not_ordered` satırlar; hepsi gönderilmiş markada satır soluk + "Hepsi gönderildi" (yine seçilebilir).
- Ürünü (katalog kaydı) seçilmemiş satır hiçbir markaya girmez; pencerede üstte "N satırın ürünü seçilmedi, föye girmez" uyarısı.
- Satırın markası: satırın bağlı olduğu katalog kaydının markası (`brand_id`, yoksa marka metni → `findExistingBrand`). Hangi alanı kullandığını koddan bul, raporla. Aksesuar kalemleri: katalog kaydı varsa markasıyla girer, yoksa girmez.

## 2. Föy içeriği (saf model `shared/`, HTML üretimi mevcut belge altyapısıyla)
- **Sol üst: tedarikçi** — marka adı, tedarikçi firma adı, telefon, adres (boş alanlar basılmaz). **Sağ üst: kendi firmamız** (mevcut firma bloğu, logo dahil).
- Başlık: "Sipariş Föyü". Altında **Sipariş #N · tarih**. **Müşteri adı, telefonu, adresi YOK** (sahibi kararı: tedarikçi bilmesi gerekmez; KVKK; eşleşme sipariş no ile).
- Satır tablosu: oda / pencere adı · ürün türü · model · renk · ölçü (en × boy, ölçü ekranındaki ürün ölçüsüyle aynı kaynak) · miktar + birim (mt / m² / adet) · pile (varsa) · zincir/motor yönü ve tür ayrıntıları (varsa, imalat föyündeki gösterimle aynı kaynak) · not (satır notu varsa).
- **Fiyat YOK** (birim fiyat, tutar, toplam hiçbiri). **Çizim YOK.**
- Önizlemede anahtar: **"Daha önce gönderilenler de olsun"** (kapalıyken yalnız `not_ordered` satırlar; açıkken markanın bütün satırları). Seçilen satır yoksa Paylaş pasif, "Gönderilecek ürün yok".
- Dosya adı: `siparis-foyu-<marka>-<sipariş no>` (pdfFileName deseni, ASCII).

## 3. Paylaş ve "Gönderdiniz mi?"
- Önizleme → **Paylaş** (mevcut `exportDocument` paylaş yolu; yazdır da olabilir, mevcut desen neyse).
- Paylaşım ekranı kapanıp uygulamaya dönünce soru: **"Föyü <Marka> firmasına gönderdiniz mi?"** · "Evet, sipariş verildi" / "Hayır". Evet → föydeki satırlardan `not_ordered` olanlar `ordered` olur (zaten ileri durumdakilere dokunulmaz). Tek store yazımı, mevcut `setSupplyStatus` yolu/kuralları (kilitli siparişte durum yazımı zaten serbest; iptalde zaten kapalı).
- Paylaşım iptal edilirse/hata olursa soru sorulmaz.

## 4. İmalat föyünde müşteri bilgisi kalkar (seçenek A)
- İmalat föyündeki **"Müşteri" bloğu (ad, adres, telefon) kalkar**; yerine **Sipariş #N · tarih**. İmalat föyü dosya adı **`imalat-foyu-<sipariş no>`** (müşteri adı yok). Teklif ve sözleşme DEĞİŞMEZ (müşteriye gider, müşteri bilgisi kalır).
- Panelde imalat föyü aynı `shared/` üreticiyi kullanıyorsa değişiklik oraya da kendiliğinden geçer; panel build + lint temiz olmalı, raporda yaz.
- Snapshot testleri güncellenir; teklifin snapshot'ı değişmemeli.

## 5. Testler
- Saf: marka gruplaması (ürünsüz satır dışarıda, `not_ordered` sayımı), föy modeli (fiyat alanı yok, müşteri alanı yok), "daha önce gönderilenler" anahtarı, "Evet" sonrası durum geçişi (yalnız `not_ordered` → `ordered`).
- HTML: sipariş föyü snapshot'ı; içinde müşteri adı ve "TL" geçmediğini doğrulayan test. İmalat föyü HTML'inde müşteri adının geçmediğini doğrulayan test.

Kurallar: push yok, uzak migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. mobile tsc + jest, panel build + lint temiz; `panel/src/auto-imports.d.ts` geri alınır. Commit: `Teslim BH: ...` (iş büyükse BH-a föy modeli / BH-b ekran / BH-c imalat föyü ayrı commit olabilir). Rapor: commit'ler, marka kaynağı alanı, değişen dosyalar, test sayısı, contract dışı gözlemler.

## Kabul (PM, emülatör release APK)
1. Kilitli siparişte Sipariş Geç → marka listesi doğru sayılarla; ürünsüz satır uyarısı.
2. Föy önizlemesi: tedarikçi sol üst, firma sağ üst, Sipariş #N, müşteri adı yok, fiyat yok, satırlar doğru.
3. Paylaş → dönüş → "Gönderdiniz mi?" Evet → satırlar Sipariş verildi; yeniden başlatınca kalıcı; panelde de görünür (senkron).
4. "Daha önce gönderilenler de olsun" anahtarı.
5. İmalat föyü: müşteri bloğu yok, Sipariş #N var, dosya adı sipariş no'lu; teklif değişmemiş.
6. Kilitsiz ve iptal siparişte Sipariş Geç yok.
