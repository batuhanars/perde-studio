# Web Panel W1d: Görünüm (marka renkleri, uyarılar, üst çubuk, menü grupları) — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-05, sahibi: "önerilerin mantıklı, devret"). W3'ten önce yapılır: kayıt ekranları yeni renkler ve yeni uyarı bileşeniyle yazılsın.
**Kaynak:** sahibinin W2 canlı denemesindeki notları (2026-12-05); `contracts/PANEL_W1_CONTRACT.md`, `PANEL_W2_CONTRACT.md`. Tablet renkleri: `mobile/tailwind.config.js` ve `mobile/src/screens/shell/AppRail.tsx`.

Dev push etmez, Supabase'e yazmaz. Yeni tasarım turu değil (kural 8): template'in düzeni kalır, renkler ve birkaç ortak parça değişir. Contract dışına çıkmak gerekirse dur, PM'e dön.

---

## 1. Yapılacak

### 1.1 Marka renkleri (tek tema dosyası)
- Değerler **yalnız** tablet dosyalarından alınır, göz kararı yok. Hepsi `panel/src/style.css` tema değişkenlerinde durur, ekranlara sabit renk yazılmaz. Sahibi ileride template'i yenileyecek, renk tek yerden değişmeli.
- **Açık tema:**
  - **Sol menü (sidebar):** tabletin rayı gibi koyu lacivert.
    - Zemin `primary.dark` `#11243B`.
    - Etkin öğe zemini `primary` `#16304E`.
    - Yazı ve ikon beyaz. Etkin olmayan öğe tabletteki soluk beyaz tonunda (`AppRail.tsx` `RAIL_WHITE` değerleri).
    - Logo: koyu zeminde W1'deki gibi `brightness-0 invert` beyaz yazı + rozet.
  - **Sayfa zemini:** `surface` `#F8FAFA`. **Kart ve alternatif yüzey:** `surface.alt` `#F1F4F4` ve `surface.raised` `#F6F8F8`.
  - **Kenarlık:** `line` `#D6DCDE`. **Metin:** `text` `#14201F`, ikincil `#3A4C4D`, soluk `#6C7B7D`.
  - **Birincil düğme:** `primary` `#16304E`, üstüne gelince `primary.dark`. **Odak halkası:** `primary.border` `#C5CBD3`.
- **Koyu tema:** template'in koyu teması kalır. Yalnız birincil vurgu ve sol menü lacivert ailesinden alınır. Yeni koyu tema tasarlanmaz.
- **Giriş, Parolamı Unuttum ve Yeni Parola ekranları** (`AuthShell`): sol marka alanı zaten lacivert, sağ form alanı `surface` zeminine geçer. Odak halkaları ve bağlantı renkleri lacivert olur.

### 1.2 Uyarı bileşeni (`components/shared/` altında tek bileşen)
- Dört tür vardır:
  - `success`: yeşil
  - `info`: lacivert, `primary.light` `#ECEEF1` zemin + `primary` yazı
  - `warning`: tabletin kehribar seti, `eksik.bg` `#FDF0DA` zemin + `eksik.border` `#E79B23` kenar + `eksik.dark` `#8A5606` yazı
  - `error`: template'in yıkıcı (destructive) rengi
  - Yeşilin tablette karşılığı yok. Dev template'in yeşil tonunu kullanır ve değeri raporunda yazar.
- Her türde renkli zemin, sol kenar çizgisi, `lucide` ikonu ve isteğe bağlı başlık bulunur. Normal metinden ilk bakışta ayrılmalıdır. Sahibinin şikâyeti tam olarak "gri, normal yazıdan farkı yok" idi.
- Hata ve uyarılar `role="alert"`, başarı ve bilgiler `role="status"` taşır.
- Panelde bugünkü bütün mesajlar bu bileşene geçer:
  - Giriş hataları ve "Parolanız değişti" şeridi
  - Parolamı Unuttum başarı ve hata mesajları
  - Yeni Parola hataları ve "Bu bağlantı geçersiz"
  - Ana sayfadaki "Hesabınız aktif değil" şeridi (`warning`)

### 1.3 El imleci
- Bütün `button`, `[role=button]`, `a[href]`, `summary`, `label[for]`, seçim kutuları ve menü öğeleri üzerinde `cursor: pointer` olur. Devre dışı olanlarda `not-allowed` olur.
- Bu **tek bir genel CSS kuralıyla** (`@layer base`) yapılır, bileşen bileşen değil. Tailwind 4 düğmelerden varsayılan el imlecini kaldırdığı için sorun buradan çıkıyor.

### 1.4 Menü yapısı (`src/lib/nav.ts`)
- `navItems` düz listeden **gruplu** yapıya geçer: `{ titleKey, items: NavItem[] }[]`. `NavItem`'a `quickLink?: boolean` eklenir.
- Bugünkü içerik:
  - **Genel** → Ana Sayfa (`quickLink: true`)
  - **Hesap** → Hesabım
- **Sol menü:** grup başlıkları küçük, büyük harfli, soluk. Menü daraltılınca başlıklar gizlenir, ikonlar ve ipuçları (tooltip) kalır.
- Yeni modül eklemek = `nav.ts`'e bir satır. Sol menü ve üst çubuk bu listeden türer.

### 1.5 Üst çubuk (`AppHeader.vue`)
- **Solda:** bugünkü "Ana Sayfa" başlığı ve breadcrumb yerine **hızlı bağlantılar** gelir. Bunlar `nav.ts`'te `quickLink: true` olan öğelerdir, sırası listedekiyle aynıdır, etkin olan vurgulanır.
  - **1024 px ve altında** hızlı bağlantılar gizlenir, yerine bugünkü sayfa başlığı görünür. Sol menü aynı yerlere götürüyor.
  - Bugün tek bağlantı (Ana Sayfa) görünür. Bu beklenen durum.
- **Sağda:** tema düğmesi kalır. Yanına **profil menüsü** gelir:
  - Avatar: adın baş harfleri (Türkçe büyük harfle, `İ` doğru), lacivert zemin, beyaz yazı. Fotoğraf yok.
  - Tıklanınca açılan menüde sırasıyla:
    1. Ad, e-posta, firma adı (yalnız gösterim)
    2. ayırıcı
    3. **Hesabım**
    4. ayırıcı
    5. en altta **kırmızı "Çıkış Yap"**
  - Veriler W1'deki `account_status()` ve oturumdan gelir, yeni istek eklenmez.
  - Bugünkü çıkış düğmesi nerede duruyorsa kaldırılır, çıkış yalnız bu menüden yapılır.
  - Klavyeyle açılır ve kapanır (reka-ui menü bileşeni), Esc ile kapanır.
- Dil seçici yok (W1 kararı).

## 2. Kapsam dışı
- Yeni modüller, hızlı bağlantı içeriği (modüller geldikçe).
- Profil fotoğrafı, menüye Hesabım dışında öğe eklemek.
- Template'in genel görsel yenilemesi (sahibinin ileride yapacağı iş).
- Tablet tarafı.

## 3. Doğrulama (dev)
1. `npm run build`, lint, format ve `check:imports` temiz.
2. **Ekran görüntüleri:** 1440 ve 1024 genişlikte, açık ve koyu tema. Mock modunda:
   - Giriş (hata ile)
   - Giriş ("Parolanız değişti" şeridi ile)
   - Parolamı Unuttum (başarı ve `rate_limited`)
   - Yeni Parola (`link_expired`)
   - Ana sayfa (aktif ve pasif hesap)
   - Profil menüsü açık
   - Sol menü açık ve daraltılmış
3. **Renk denetimi:** hesaplanan stillerden (`getComputedStyle`) ölçülen sol menü zemini, etkin öğe, sayfa zemini ve dört uyarı türünün zemin ve yazı renkleri raporda listelenir. Değerler §1.1–1.2 ile karşılaştırılır.
4. **Kontrast:** uyarı yazısı ile zemini ve sol menü yazısı ile zemini en az 4.5:1 olmalı. Hesaplanan oranlar raporda yer alır.
5. **İmleç:** düğme, bağlantı, menü öğesi ve göster/gizle ikonunda `getComputedStyle(...).cursor === 'pointer'`, devre dışı düğmede `not-allowed`.
6. **Yatay taşma:** 768, 1024 ve 1440 genişlikte `scrollWidth` taşmıyor. Hızlı bağlantılar 1024 ve altında gizli, 1440'ta görünür.
7. **Profil menüsü:** klavyeyle (Tab ve Enter ile) açılır, Esc ile kapanır. Çıkış Yap çıkış yapar ve `/login`'e döner.

## 4. Alt görevler
- **W1d-1:** tema değişkenleri + genel imleç kuralı + uyarı bileşeni ve mesajların ona geçmesi, commit.
- **W1d-2:** gruplu `nav.ts` + sol menü + üst çubuk hızlı bağlantılar + profil menüsü, commit.

## 5. PM doğrulaması
Canlıda (push sonrası) sahibiyle birlikte: giriş, Parolamı Unuttum, ana sayfa, profil menüsü ve çıkış; açık ve koyu tema. Sahibinin gözünde "tablet hissi" var mı?

## 6. Sonuç (2026-12-05, PM)
- Commit'ler: W1d-1 129c24b · W1d-2 f7ecf1b. Push edildi, canlıda.
- Dev §3: renkler hesaplanan stilde contract'la birebir; kontrast uyarılarda 5.46–11.53, sol menü soluk yazı 6.46; imleç pointer/not-allowed; taşma yok; hızlı bağlantılar 1025+ görünür, 1024 ve altı gizli; profil menüsü klavyeyle çalışır.
- Başarı yeşili (dev seçti, PM kabul): açık zemin #e8f5ee / yazı #14532d / kenar #2f8f5b; koyu #12301f / #a7e3bf / #3fae72.
- Kabul edilen sapmalar: `disabled:pointer-events-none` kaldırıldı (not-allowed görünsün diye), odak halkası tam opaklık + `border-primary`, yeni değişkenler `--primary-hover`, `--sidebar-muted`, `--alert-*`.
- Açık: §5 sahibinin canlı bakışı.
