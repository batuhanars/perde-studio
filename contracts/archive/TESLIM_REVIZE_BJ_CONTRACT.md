# Teslim Revize BJ — İmalat föyü yerleşimi: çizim üstte, tablo altta — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: emülatör release APK + panel; çizim üstte, tablo tam genişlik, kumaş sarmıyor, tek "İş #8 · tarih"; teklif snapshot aynen; push).
**Kapsam:** `shared/documents/renderDocumentHtml.ts` (tablet PDF'i ve panel aynı üreticiden). Müşteri Teklifi ve sözleşme DEĞİŞMEZ (snapshot'ları aynen kalmalı). Şema, paket, migration yok. Rustik çizimi DEĞİŞMEZ (sahibi: "kalsın").

## 1. Yerleşim
- İmalat föyünde pencere bloğu teklifteki gibi **yığılı**: çizim üstte (teklifteki genişlikte, `win-stack` deseni), tablo altta **tam genişlik**. Bugün `priced` (yalnız teklif) koşuluna bağlı olan `win-stack` imalat föyüne de uygulanır.
- İmalat föyü tablosunun sütunları (`cols-prod`) tam genişliğe göre dengelenir: Tür · Kumaş · Ölçü · Miktar (+ varsa mevcut sütunlar); kumaş/model sütunu en geniş, metin sarmadan okunur. Satır içeriği ve sırası aynen.
- Sayfa bölünmesi: pencere bloğu (çizim + tablo) mevcut `break-inside: avoid` kuralıyla bölünmez; tablo bir sayfadan uzunsa mevcut davranış korunur.

## 2. İki küçük düzeltme (BI'dan kalan)
- Föy üstündeki tekrar: küçük üst etiket "İŞ" ile altındaki "İş #8 · tarih" satırı aynı bilgi. Üst etiket kalkar (ya da teklifteki karşılığı neyse ona uyar); "İş #N · tarih" kalır.
- İmalat föyünde **"SİPARİŞ NOTU" → "İŞ NOTU"**, **"SİPARİŞE DAHİL DEĞİL" → "İŞE DAHİL DEĞİL"**. Teklifte ve sözleşmede "SİPARİŞ…" aynen kalır (başlık `doc.kind`'a göre seçilir).

## 3. Testler
- İmalat föyü HTML snapshot'ı güncellenir; teklif ve sözleşme snapshot'ları DEĞİŞMEZ (değişirse dur, raporla).
- İmalat föyü HTML'inde "SİPARİŞ NOTU" ve "SİPARİŞE DAHİL DEĞİL" geçmediğini, teklif HTML'inde geçtiğini doğrulayan test.

Kurallar: push yok, migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. mobile tsc + jest, panel build + lint; `panel/src/auto-imports.d.ts` geri alınır. Commit: `Teslim BJ: imalat foyu cizim ustte tablo altta`. Rapor: commit, değişen dosyalar, sütun oranları, test sayısı, contract dışı gözlemler.

## Kabul (PM, emülatör release APK + panel, D7g Test #8)
1. İmalat föyü (tablet PDF + panel önizleme): çizim üstte, tablo altta tam genişlik; kumaş adları sarmadan.
2. Üstte tek "İş #8 · tarih"; not/dahil değil başlıkları "İş…".
3. Müşteri Teklifi aynen.
