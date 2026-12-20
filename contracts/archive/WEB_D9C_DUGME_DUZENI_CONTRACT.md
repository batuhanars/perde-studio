# Web D9c — müşteri detayında işlem düğmeleri + Müşteriler listesinde kart menüsü

**Durum:** BİTTİ (2026-12-20). `79a29cb` + karanlık tema düzeltmesi `cc69dde`. PM doğrulaması (canlı panel, sahibinin firması): detayda [Ara][Konum] · [Düzenle][Arşivle][Sil], Sil iki temada kırmızı çerçeveli (karanlıkta ilk sürümde görünmüyordu, `dark:border-destructive` ile düzeldi); 1024 px (sayfa yakınlaştırmasıyla) taşma yok. Geçici "D9c Test" müşterisi: listeden ⋮ Arşivle → DB `archived_at` dolu, Arşiv kartından Arşivden Çıkar → listeye döndü, listeden ⋮ Sil → `deleted`, kişisel alanlar boş. Panel build + lint temiz; shared değişmedi.
**Önce:** `archive/WEB_D9_KAYIT_ISLEMLERI_CONTRACT.md` (kurallar, metinler, tutuş denetimi, iki adımlı müşteri yazımı orada; bu tur yalnız yerleşim).

## 1. Neden

Müşteri detayının üst kartında ⋮ menü Düzenle ile Ara arasında kalıyor, hiyerarşi bozuk. Alan geniş: Arşivle ve Sil ayrı düğme olur. Müşteriler listesinde kartta menü yok; detaya girmeden arşivleme/silme istenince kart menüsü kullanılır.

## 2. Kapsam

### 2a. Müşteri detayı (`panel/src/views/records/CustomerDetailView.vue`, üst kart)

Düğme sırası ve gruplama:

```
[Ara] [Konum]            ······            [Düzenle] [Arşivle] [Sil]
```

- Sol grup: Ara, Konum (bugünkü koşullarıyla: telefon/adres yoksa görünmez).
- Sağ grup, kartın en sağında: Düzenle (bugünkü koşulu: arşivli değilse), Arşivle, Sil.
- Arşivli müşteride sağ grup: `[Arşivden Çıkar] [Sil]`.
- **Sil en sonda**, kırmızı çerçeveli (outline + destructive metin rengi; projede `destructive` varyantı/sınıfı ne ise o, yeni renk uydurma). Arşivle / Arşivden Çıkar `outline`.
- Arşivle, Arşivden Çıkar, Sil yalnız `canWrite` (yönetici, `useOwnerWrite`) iken görünür; Düzenle'nin bugünkü görünürlük kuralı değişmez.
- `actions.busy` iken üç işlem düğmesi `disabled`.
- Düğmeler bugünkü işleyicileri çağırır (`archiveCustomer`, `actions.unarchiveCustomer`, `deleteCustomer`); onay, tutuş denetimi, metinler aynen.
- Simgeler lucide'den (ör. `Archive`, `ArchiveRestore`, `Trash2`), mevcut düğmelerle aynı boyut.
- Bu kartta ⋮ menü kalkar. **Sipariş tablosu satırlarındaki ⋮ menü kalır**, değişmez.
- Dar ekranda (1024 px ve altı) gruplar alt satıra sarar (`flex-wrap`), taşma yok. Piksel sabiti yok.

### 2b. Müşteriler listesi kart menüsü (`CustomersView.vue` → `SearchResults` → `CustomerCardGrid`)

- Müşteriler ekranındaki müşteri kartlarına ⋮ menü: **Arşivle · Sil** (aktif müşteri). Arşiv ekranındaki kart menüsü (Arşivden Çıkar · Sil) aynen kalır.
- `CustomerCardGrid` içindeki sabit `archived` kaldırılır; menü kartın müşterisine göre `customer.archivedAt !== null` alır. `archive` emit'i eklenir, `SearchResults` → görünüm zincirinde iletilir.
- Görünür yalnız yönetici iken (`useOwnerWrite`), Arşiv ekranındaki gibi.
- İşleyiciler `useRecordActions`'ın müşteri arşivle / sil yollarını kullanır, detaydaki ile **aynı** onay metni, tutuş denetimi ve iki adımlı yazım (sipariş satırları önce, müşteri satırı yalnız hepsi kabul edilince). Müşterinin siparişleri listede zaten yüklü olanlardan alınır; gerekiyorsa detayın kullandığı sorgu/yardımcı yeniden kullanılır, yeni plan kodu yazılmaz.
- Menü tıklaması kart bağlantısına geçmez (bugünkü `@click.stop`).
- Kapsam dışı: Müşteriler aramasındaki **sipariş sonuç satırlarına** menü eklenmez (sahibi yalnız müşteri kartını istedi).

## 3. Değişmeyenler

- `shared/` kodu, sunucu, migration, tablet: dokunulmaz.
- Metinler `records.actions.*`; yeni metin gerekirse yalnız erişilebilirlik etiketi için, `tr.json`'a.

## 4. Doğrulama (dev)

- `panel`: `npm run build` + `npm run lint` temiz; kökte/mobile'da `npx jest` geçiyor (shared değişmediği için kırılmamalı).
- Elle deneme **yalnız mock modda** (`VITE_USE_MOCKS=true` komut satırında): detayda düğme sırası (aktif + arşivli müşteri), Sil kırmızı, ⋮ yok; listede kart menüsü Arşivle/Sil çalışıyor, onay geliyor, kart listeden kalkıyor; Arşiv ekranı menüsü bozulmadı; yönetici olmayan rolde düğme/menü yok; 1024 px'te taşma yok.
- Push yok. Commit: `feat: Web D9c ...`.

## 5. PM doğrulaması

Canlı panelde (sahibinin firması, test müşterisi) detay düğmeleri + listeden arşivle/sil, DB'de sonuç, tablete iniş.
