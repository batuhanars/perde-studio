# Panele hangi cihazdan giriliyor — 2026-12-28 (sahibi onayladı)

Yönetici, bir firmanın web paneline telefondan mı bilgisayardan mı ve hangi tarayıcıyla girdiğini görür. Kaynak, Supabase'in zaten tuttuğu açık oturumlar (`auth.sessions.user_agent`). **Panel yeni bilgi toplamaz ve göndermez.** Tablet uygulaması değişmez.

## 1. Sunucu (yalnız ekleme, tek migration)

- `app.parse_user_agent(text)` → `device`, `browser`. Yalnız sabit kodlar döner, ham metin hiçbir RPC'den çıkmaz.
  - `device`: `iphone`, `ipad`, `android_phone`, `android_tablet`, `windows`, `mac`, `other`
  - `browser`: `chrome`, `safari`, `edge`, `opera`, `samsung`, `firefox`, `instagram`, `facebook`, `google_app`, `other`
  - Sıra önemli: Instagram/Facebook, `GSA/`, `Edg/`, `OPR/`, `SamsungBrowser/`, `CriOS/` ve `FxiOS/` ayrımı, genel Chrome ve Safari'den **önce** yapılır.
- `public.admin_company_web_devices(p_company uuid)` → `member_id`, `member_name`, `device`, `browser`, `last_seen_at`. Aynı kişi + cihaz + tarayıcı tek satır, en yenisi üstte.
- `public.admin_web_device_summary()` → `device`, `people`. Son 30 gün, farklı kişi sayısı. Test firmaları, silinmiş firmalar ve sistem yöneticileri sayılmaz.
- Ortak kurallar:
  - Tablet uygulamasının oturumları (`okhttp`) ve tarayıcı bilgisi boş oturumlar dışarıda kalır.
  - Son kullanım = `greatest(created_at, refreshed_at at time zone 'utc')`.
  - İki RPC de `app.require_system_admin()` ile başlar (ikinci adım kuralı kendiliğinden geçerli), `search_path = ''`, `anon` çağıramaz.
  - IP adresi okunmaz, dönmez.

## 2. Panel

- **Firma sayfası, Cihazlar:** bugünkü tablonun başlığı "Tablet uygulaması" olur; altına "Web panel" tablosu gelir: Kullanıcı · Cihaz · Tarayıcı · Son kullanım. Altında not: "Yalnız açık oturumlar görünür. Çıkış yapılınca satır kalkar."
- Boş hâl: "Açık web oturumu yok."
- **Genel Bakış:** "Panele nereden giriliyor" kartı: Telefon / Bilgisayar / Tablet, kişi sayısıyla, "Son 30 gün, açık oturumlar". Bir kişi iki cihaz kullanıyorsa ikisinde de sayılır; yüzde yazılmaz, notu kartta durur.
- Adlar: `mac` → "Mac veya iPad" (iPad kendini Mac olarak tanıtır), özette Bilgisayar'da sayılır. `instagram` → "Instagram içinden". `other` → "Diğer"; özette ayrı satır, yalnız sıfırdan büyükse.
- Yeni uç henüz yoksa ya da hata verirse yalnız o bölüm hata gösterir, sayfanın kalanı çalışır.

**Ek (2026-12-28, sahibi):** Genel Bakış kartı tablet uygulamasını da kapsar. Başlık "Nereden giriliyor", ilk sütun "Tablet uygulaması" (`admin_app_people()`, kaynak `client_devices`, 1.0.21 ve sonrası), web tableti "Tablet (tarayıcıdan)".

## 3. Hukuki metin (sahibinin onayına)

**Gizlilik politikası §5'e yeni madde:**

> **Tarayıcı bilgisi:** Panele girdiğinizde tarayıcınızın kendiliğinden bildirdiği tarayıcı ve cihaz türü (örneğin "iPhone, Safari") açık oturumunuzla birlikte tutulur. Amaç, Paneli kullanılan cihazlara uygun geliştirmek ve destek vermektir. Bunu yalnız sistem yöneticisi görür; çıkış yaptığınızda ya da hesabınız silindiğinde silinir.

**KVKK metni:** toplanan veri zaten yazıyor ("tarayıcı ve cihaz bilgisi"). İki küçük ek:

- Teknik kayıtların amacı: "...güncelleme kararları almak" → "...güncelleme kararları almak **ve Paneli kullanılan cihazlara uygun geliştirmek**".
- Saklama: "**Web paneline ait tarayıcı bilgisi, oturum kapatılınca silinir.**"

`landing/site.config.mjs` içindeki `tarih` ve `tarihGizlilik` yayın gününe çekilir. `tarih` Kullanım Koşulları'nda da görünür; oradaki metin değişmediği için KVKK'ya ayrı tarih alanı açılır.

## 4. Kapsam dışı

Panel açılışlarının geçmişini tutmak, simgeden mi açıldığını kaydetmek, IP adresi ya da konum, cihaz modeli, perdecinin kendi oturumlarını görmesi, tablet uygulamasında değişiklik.

## 5. Doğrulama

- pgTAP: her cihaz ve tarayıcı için örnek metin; boş ve bozuk metin; tablet oturumu dışarıda; tekilleştirme; test firması ve yönetici özette yok; yetkisiz ve ikinci adımı geçmemiş yönetici reddedilir.
- Panel: tip denetimi, derleme, mock ile iki ekran (dolu, boş; açık ve koyu tema; dar ekran). Panelde birim test düzeneği yok; ayrım kuralları sunucuda, pgTAP ile sınanır.
- Çıkışta oturum satırının gerçekten silindiği canlıda deneme hesabıyla görülür; §3'teki "silinir" cümlesi buna dayanır, **metin bundan sonra yayınlanır**.
- Sıra: hukuki metin → migration (canlıya kurulum sahibinin onayıyla) → panel.
