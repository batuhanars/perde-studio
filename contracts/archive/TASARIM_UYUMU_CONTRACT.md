# Tasarım Uyumu Contract — Oda listesi kartı + üç gözlem

> **Açıldı:** 2026-10-10 · **Statü:** BİTTİ 2026-10-10 (Tur U `b8cd2b1`; tablette 5/5, sonuç §6)
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. Bu contract
> 2. `design/dc/Perde Olcu Ekrani.dc.html` (oda listesi değerleri, satır 56–75 ve 692–703)
> 3. `contracts/archive/KALICILIK_SQLITE_CONTRACT.md` §8 sonu (üç gözlem),
>    `contracts/archive/YEDEKLEME_CONTRACT.md`, `contracts/FAZ0_CONTRACT.md` (§7m: ⋮ menüsü)
>
> Dev session bu belgeyi tek doğruluk kaynağı kabul eder. Burada yazmayan bir
> karar gerekiyorsa **durur, PM'e döner**, kendisi seçmez.

---

## 1. Bu iş ne, ne değil

**Yeni tasarım turu DEĞİL.** Onaylı tasarıma uyum + kalıcılık testinde not
edilen üç küçük kusur. Davranış değişikliği yalnız §3'te yazılanlar.

| İçerik | Dayanak |
|---|---|
| U1. Oda listesi kart görünümü | sahibi gözlemi 2026-10-09, `design/dc` |
| U2. Ekran açılışında ve oda değişince tuval "Sığdır" | Kalıcılık §8 gözlem 1 |
| U3. "Eşleşen müşteri bulunamadı." üstte | Kalıcılık §8 gözlem 2 |
| U4. Bütün müşteriler arşivliyken doğru boş durum metni | Kalıcılık §8 gözlem 3 |

**Kapsam dışı:** arşiv ekranı / arşiv araması (F1-10), oda listesi başlığındaki
müşteri adı + sipariş no bloğu (tasarımda var, bizde üst barda zaten var),
kalem ikonu (bizde ⋮ kalır, FAZ0 §7m / G10k), sürükleyerek sıralama, fiyat.

---

## 2. Kararlar: KİLİTLİ

**K1. ⋮ kalır.** Tasarımın sağdaki kalem ikonu yerine bizim ⋮ (Adı Değiştir /
Odayı Sil) menümüz durur. Yalnız rengi tasarımın ikon rengini alır (§3/U1).

**K2. Alt satır "N pencere"** (`room.windows.length`). Sıfırsa **"0 pencere"**
(uygulamadaki "0 sipariş" ile aynı dil; PM kararı). Tekil/çoğul ayrımı yok
(Türkçe: "1 pencere", "2 pencere").

**K3. Sığdır yalnız iki anda kendiliğinden uygulanır:** ölçü ekranı açılıp
tuvalin ilk geçerli ölçüsü (genişlik ve yükseklik > 0) geldiğinde ve
**seçili oda değiştiğinde**. Pencere seçimi, geri al/ileri al, ölçü girişi,
pencere taşıma, yakınlaştırma **tetiklemez**. "Pencere Ekle"nin mevcut
`revealWindow` davranışı aynen kalır. Penceresi olmayan odada çağrılmaz
(boş tuval durumu zaten ayrı). *Gerekçe:* gözlem 1'de pencere ekran dışında
kalıyordu; oda değişiminde de aynı sıfırdan başlama var, usta her odada
"Sığdır"a basmak zorunda kalmasın.

**K4. Hiç aktif müşteri yokken iki ayrı metin:**
- Hiç müşteri kaydı yok (arşivli dahil) → **"Henüz müşteri eklenmedi."** (bugünkü)
- Kayıt var ama hepsi arşivli → **"Aktif müşteri yok."**
Düğme ("Yeni Müşteri") ve görünüm iki durumda aynı. Arşive yönlendirme,
sayı, "arşivde N müşteri var" gibi ek metin **yok** (arşivi açacak ekran
henüz yok, F1-10; çıkışsız ipucu verilmez).

---

## 3. Değişiklikler

### U1. Oda listesi kartı (`RoomList.tsx`, `RoomRow.tsx`)

Değerler `design/dc` satır 57–75, 692–703. Renkler mevcut tailwind
token'larından; yeni token yalnız aşağıda adı verilenler için.

**Panel (`RoomList`):**
- Zemin **beyaz** (`#FFFFFF`; bugün `bg-surface`). Sağ kenar çizgisi aynen.
- Başlık "Odalar · N": tasarımdaki etiket stili — **büyük harf**, 12/700,
  harf aralığı .1em, renk `text-label` (#8B999B), iç boşluk 12/16/6. Alt
  çizgi (`border-b`) **kalkar** (tasarımda yok).
- Liste: kartlar arası **6** boşluk, liste iç boşluğu üst 6 · yan 10 · alt 10.
- "Henüz oda eklenmedi." ve `AddRoomButton` aynen.

**Kart (`RoomRow`):**
- Köşe **10**, iç boşluk dikey 6 · yatay 12, min yükseklik **52**
  (`TOUCH.rowMax` ile aynı; `maxHeight` sınırı **kalkar**, iki satır sığmalı).
- Seçili değil: zemin `surface` (#F8FAFA), 1px kenar **#EDF1F1** (yeni token
  `line-soft` ya da mevcut eşdeğeri varsa o; dev hangisini seçtiğini raporlar).
- Seçili: zemin `primary` (#0E7C73), kenar yok. **Sol vurgu çizgisi
  (`border-l-4`) ve `bg-primary-light` kalkar.**
- Ad: 16, seçili **700 beyaz**, değil **600 `text`** (#14201F). Tek satır,
  sığmazsa sonda "…" (`numberOfLines={1}`).
- Alt satır (K2): 12.5/500, seçili `rgba(255,255,255,0.78)`, değil
  `text-label` (#8B999B). Ad ile arası 1.
- ⋮ ikonu: seçili **#8FD0C9**, değil **#B9C4C5** (tasarımın ikon renkleri).
  Dokunma hedefi bugünkü gibi `TOUCH.rowMin` kare.
- **Satır içi ad düzenleme** (kart seçiliyken açılır, zemin teal): metin
  beyaz, imleç ve seçim rengi beyaz/açık; alt satır düzenleme sırasında
  görünmeye devam eder. Düzenleme mantığına (store, `useInlineTextEdit`,
  ⋮ menüsü, iki adımlı silme onayı) **dokunulmaz**.

### U2. Tuval otomatik Sığdır (`CanvasContent.tsx`, gerekiyorsa `useCanvasViewport.ts`)

K3'e göre. Mevcut `viewport.fit(width, height)` kullanılır, ikinci bir sığdırma
hesabı yazılmaz. Odanın ölçüsü ilk kez geldiğinde (`handleWrapLayout`) ve
`selectedRoomId` değiştiğinde tetiklenir; aynı oda için ikinci layout
olayında (ör. panel aç/kapa, klavye) **yeniden tetiklenmez**.

### U3. Boş arama sonucu (`CustomerGrid.tsx`)

"Eşleşen müşteri bulunamadı." dikey ortadan **üste** alınır: ızgaranın ilk
kartının başlayacağı yer, yatay ortalı, üst boşluk ızgaranınkiyle aynı
düzende (`px-6`, üstten 24). Metin ve stil aynen.

### U4. Arşivli boş durum (`CustomersScreen.tsx`, `EmptyCustomersState.tsx`)

K4'e göre. `EmptyCustomersState` metni prop/variant olarak alır; seçim saf bir
yardımcıda (`src/domain/customer.ts` ya da ekran yanında) yapılır ve testlenir.

---

## 4. Testler

- K2: pencere sayısı etiketi (0, 1, 2) saf fonksiyon testi.
- K4: boş durum metni seçimi (hiç kayıt yok / hepsi arşivli / aktif var) testi.
- U2: mümkünse tetikleme kuralı saf bir yardımcıya (ör. "bu oda için sığdırıldı
  mı" kaydı) çıkarılıp testlenir; değilse raporda neden olmadığı yazılır,
  doğrulama emülatörde.
- Mevcut testler değişmez (zorunlu dokunuş olursa minimal + raporda).

## 5. Tur ve teslim

**Tek tur: Tur U.** Tek commit (`Tasarim uyumu Tur U: ...`). Dev push etmez,
tablete dokunmaz. Bitişte `npx tsc --noEmit` temiz · `npx jest` tamamı geçer ·
emülatör (`emulator-5554`) kontrolü raporda (uiautomator metinleri + ekran
görüntüsü; renk/ölçü için ekran görüntüsünden piksel ölçümü):
1. Oda listesi: seçili/seçili değil kart, "N pencere", ⋮ renkleri, uzun oda adı "…".
2. Ad düzenleme seçili kartta okunuyor (beyaz metin).
3. Pencereyi uzağa taşı → geri çık → siparişi yeniden aç: pencere görünür.
   Odalar arası geçişte her oda sığdırılmış açılıyor. Pencere seçimi kamerayı
   oynatmıyor.
4. Aramada eşleşmeyen metin + klavye açık: mesaj görünür.
5. Tek müşteri → arşivle: "Aktif müşteri yok."; hiç kayıt yokken (temiz kurulum
   ya da test) "Henüz müşteri eklenmedi."

## 6. PM cihaz doğrulaması (SM-X210, release APK)

§5'teki 1–5 tablette tekrarlanır; kart ölçüleri ekran görüntüsünden ölçülür
(52 min yükseklik × yoğunluk, 6 aralık). Sonuç bu bölüme yazılır, contract
arşive taşınır.

**Sonuç (2026-10-10, SM-X210, release APK `b8cd2b1`): 5/5.** Yoğunluk 213
(1 dp ≈ 1,33 px).
1. ✅ Panel #FFFFFF; seçili kart #0E7C73, değil #F8FAFA + kenar #EDF1F1;
   "ODALAR · 2", "1 pencere" / "0 pencere". Kart 75–76 px ≈ **56 dp**
   (min 52; ⋮'nin 44'lük dokunma hedefi + 2×6 boşluk, dev sapması kabul),
   kart arası ≈ 6 dp.
2. ✅ Seçili kartta ad düzenleme: metin ve imleç beyaz, alt satır görünüyor.
3. ✅ Pencere ekran dışına kaydırıldı → geri → yeniden aç: ortada, tamamı
   görünür. Kaydırılmış tuvalde Oda 2 → Oda 1: aynı sığdırılmış görünüm.
   Seçili pencereye dokunmak kamerayı oynatmadı (ızgara şeridi piksel
   farkı yok). Seçimsiz → seçili geçişi tablette üretilemedi, emülatörde
   dev doğruladı.
4. ✅ "zzz" + klavye açık: mesaj filtrelerin altında, görünür.
5. ✅ Deniz arşivlendi ("Deniz ve 2 siparişi arşivlenir…") → "Aktif müşteri
   yok." + Yeni Müşteri. Sonra Drive 14:45 yedeğinden geri yüklendi (Deniz +
   #4 yerinde, #5 test siparişi gitti). "Henüz müşteri eklenmedi." Yedekleme
   §8/5'teki temiz kurulumda görülmüştü + birim testi.

Dev sapmaları (kabul): 150 ms yerleşme beklemesi (ilk ölçü 820 → panel
yerleşince 755), `gap` style ile, seçili alt satır rengi satır içi stil,
seçili kartta şeffaf kenar (boyut oynamasın), `#EDF1F1` = `line-faint`.

**Yeni gözlem (kapsam dışı, sonraki uyum listesine):** pencere seçili değilken
tuvalin sağında boş beyaz alan kalıyor (sağ panelin yeri). Muhtemelen bu
turdan önce de vardı.
