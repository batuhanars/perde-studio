# Dışa Aktar (panel) ve Yedek Al'ın sadeleşmesi (tablet)

**Durum:** DEVREDİLDİ 2026-12-24 (sahibi onayı).
**Amaç:** firma bütün verisini Excel olarak alabilsin; tablette "Yedek Al" yalnız gerçekten işe yaradığı anda görünsün.
**Sınır:** migration yok, `sync_push`/`sync_pull` değişmez, yeni bağımlılık yok. Dosya geri yüklenebilir bir yedek DEĞİLDİR, metinde öyle denmez. PDF dökümü yok (belgeler zaten var). Dev canlıya bağlanmaz, push etmez.

## DA1. Panel: "Verilerimi Dışa Aktar" (ayrı commit)
- **Yer:** Hesabım'da yeni kart, Bildirim tercihleri ile Hesap silme arasında (`/account#export`). Başlık "Verilerimi dışa aktar", tek cümle açıklama, "Excel İndir" düğmesi. Firması olmayan sistem yöneticisinde yok. **Salt okunur firmada çalışır.**
- **Veri:** `useCompanyData` (`PersistedState`); yeni sorgu yok. Tıklanınca taze çekilir, çekme düşerse dosya üretilmez ve hata gösterilir (eksik dosya tam sanılmasın).
- **Üretim:** `shared/documents/companyExport.ts` saf ve testli (`accountingExport` deseni, para/tarih hücreleri gerçek sayı ve tarih, Türkçe başlık, sabit ilk satır). `write-excel-file` yalnız düğmeye basınca yüklenir. Metin hücreleri metin kalır: `=`, `+`, `-`, `@` ile başlayan ad ya da not formül olmaz.
- **Sayfalar:**
  1. Müşteriler: ad, telefon, adres, not, iş sayısı, kayıt tarihi (varsa), arşivde mi.
  2. İşler: no, müşteri, iş adı, iş tarihi, teslim, durum, tamamlanma, genel toplam, ödenen, kalan, model no, not, arşivde mi.
  3. Ürünler: iş no, müşteri, oda, pencere, tür, marka, model, renk, en, boy, miktar, birim, birim fiyat, tutar, sipariş durumu, dahil mi, not. Ek kalem ve aksesuarlar da satırdır.
  4. Ödemeler: iş no, müşteri, tarih, tür, tutar.
  5. Katalog: bölüm, marka, model, renk, birim, birim fiyat, güncelleme, arşivde mi.
- **Hesap uydurulmaz:** bütün tutarlar ve durumlar Özet/Muhasebe'nin kullandığı ortak fonksiyonlardan gelir. Boş ölçü/fiyat **boş hücre**, `0` değil. Silinmiş kayıt çıkmaz; arşivdekiler ve iptal işler çıkar, işaretlidir. Logo, imza, çizim, kullanıcı kimliği ve uuid yazılmaz.
- **Dosya adı:** `Firma Adı - Veriler - 2026-12-24.xlsx`, `accountingFileName` temizliğiyle.
- **Denetim:** birim test (boş ölçü, fiyatsız satır, iskonto, iptal, arşiv, formül görünümlü ad, toplam = Muhasebe toplamı); indirilen dosya açılıp hücreleri okunarak doğrulanır; boş firma; 360/1280 açık + koyu; büyük veri (300 iş) süresi ölçülür.

## DA2. Tablet: Yedek Al yalnız gerektiğinde (ayrı commit, AAB yok)
- **Senkron modunda** `SyncPanel`deki yedek bölümü yalnız buluta gitmemiş veri varken çizilir: bekleyen iş/müşteri/ayar sayısı > 0, `rejections` boş değil ya da `awaitingInitialUpload`. Kural tek saf fonksiyon, testli. Yanıp sönmesin: panel açıkken bölüm göründüyse kapanana kadar kalır; yedek akışı sürerken asla kalkmaz.
- Metin bu hâle uyar: "Bazı kayıtlar henüz buluta gitmedi. İstersen bir kopyasını dosyaya kaydedebilirsin." "Yedek almanın zamanı geldi" uyarısı ve son yedek tarihi senkron modunda yok.
- Senkron modu DIŞINDA (giriş yokken) yedek ekranları ve Geri Yükle aynen kalır. Yedek kodu ve dosya biçimi değişmez.
- **Denetim:** tsc, jest (tam), store testleri; emülatör PM'de.

Gizlilik metnindeki "Yedek Al" anlatımı (§8, §10) tablet sürümü çıkarken PM tarafından güncellenir.
