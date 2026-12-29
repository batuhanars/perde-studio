# Montaj ve Tamamlandı (MT)

**Durum:** DEVREDİLDİ 2026-12-29 (perdeci isteği, sahibi onayı).
**Amaç:** `locked_at` bugün üç iş birden yapıyor: içeriği kilitler, belgeleri açar, işi "Tamamlandı" sayıp rapora yazar. Bunlar ayrılır. İş, montajı yapılınca tamamlanır.
**Sınır:** yalnız ekleme. Sürüm kapısı (30) yükselmez, yayındaki 1.0.41/1.0.42 çalışmaya devam eder. Dev canlıya bağlanmaz, push etmez.

## 1. Veri
`orders` tablosuna üç sütun (bulut + SQLite v32, `CLOUD_SCHEMA_VERSION` 32):
- `installation_on date null`: montaj günü.
- `completed_at timestamptz null`: tamamlanma anı.
- `completion_kind text null`: `installed` | `delivered` (montajsız teslim). `completed_at` ile birlikte dolu ya da birlikte boş.

`sync_push`: yalnız gönderilen sütunu yazdığı doğrulanır; eski istemcinin göndermediği üç sütun DEĞİŞMEZ (pgTAP). Eski istemci tamamlanmış işi düzenlemeye açarsa (`locked_at` → null) sunucu `completed_at` ve `completion_kind`i boşaltır.

## 2. Durumlar (`shared/domain/order.ts`, tek kaynak)
Rozet, ilk tutan kazanır: İptal → **Tamamlandı** (`completedAt`) → **Onaylandı** (`lockedAt`, yeni ton `approved`) → Eksik ölçü var → Taslak / Ölçü alınıyor.
- `isOrderLocked` aynı kalır (içerik kilidi). Yeni `isOrderCompleted`. `isOrderOpen` = tamamlanmamış ve iptal değil; **bunu kullanan her yer tek tek incelenir**, düzenlenebilirlik soranlar kilide, "devam eden iş" soranlar tamamlanmaya bakar.
- Durum süzgeci ve grupları: Açık / Devam eden = Onaylandı dahil. Tamamlandı = `completedAt`. Yeni çip yok.
- Saf dönüşümler: `lockedOrder` aynı; `completedOrder(order, at, kind)` (kilitli değilse aynı anda kilitler), `reopenedCompletion(order)`, `installationSet(order, day | null)`. `unlockedOrder` tamamlanmayı da kaldırır.
- `delivery_date` (müşteriye söz) montaj günüyle DEĞİŞMEZ.

## 3. Metinler
"İşi Tamamla" → **"Siparişi Onayla"**; "Yine de Tamamla" → "Yine de Onayla"; telefon: "Siparişi Onayla ve Teklifi Gönder". Kilit şeridi: "Sipariş onaylandı · GG.AA.YYYY"; tamamlanınca "İş tamamlandı · GG.AA.YYYY" (montajsızda "Montajsız teslim edildi · …"). "Kilit" sözcüğü geçmez.

## 4. Belgeler
- `documentsAvailable` = iptal değil ve işte içerik var (`hasJobContent`). Teklif, İmalat Föyü ve tek işin Sipariş Föyü açık işte de alınır; tablet, telefon, panel, Sade görünüm.
- Eksik varsa önce uyarı: başlık "Eksikler var", gövde `orderWarningText`, "Vazgeç" / "Yine de Aç". Engellemez.
- Belge tarihi: kilitliyse kilit günü (bugünkü gibi), açıksa belgenin alındığı gün. `buildOrderDocument` saf kalır, bugün girdi olarak verilir.
- **Sözleşme ve imza kilit ister** (değişmez): imzadan sonra içerik oynamasın. Ürün Takibi'nden toplu Sipariş Geç de yalnız onaylanmış işte kalır; mesajı "Seçilen ürünlerin siparişi onaylanmamış".

## 5. Montaj bölümü (iş özeti: tablet, telefon, panel, Sade)
İptal ve arşivli işte ve salt okunur hesapta yazılamaz.
- **Bütün ürünler Mağazada** (`notInShopCount = 0`, `total > 0`), tarih yok: belirgin kart "Bütün ürünler mağazada. Montaj tarihi belirleyin." + **Montaj Tarihi Belirle**.
- **Ürünler tam değil**: aynı bölümde sade düğme "Montaj Tarihi Belirle" (elle açma).
- **Tarih var, gün gelmedi**: "Montaj: GG.AA.YYYY" + Değiştir.
- **Gün geldi ya da geçti**: "Montaj yapıldı mı?" + **Evet, Yapıldı** / **Hayır, Yapılmadı**.
  - Evet → `completed_at` şimdi, `installed`. Eksik ölçü/fiyat varsa önce §4'teki uyarının "Yine de Tamamla"lı hali.
  - Hayır → yeni tarih seçimi açılır; "Tarih Henüz Belli Değil" tarihi boşaltır. Seçmeden kapatılırsa hiçbir şey değişmez, soru durur.
- **İkincil eylemler:** "Montaj Yapıldı" (gün beklemeden) ve "Montajsız Teslim Edildi" (`delivered`), ikisi de onaylı.
- **Tamamlanmış işte** "Tamamlandıyı Geri Al" (onaylı): iş Onaylandı'ya döner, kilit ve sözleşme kalır, montaj tarihi kalır.
- Seçici bugünden öncesini kabul eder (geriye dönük kayıt), uyarmaz.
- Yalnız ilgili sütunlar gider; kilitli işte tutuş gerekmez. Açık işte tutuş kuralı bugünkü gibidir. Çevrimdışı çalışır.

## 6. Takvim, Bugün, bildirim
- Takvimde montaj günleri teslim gibi işten türer ("Montaj · Müşteri", dokununca iş). Elle girilen montaj randevuları aynen kalır.
- Bugün sayfası (tablet/telefon/panel/Sade, varsa): "Montaj yapıldı mı?" bekleyen işler en üstte, dokununca iş.
- Sunucu: yeni tür `installation_due`, montaj günü 09.00, iş tamamlanmadıysa. Başlık "{Müşteri}, montaj günü", gövde "Montaj yapıldı mı? Yapılmadıysa yeni tarih belirleyin." Yanıtsızsa ertesi gün bir kez daha. Tarih değişir ya da iş tamamlanır / iptal / arşiv olursa bildirim silinir. Eski uygulama tanımadığı türü çökmeden gösterir ya da gizler: kodla doğrula, raporla. Anlık bildirim (web + uygulama) aynı yoldan.
- `delivery_overdue`, `delivery_due`, `items_missing`: "tamamlanmadı" ölçütü artık `completed_at`. İleri tarihli montajı olan işte `delivery_overdue` üretilmez. Tabletin yerel teslim hatırlatması (`deliveryReminders.ts`) aynı kuralı izler.
- Bildirim gövdesinde "imalatta" → **"atölyede"** (`generate_notifications`; ortak kodda yapıldı).
- Yönetici kaydı (`orders_log_*`): `order_completed` artık `completed_at`; `order_reopened` ona göre. Onay için yeni kayıt türü açılmaz.

## 7. Rapor ve muhasebe
- Ciro, tamamlanan işler, ürün tipi sıralaması, alacak ve yaşlandırma: `isOrderCompleted`. Ciro günü bugünkü gibi iş tarihidir. Alacak yaşı `completedAt`ten sayılır.
- Alınan ödemeler (kapora dahil) değişmez: alındığı gün görünür.
- Yeni satır **"Devam eden işler"**: Onaylandı işlerin sayısı ve kalan tutar toplamı. Alacağa ve ciroya KARIŞMAZ.
- `jobBalance`: Onaylandı ve Tamamlandı işte görünür (bugünkü davranış korunur).
- Muhasebe çıktıları ve firma dışa aktarımında "Tamamlanma" sütunu `completedAt`.

## 8. Eski kayıtlar (migration)
Bugün kilitli, iptal olmayan işler:
- **Eksiği olmayan** (içerik var, `roomMissing` ölçü = 0, fiyat eksiği yok): `completed_at = locked_at`, `installed`.
- **Eksiği olan ya da boş, imzalı sözleşmesi YOK:** `locked_at = null` → açık işe döner.
- **Eksiği olan, sözleşme kaydı VAR:** kilit kalır → Onaylandı. Sözleşme ve imza silinmez.
Eksik hesabı SQL'de geçici fonksiyonla, `orderMissingRows` ile birebir; ortak örnekler iki tarafta test edilir. Migration bildirim üretmez, yönetici kaydına satır yazmaz. SQLite v32 yalnız sütun ekler; değerler sürüm yükseltmedeki tam çekişle gelir. Senkronsuz yerel veri ve eski yedek için aynı kural tablette ortak kodla uygulanır.

## 9. Test ve adımlar (ayrı commit, push yok)
- **MT1** §1, §2, §6 sunucu, §8. pgTAP, tsc, jest, vue-tsc. **Bitince dur, rapor ver.**
- **MT2** §3–§7 panel (tam + Sade); 360/768/1280, açık + koyu.
- **MT3** §3–§7 tablet + telefon.
Testler parçalara bölünüp aynı anda çalıştırılır (`npx jest --shard=1/3` …). `npx expo lint` çalıştırılmaz.

## 10. PM kabul
Migration denetimi; canlı verinin salt okunur dökümünde §8 sayıları (kaç iş Tamamlandı kalır, açılır, Onaylandı olur) sahibine gösterilir; **onayıyla** kurulum; 1.0.41 ile kayıt denemesi; emülatörde v31→v32 ve uçtan uca akış; push; 1.0.43 / kod 44.
