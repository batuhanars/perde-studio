# KABARTMA DENEME CONTRACT — ölçü tuvalinde derinlik hissi (DENEME)

**Tarih:** 2026-10-19 · **Durum:** VAZGEÇİLDİ (K1 `d47f178`, K2 `185d0c5`, yalnız yerel `deneme/kabartma` dalında, `main`e girmedi) · **Karar sahibi:** sahibi ("3D denemesini yapalım, tek pencereyle başla", 2026-10-19).

**Bu bir deneme.** Kod `main`'e girmez: ayrı dal **`deneme/kabartma`**. Sahibi ekran görüntüsünü bugünkü çizimle yan yana görüp karar verir; beğenilirse ayrı contract'la `main`'e alınır, beğenilmezse dal silinir. CLAUDE.md kural 8 ("yeni tasarım turu açma") sahibi kararıyla bu deneme için gevşedi; değerler aşağıdaki gibi sabitlenir, göz kararı ayar dev'de yapılmaz.

## 1. Kilitli kararlar

- **Gerçek 3D yok, perspektif yok.** Pencereye karşıdan bakış ve ölçek aynen kalır. Hiçbir geometri, ölçü kutusu konumu, dokunma alanı, `productLayerGeometry` / `windowLayoutGeometry` hesabı değişmez. Yalnız Skia'da **boyama** değişir.
- Eksik ölçü kehribar seti (`?`, `eksik-*`) ve ölçü kutuları (`MeasurementChip`) **dokunulmaz**; kabartma onların altında kalır.
- PDF çizimi (`src/documents/windowSketch.ts`) **dokunulmaz**, düz kalır.
- Her pencere aynı bileşenle çizildiği için "tek pencere" = mevcut çizim bileşenleri; ayrı ekran açılmaz.
- Yeni renk açılmaz: gölge/ışık yalnız **siyah ve beyazın saydam katmanları** ile, mevcut `SKIA_COLORS` üstüne bindirilir.
- Bütün yeni değerler tek bir dosyada sabit (ör. `src/theme/reliefStyle.ts`), adlı ve yorumlu; sahibi beğenmezse tek yerden ayarlanır.
- Performans: sürüklerken / yakınlaştırırken takılma olmamalı. Gölge için Skia `Shadow`/`BlurMask` yalnız statik şekillerde; her karede yeniden hesaplanan ağır shader yok.

## 2. Ne çizilir (değerler başlangıç değeri, dalda sabit)

| Öğe | Etki | Değer |
|---|---|---|
| Pencere çerçevesi | Pah: üst/sol iç kenarda açık hat, alt/sağ iç kenarda koyu hat | beyaz %55, 1.5px · siyah %18, 1.5px |
| Çerçeve | Duvar zeminine yumuşak gölge | siyah %12, blur 6, ofset (0, 3) |
| Cam parçaları | Yukarıdan aşağı hafif koyulaşan doğrusal geçiş | üst beyaz %35 → alt siyah %4 |
| Cam | Çapraz yansıma şeridi (sol üstten), cam alanına kırpılmış | beyaz %22, genişlik cam genişliğinin %12'si |
| Tül / fon | Kıvrım: dikey şeritler halinde ışık-gölge geçişi (sinüs benzeri `LinearGradient` tekrar) | periyot 18px (ekran), koyu uç siyah %10, açık uç beyaz %10; tül fonun yarısı kadar güçlü |
| Tül / fon | Perdenin duvara düşen gölgesi | siyah %10, blur 4, ofset (2, 2) |
| Stor / güneşlik / plise / jaluzi | Yalnız kutu gölgesi + üst kenarda ince açık hat | gölge siyah %10, blur 3, ofset (0, 2) · beyaz %40, 1px |

Mevcut tarama desenleri (dikey/45°) ve `CURTAIN_OPACITY` kalır; kabartma bunların üstüne/altına eklenir, yerine geçmez.

## 2b. İkinci deneme (K2, 2026-10-19)

İlk denemenin (`d47f178`) tablet sonucu (PM): fon kıvrımı fark ediliyor ama geniş yumuşak şeritler "kirli gri" duruyor; tül kıvrımı, cam etkisi, çerçeve pahı, kutu gölgesi bu boyutta seçilmiyor. Ölçü kutuları ve `?` net — bu korunur. Değişiklikler yalnız `reliefStyle.ts` değerleri ve kıvrım gradyanının durak yapısı; geometri yine değişmez, dış gölge için kenar boşluğu açılmaz (ölçü yerleşimi testleri sabit kalır).

| Öğe | K1 | K2 |
|---|---|---|
| Kıvrım deseni | 2 duraklı yumuşak geçiş | 5 duraklı periyot: `0` koyu oluk · `0.18` saydam · `0.5` parlak sırt · `0.82` saydam · `1` koyu oluk (tekrar ederek). Dar oluk + dar sırt, aralar temiz |
| Kıvrım gücü (fon) | koyu %10 / açık %10 | koyu siyah %22 / açık beyaz %30 |
| Kıvrım periyodu | 18px | 22px |
| Tül gücü | fonun %50'si | fonun %60'ı |
| Çerçeve pahı | beyaz %55 / siyah %18, 1.5px | beyaz %75 / siyah %32, 2px |
| Çerçeve iç gölgesi | siyah %12, blur 6 | siyah %20, blur 6, ofset (0, 3) |
| Kutu (stor vb.) gölgesi | siyah %10, blur 3, (0,2) | siyah %22, blur 5, ofset (0, 4) |
| Kutu üst ışık hattı | beyaz %40, 1px | beyaz %70, 1.5px |
| Cam geçişi / yansıma | beyaz %35→siyah %4 / beyaz %22 | beyaz %50→siyah %8 / beyaz %35 |

Aynı daldaki ikinci commit. K1 değerleri commit geçmişinde kalır.

## 3. Teslim

- Dal `deneme/kabartma`, `main`'den. Tek commit yeterli. **Push yok** (PM karar verir).
- `npx tsc --noEmit` temiz, `npx jest` tamamı geçer (geometri testleri değişmemeli; değişiyorsa dur, PM'e dön).
- PM tablette: tek pencere (duvar + cam + duvar), üstünde fon + tül + stor; ekran görüntüsü `main` derlemesiyle yan yana. Kontrol: ölçü kutuları ve `?` okunur, sürükleme/yakınlaştırma akıcı.

## 4. Sonuç (2026-10-19)

Tablette (SM-X210) K1 ve K2 bugünkü çizimle yan yana denendi. K1 etkisi zayıf; K2'de kıvrım ve stor gölgesi belirgin ama çizim koyulaştı ve gri/kalabalık durdu. **Sahibi kararı:** "kötü oldu, eski haline geri alalım … 2D kağıt çizimi gibi devam edelim." Tuval düz kalır. Dal yerelde duruyor, push edilmedi; değerler `src/theme/reliefStyle.ts`'te.

Sahibinin ilk fikri (not, karar değil): her öğe için elle çizilmiş hazır model (cam/duvar, fon, tül, stor, jaluzi, plise, güneşlik), "ekle" dendikçe kopyası. Bu gerçek 3D değil, 2D görsel varlık; pil sorunu yaratmaz. Asıl zorluk boyut: sabit çizim farklı genişliğe gerilince kıvrımlar bozulur; çözümü yatayda tekrar eden desen parçası (döşeme) ya da 9 parçalı gerdirme. Yeniden açılırsa buradan başlanır.
