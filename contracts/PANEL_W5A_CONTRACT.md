# Web Panel W5a: Hesap Silme Talebi — Contract

**Tarih:** 2026-12-06 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK (sahibi kararları onaylı, vault faz2 §9.8; devret bekleniyor).
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.8. Önceki turlar: `PANEL_W4_CONTRACT.md`, `PANEL_W4C_CONTRACT.md`. Bulut şeması kuralı: **yalnız ekleme** (CLAUDE.md). Play üretim şartı: hesap silme için uygulama içi ya da web yolu + herkese açık bir adres.

Dev push etmez, uzağa uygulamaz. Contract dışı gerekirse dur, PM'e dön.

---

## 1. Akış
1. **Firma sahibi** (`role = owner`), web panelde Hesabım sayfasının altında **Hesabı Sil** bölümünü görür. Çalışanlar bu bölümü görmez.
   - Açıklama: "Hesabınızı silerseniz 30 gün sonra firmanıza ait bütün müşteri, sipariş, ölçü ve ayarlar kalıcı olarak silinir; tablet ve web panel girişleri kapanır. Bu süre içinde vazgeçebilirsiniz. Ödeme kayıtları yasal yükümlülük nedeniyle saklanır."
   - **Hesabımı Sil** düğmesi bir diyalog açar. Diyalogda firma adını aynen yazmak gerekir, yazılana kadar onay düğmesi pasiftir.
2. Talep açıkken Hesabım'da `warning` kart görünür: "Hesap silme talebiniz alındı. {tarih} tarihinden sonra hesabınız silinecek." Yanında **Vazgeç** düğmesi bulunur (onaylı diyalogla).
   - Ana sayfanın üstünde de aynı şerit çıkar.
   - Talep sürerken panel ve tablet normal çalışır.
3. **Sistem yöneticisi:** Yönetim grubunda **Silme Talepleri** (`/admin/deletions`) sayfası.
   - Sütunlar: firma, sahip, talep tarihi, silinebileceği tarih, durum.
   - **Sil** düğmesi yalnız 30 gün dolduktan sonra etkin olur. Onay için firma adını yazmak gerekir.
   - Bekleyen talep sayısı menüde rozetle görünür.
   - Firma detayında da talep durumu gösterilir.
4. Yeni talep, saatlik e-posta işinin yönetici özetine eklenir. Özet şunları içerir: "Yeni hesap silme talebi: {firma}" ve silinebilir hale gelen talepler.
5. **Herkese açık sayfa:** tanıtım sitesinde `/account-deletion` (İngilizce adres, Türkçe içerik).
   - Başlık: "Hesap Silme"
   - Metin: "Perde Studio hesabınızı web panelde Hesabım → Hesabı Sil bölümünden silebilirsiniz. Girişi yapamıyorsanız hesabınıza kayıtlı e-posta adresinden iletisim@perdestudio.com.tr adresine 'Hesap silme talebi' konulu bir e-posta gönderin. Talepler 30 gün içinde işlenir. Silinen veriler: müşteriler, siparişler, ölçüler, katalog, ayarlar ve giriş hesapları. Saklanan veriler: ödeme kayıtları, yasal saklama süresi boyunca."
   - Site alt bilgisinde bu sayfaya bağlantı bulunur.

## 2. Sunucu (tek yeni migration, yalnız ekleme)
1. **`public.account_deletion_requests`**
   - Sütunlar: `id`, `company_id`, `requested_by` → members, `requested_at`, `delete_after date` (talep günü + 30, İstanbul), `status` (`pending` | `cancelled` | `completed`), `cancelled_at`, `completed_at`, `completed_by`.
   - Firma başına tek `pending` olur (kısmi tekil indeks).
   - RLS: üye kendi firmasının satırlarını okur, doğrudan yazma yok.
2. **`companies.deleted_at timestamptz`** (null olabilir) ve **`companies.deleted_name text`**: silme anındaki firma adı, ödeme kayıtları için saklanır.
3. **RPC'ler** (`security definer`, `search_path = ''`, anlamlı hata kodları):
   - `request_account_deletion()`: yalnız aktif owner çağırabilir. Bekleyen talep varsa hata.
   - `cancel_account_deletion()`: yalnız owner, yalnız `pending` talep için.
   - `admin_deletion_requests(p_status)`: yönetici listesi.
   - `admin_complete_deletion(p_id)`: yönetici çağırır. `pending` ve `delete_after <= bugün` olmalı. Tek işlemde şunları yapar:
     - Firmanın bütün veri tablolarındaki satırları siler.
     - `company_settings`, `consents`, `members` satırlarını ve üyelerin `auth.users` satırlarını siler.
     - `companies` satırını **silmez**: `deleted_at` ve `deleted_name` yazılır, `subscription_ends_on` değişmez.
     - `payment_notices` ve `subscription_changes` **kalır**.
     - Talep `completed` olur.
     - Silme sırası FK'lara uyar. Bu turda FK'larda cascade yok, ekleme de yapılmaz.
4. Silinmiş firma (`deleted_at` dolu):
   - `admin_companies` varsayılan listede görünmez. "Silinenler" filtresiyle ad ve tarih görünür.
   - `due_reminders` ona e-posta üretmez.
5. **Testler:**
   - owner olmayanın talep açamaması
   - tek bekleyen talep
   - vazgeçme
   - 30 gün dolmadan silme reddi
   - silmeden sonra firma verisinin, üyelerin ve auth kullanıcısının yok olması
   - ödeme kayıtlarının kalması, `deleted_name` dolu olması
   - başka firmanın talebini görememe
   - yönetici olmayanın `admin_*` reddi

## 3. Panel
- `api.ts` + mock'lar (talep yok, talep var, silinmiş).
- Hesabım bölümü, Ana sayfa şeridi, `/admin/deletions`, nav rozeti, firma detayında durum.
- Metinler `tr.json`'da. Yeni ekranlar mevcut bileşenlerle yapılır, yeni tasarım yok.

## 4. Tanıtım sitesi
- `landing/app/pages/account-deletion.vue`: mevcut yasal sayfaların düzeniyle, §1.5 metni.
- Alt bilgiye bağlantı eklenir.
- Mevcut Türkçe adreslere (`/gizlilik` …) bu turda dokunulmaz, onlar ayrı site turunda.

## 5. Doğrulama (dev)
1. Build ve lint (panel + landing) temiz, `test db` geçer, `db reset` ile sıfırdan uygulanır.
2. Mock ekran görüntüleri: 360 ve 1440 genişlikte Hesabım (talep yok, talep var), yönetici Silme Talepleri, `/account-deletion` sayfası.
3. Yerel uçtan uca:
   - Talep aç → şerit → Vazgeç → yeniden aç.
   - `delete_after` elle geçmiş tarihe çekilir → yönetici siler.
   - Sorgularla gösterilir: veri satırları 0, `auth.users` satırı yok, `payment_notices` duruyor, `deleted_name` dolu.
   - Silinen hesapla giriş denenir → başarısız.
4. E-posta işi kuru çalışmada yeni talep özeti görünür.

## 6. Kapsam dışı
- Tabletten silme talebi (kayıt tablette olmadığı için Play bunu şart koşmuyor; web yolu + herkese açık sayfa yeterli).
- Otomatik silme işi (sahibi onaylar).
- Çalışan hesabını tek başına silme (Aşama 2, çalışanlar modülü).

## 7. Alt görevler
- **W5a-1:** migration + testler.
- **W5a-2:** panel + e-posta özeti.
- **W5a-3:** tanıtım sitesi sayfası.

## 8. PM doğrulaması
- Uzakta kuru çalıştırma, sahibinin onayıyla `db push`, izinlerin salt okunur denetimi.
- Canlıda test firmasıyla talep aç ve vazgeç.
- Sahibinin adımı: Play Console → Veri güvenliği → hesap silme URL'si `https://perdestudio.com.tr/account-deletion`. Bu adım üretime geçerken yapılır.
