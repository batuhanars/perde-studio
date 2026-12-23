# Ürün Takibi (panel + tablet)

**Durum:** DEVREDİLDİ 2026-12-23 (sahibi onayı).
**Amaç:** "Hangi firmadan ne bekliyorum?" Bütün işlerin mağazaya gelmemiş ürünleri tek listede, markaya göre. Stok takibi DEĞİL (sahibi iptal etti).
**Sınır:** iş bazlı durum yönetimi (Özet'teki çipler, şerit, Sipariş Föyü) aynen kalır. `sync_push`, `sync_pull`, sürüm kapısı (30) değişmez; yayındaki tablet çalışmaya devam eder. Dev canlıya bağlanmaz.

## 1. Sunucu (migration `20261229000000_supply_dates.sql`, pgTAP)
- `product_layers`, `layer_addons`, `order_items` tablolarına `supply_ordered_at timestamptz null`.
- Tek tetik fonksiyonu, üç tabloda `before insert or update`: durum `not_ordered` → `null`; `not_ordered`dan başka bir duruma geçince (ya da öyle doğunca) `now()`; diğer geçişlerde ve durum değişmeyince eski değer korunur. **İstemcinin gönderdiği değer her zaman yok sayılır.**
- Eski kayıtlar `null` kalır (tarih uydurulmaz). Migration hiçbir satırı güncellemez.
- pgTAP: bütün geçişler, istemci değeri, eski tabletin bu sütunu göndermeden yazması, `sync_pull`da sütunun gelmesi, silinen satır. Mevcut pgTAP aynen geçer.

## 2. Ortak kod
- Katman, ek kalem ve aksesuar tipine `supplyOrderedAt: string | null`. Yalnız sunucudan okunur; push yüküne girmez, fark sayılmaz, geri al/ileri al onu değiştirmez.
- Tablet SQLite v31 (yalnız `ADD COLUMN`), `CLOUD_SCHEMA_VERSION` 31. v30 yedeği yüklenir.
- `shared/domain/supplyTracking.ts` (saf, tek geçiş, testli): işler + müşteriler + katalog + markalar + bugün → gruplar.
  - **Giren işler:** silinmemiş, arşivlenmemiş, iptal olmayan; müşterisi arşivde olmayan.
  - **Giren satırlar:** dahil katmanlar, onların ek kalemleri, aksesuarlar; durumu `in_shop` olmayan. Tamamlanan işte hepsi. Açık işte yalnız siparişi verilmiş olanlar (`ordered`, `in_production`); açık işlerdeki `not_ordered` satırlar ayrıca sayılır ve "Açık işleri de göster" ile listeye girer.
  - **Gruplar:** marka (kural `supplierSheet` ile aynı, kod paylaşılır), ada göre Türkçe sıralı; sonda "Ürünü seçilmemiş", en sonda "Ek parça ve aksesuar".
  - **Satır:** müşteri, iş numarası, yer, ürün tipi, model, renk, ölçü, miktar, durum, teslim tarihi, kaç gündür bekliyor. Fiyat yok.
  - **Tür farkı kalemi** (`source: 'variant'`) ayrı bir ürün değil fiyat farkıdır: ana katmanı listedeyken satır olmaz, sayılmaz ve takipten yapılan işaretlemede (tekli, toplu, Geri Al) ana katmanla birlikte aynı duruma geçer. Ana katman mağazadayken kendisi değilse satır olarak görünür (Özet ve bildirim onu saydığı için gizli kalmasın). Açık işte ana katman gizliyse o da gizlidir ve ayrıca sayılmaz. Özet'teki sayım değişmez.
  - **Gün:** İstanbul takvim günü farkı; "bugün", "3 gündür". `not_ordered`da ya da tarih yoksa boş.
  - **Teslim uyarısı:** teslim tarihi geçmiş → "Teslim günü geçti"; bugünden itibaren firmanın hatırlatma günü içinde → "Teslime N gün" / "Teslim yarın" / "Teslim bugün". Başka gecikme kuralı YOK (gün eşiği uydurma). Hatırlatma günü ayarı boşsa yalnız "Teslim günü geçti" çıkar.
  - **Sıra (grup içi):** teslim tarihi yakından uzağa (boşlar sonda), sonra iş numarası, sonra işteki sıra.

## 3. Panel `/supply`, "Ürün Takibi"
- Menüde Kayıtlar grubunda, Müşteriler'in altında.
- Üstte: toplam bekleyen, durum çipleri sayılarıyla (**Bekleyen** hepsi · Sipariş edilmedi · Sipariş verildi · İmalatta), marka seçimi, arama (müşteri, iş no, model, renk; `foldTurkish`), "Yalnız teslimi yaklaşan ve geçen" anahtarı. Süzgeçler adres çubuğunda durur.
- Açık işlerde sipariş edilmemiş satır varsa tek satır bilgi: "Açık işlerde henüz sipariş edilmemiş N ürün var" + Göster/Gizle.
- Marka başına kart: ad, bekleyen sayısı, tedarikçi telefonu (varsa), "tümünü seç"; altında satırlar. Müşteri adı işin Özet sekmesine götürür. Dar ekranda satır karta döner, taşma yok.
- **Toplu işaretleme:** satır kutucukları; seçim varken altta sabit çubuk: "N ürün seçildi" · Sipariş Verildi · İmalatta · **Mağazada** · Vazgeç. Süzgeç değişince görünmeyen satır seçili kalmaz.
  - Yazım mevcut kurallarla: açık iş düzenleme tutuşu ister, tamamlanan istemez, iptal yazılmaz. Tutuşu başkasında olan iş atlanır, diğerleri yazılır; atlananlar adıyla söylenir ("#24 Ayşe Yılmaz işi başka yerde düzenleniyor, 2 ürün değişmedi") ve seçili kalır. Tutuşlar her durumda bırakılır. Tek istekte gönderilir (iş başına ayrı push yok).
  - Başarıdan sonra "N ürün Mağazada yapıldı" + **Geri Al** (eski durumlarına döner; arada başkasının değiştirdiği satıra dokunmaz).
- Satırdaki durum çipi tek tek de değiştirir (mevcut `SupplyStatusMenu` davranışı).
- Yazdırma: süzülmüş liste, markaya göre, mevcut yazdırma sayfası kalıbıyla; fiyat ve telefon yok. "Ürün Takibi · GG.AA.YYYY".
- Salt okunur hesapta liste ve yazdırma açık, işaretleme kapalı. Boş durum: "Bekleyen ürün yok."
- Ana sayfadaki mevcut kartlar değişmez.

## 4. Tablet, "Ürün Takibi" (sade)
- Sol menüde Müşteriler'in altında, çevrimdışı çalışır.
- Markaya göre liste, durum çipleri, kaç gündür, teslim uyarısı, toplu işaretleme (aynı üç durum) + Geri Al. Arama, marka seçimi, yazdırma ve "açık işleri göster" YOK (sayı bilgisi görünür).
- Müşteri adına dokununca işin Özet'i açılır. Kilitli işte de işaretlenir; tutuşu başkasında olan iş atlanır ve söylenir. Salt okunur hesapta işaretleme yok.
- Büyük dokunma hedefi (`TOUCH`), `FlatList`, esnek yerleşim. 36 pencereli 50 işte akıcı.

## 5. Kapsam dışı
Stok, tedarikçiye toplu sipariş föyü (birden çok işten), beklenen geliş tarihi, bildirim, Excel.

## 6. Adımlar (ayrı commit, push yok)
- **UT1** §1 + §2. pgTAP, mobile tsc + jest, vue-tsc. **Bitince dur, rapor ver.**
- **UT2** §3. vue-tsc + lint + build; 360/768/1280, açık + koyu; 1000 bekleyen satırla hız.
- **UT3** §4. mobile tsc + jest tamamı.

## 7. PM kabul
Migration denetimi, canlıda geri alınan deneme, **sahibinin onayıyla** kurulum; panelde gerçek işte işaretle → tablette görünür, tablette işaretle → panelde gün başlar; yayındaki 1.0.22 ile kayıt; emülatörde ekran + v30→v31 geçişi; push; AAB 1.0.23 / kod 24.
