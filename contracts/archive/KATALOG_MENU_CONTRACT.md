# Katalog Satır Menüsü — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi isteği (2026-10-12): "Satıra tıklayınca güncelleme ekranı açılıyor, bilmeyen biri anlayamaz. 3 noktalı buton ekleyelim, Düzenle ve Sil olsun. Olması gereken tablolara uygulayalım."

Tek tur (M). Kapsam yalnız aşağıdaki madde.

## 1. Envanter (PM, 2026-10-12)

| Liste | ⋮ menüsü | Bu turda |
|---|---|---|
| Kumaş Kataloğu tablosu (`FabricTable.tsx`) | **yok**; düzenleme yalnız satıra dokununca, "Kataloğdan Kaldır" formun içinde | **eklenir** |
| Pile türleri (`PleatTypesCard.tsx`) | var (Düzenle / Kaldır) | örnek alınır, dokunulmaz |
| Sipariş tablosu, müşteri bilgi kartı, oda listesi | var | dokunulmaz |
| Müşteri listesi kartları | yok; dokunmak müşteriyi açar, düzenle/arşiv detayın ⋮'sunda | dokunulmaz (gezinme kartı, düzenleme satırı değil) |

## 2. Karar: KİLİTLİ

**M1. Kumaş tablosunun her satırının sonunda ⋮ düğmesi, menüde "Düzenle" ve "Kaldır".**
- Desen **Pile türleriyle aynı**: aynı `ActionMenu` bileşeni, aynı ⋮ ikon/dokunma alanı (`TOUCH` sabitleri), aynı `accessibilityLabel` biçimi (`"<marka> <model> seçenekleri"`), aynı onay davranışı. Yeni menü bileşeni yazılmaz.
- **Düzenle:** bugünkü düzenleme formunu açar (satıra dokunmakla aynı).
- **Kaldır** (`danger`, kırmızı): bugünkü "Kataloğdan Kaldır" ile **aynı eylem** (`archiveFabric`) ve aynı onay penceresi. Metin "Sil" DEĞİL "Kaldır": kayıt silinmez, arşive gider; eski siparişler kumaş adını göstermeye devam eder (F7, silme ≠ arşiv). Pile türlerindeki kelimeyle aynı.
- **Satıra dokunmak düzenlemeyi açmaya devam eder** (bugünkü davranış kalkmaz). ⋮ dokunuşu satır dokunuşunu tetiklemez.
- Formdaki "Kataloğdan Kaldır" düğmesi **kalır** (iki yoldan erişim; kaldırmak contract dışı).
- ⋮ için tablonun sağına dar bir sütun eklenir; başlık satırında o sütun boş kalır (hizalama bozulmasın). Sütun genişliği mevcut `COLUMNS` oran mantığıyla ya da `TOUCH` sabitiyle verilir; piksel sabiti yazılmaz (Kural 7). Diğer sütunların okunurluğu (uzun marka/model `numberOfLines={1}` ile kısalır) korunur.
- Onay penceresi metni ve arşiv mantığı tek yerde kalsın: form ile menü aynı fonksiyonu çağırır (kopya `Alert` yazılmaz).

## 3. Tur M
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (şu an 771). Saf yardımcı çıkarsa testi yazılır.
- Emülatör (Perde_Tablet, release APK; dev deneyebilirse): ⋮ → menü açılır, Düzenle formu açar, Kaldır onay sorar, onaylanınca kayıt listeden düşer; ⋮'ya dokunmak formu açmaz; satıra dokunmak formu açar.
- **Dev push etmez, tablete dokunmaz.**

## 4. PM cihaz doğrulaması (SM-X210)
Kaldırmadan kurulum; ⋮ → Düzenle / Kaldır (Vazgeç ile, kayıt silinmeden); başlık ve sütun hizası. Geçerse push, contract arşive.

## 5. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### M notları (dev, 2026-10-12)
- Onay tek yerde: `src/screens/catalog/confirmRemoveFabric.ts` (Alert + `archiveFabric`); form `onClose` geçirerek, menü doğrudan çağırır.
- Menü durumu `CatalogScreen`de (`menu` state, `ActionMenu`); `FabricTable` yalnız `onOpenMenu(fabric, anchor)` çağırır. Satır `FabricRow` bileşenine ayrıldı (satır başına ref gerekti).
- ⋮ sütunu `TOUCH.rowMin` genişliğinde sabit sütun (flex sütunlar kalanı paylaşır); başlıkta aynı genişlikte boş View.

### Sonuç (PM, 2026-10-12, `62b84b9`)
tsc temiz, jest 771/771. Onay tek yerde (`confirmRemoveFabric.ts`), form ve menü aynı fonksiyonu çağırıyor. Emülatör (dev): ⋮ satırı tetiklemiyor, Düzenle/Kaldır, onaylı kaldırma 16 → 15. SM-X210 (kaldırmadan kurulum, veri yerinde): ⋮ menüsü satırın altında açıldı, başlık ve sütunlar hizalı, "Kaldır" kırmızı; Düzenle → "Kumaşı Düzenle" formu; Kaldır → "Kumaş kataloğdan kaldırılsın mı?" → Vazgeç → 3 kumaş yerinde; satıra dokunmak formu açıyor. Geçti; push, arşiv.
