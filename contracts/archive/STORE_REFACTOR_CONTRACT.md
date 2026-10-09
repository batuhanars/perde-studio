# Store Refactor Contract — `measurementStore.ts` bölünmesi

> Açıldı: 2026-10-09 (PM). Sahibi onayı: "kalıcılık bitince refactor turunu
> plana ekle" (2026-10-09). Sıra: SQLite (bitti) → **bu tur** → F1-11 →
> tasarım uyumu → fiyat. Gerekçe ve ilk karar: `archive/KALICILIK_SQLITE_CONTRACT.md` §9.

Dev session bu belgeyi tek doğruluk kaynağı sayar. Belgede olmayan bir karar
gerekirse durur, PM'e döner.

---

## 1. Bu iş ne, ne değil

`src/store/measurementStore.ts` 1136 satır, ~40 eylem. Fonksiyonlar tek tek
kısa ve doğru; sorun dosyanın her turda büyümesi (vault kod standardı: 300+
satır → böl). Bu tur dosyayı **konulara böler. Davranış değişmez.**

**Değişmeyenler (KİLİTLİ):**

- Dış yüz: tek export `useMeasurementStore`, yolu
  `src/store/measurementStore.ts`. State alanlarının adı ve tipi, eylemlerin
  adı, imzası ve davranışı aynı. Hiçbir ekran/component dosyası değişmez.
- **Test dosyalarına dokunulmaz.** `measurementStore.test.ts` (1765 satır) ve
  `src/persistence/persistence.invariant.test.ts` bu turun güvencesidir; tek
  satırı değişirse güvence kalmaz. Bitişte `git diff --stat <başlangıç> --
  '*.test.ts'` boş olmalı.
- `src/persistence/` ve `customerStore.ts` değişmez.
- Yeni bağımlılık yok. Zustand middleware'i (`immer`, slices yardımcıları vb.)
  eklenmez; düz fonksiyonlarla bölünür.
- Fonksiyon gövdeleri **taşınır, yeniden yazılmaz.** JSDoc ve satır içi
  yorumlar fonksiyonlarıyla birlikte taşınır, kısaltılmaz.

**Kapsam dışı (PM kararı):**

- `useCanvasViewport.ts` (419) ve `productLayerGeometry.ts` (418). İkisi de tek
  sorumluluklu geometri kodu; büyüklükleri hesap yoğunluğundan geliyor, karışık
  sorumluluktan değil. Bölmek ayrı risk, kazancı düşük. Bu turda dokunulmaz.
- `measurementStore.test.ts`'in bölünmesi (yukarıdaki gerekçe).
- Görülen davranış hataları. Taşırken bir hata fark edersen **düzeltme**,
  raporuna yaz. Bu tur "aynı davranış" turudur; düzeltme ayrı commit ve ayrı
  karar ister.

## 2. Hedef yapı (KİLİTLİ)

```
src/store/
  measurementStore.ts          kompozisyon kökü: create(), mutate(), slice'ları birleştirir
  measurement/
    types.ts                   MeasurementStore arayüzü, RoomHistorySnapshot, RoomHistory, HISTORY_LIMIT
    roomTree.ts                saf yardımcılar (aşağıda)
    orderActions.ts            createOrder, selectOrder, archiveOrders, hydrateOrders
    roomActions.ts             addRoom, removeRoom, selectRoom, renameRoom,
                               beginEditingRoomName, setEditingRoomDraft, commitEditingRoomName
    windowActions.ts           addWindow, selectWindow, removeWindow, moveWindow, setWindowHeight,
                               setSegmentWidth, addSegment, setSegmentKind, removeSegment,
                               moveSegmentUp, moveSegmentDown
    productActions.ts          addTul, addFon, addMechanical, addMechanicalToEmptyGlasses,
                               setMechanicalSegment, setProductSize, toggleRustik,
                               removeProductLayer, setNote, openNote, closeNote
    historyActions.ts          undo, redo
```

Yukarıdaki dağılım bugünkü eylem listesinin tamamı olmalı. Listede olmayan bir
eylem bulursan (ya da biri iki yere uyuyorsa) dur, PM'e sor.

**`roomTree.ts`:** `deriveRooms`, `hasSelectedOrder`, `updateSelectedOrderRooms`,
`markOrderMeasuring`, `nextRoomName`, `updateWindowSegments`,
`updateWindowProductLayers`, `removeWindowFromRooms`, `moveWindowInRooms`,
`updateWindow`, `swapSegments`. Saf fonksiyonlar: Zustand'ı, store'u ve
`react-native`'i import etmez.

**Slice biçimi:**

```ts
// measurement/types.ts
export interface StoreContext {
  set: StoreApi<MeasurementStore>['setState'];
  get: StoreApi<MeasurementStore>['getState'];
  mutate: (updater: (state: MeasurementStore) => Partial<MeasurementStore>) => void;
}

// measurement/windowActions.ts
export function createWindowActions(ctx: StoreContext): Pick<MeasurementStore, 'addWindow' | 'selectWindow' | ...> { ... }
```

- Her slice'ın dönüş tipi `Pick<MeasurementStore, ...>` ile **açıkça** yazılır.
- Kökte birleşim `satisfies MeasurementStore` ile denetlenir: bir eylem
  unutulursa ya da iki slice'ta tanımlanırsa tsc yakalar.
- `mutate()` kökte kalır ve `ctx` ile verilir. Geçmiş mantığı tek yerde
  durur. Oda içi eylemlerin `mutate`, oda düzeyi eylemlerin ham `set`
  kullanma ayrımı (G10b, FAZ0 §7m) aynen korunur.
- Başlangıç state değerleri kökte kalır.
- Bir slice başka slice'ın eylemini `ctx.get().commitEditingRoomName()`
  gibi store üzerinden çağırır, dosyayı import ederek değil.

**Eşikler:** Yeni dosyaların hiçbiri 300 satırı geçmez (`wc -l`). Kök dosya
150 satırı geçmez. **İstisna (PM, 2026-10-09, dev'in durup sorduğu nokta):**
`types.ts` 360 satıra kadar. Arayüzün JSDoc'lu hâli tek başına ~304 satır;
JSDoc kısaltılmaz (§1), arayüz de bölünmez. Gerekçe: vault eşiği "sezgi
tetikleyici", karışık sorumluluk sinyali. `types.ts` tek sorumluluklu bir
bildirim dosyası, uzunluğu davranış sözleşmesi yorumlarından geliyor. Geçen olursa dur, PM'e dön; dosyayı bölmek için yeni bir
bölüm uydurma.

## 3. İzin verilen tek sadeleştirme

`undo` ve `redo` aynı gövdenin aynası (yön dışında birebir). İkisi tek bir
yardımcıya indirilebilir (ör. `stepHistory(state, 'undo' | 'redo')`). Şartı:
mevcut geri al / ileri al testleri değişmeden geçer. Bunun dışında birleştirme,
yeniden adlandırma, "daha iyi" yazma **yok**.

## 4. Yöntem

1. Önce `types.ts` ve `roomTree.ts`. tsc + jest.
2. Sonra slice'lar teker teker. Her slice'tan sonra tsc + jest.
3. En son kök dosya.
4. Ara adımlar commit'lenmez. Tek commit atılır.

## 5. Bitiş şartı (hepsi birden)

- `npx tsc --noEmit` temiz.
- `npx jest` tamamı geçiyor, **test sayısı 579, değişmedi**.
- `git diff --stat <başlangıç> -- '*.test.ts'` boş.
- `git diff --stat <başlangıç>` yalnız `src/store/measurementStore.ts`,
  `src/store/measurement/*` ve `TASK.md` gösteriyor.
- Dosya boyları §2'nin eşiklerinde (raporda `wc -l` çıktısı).
- Emülatörde duman testi: müşteri → sipariş → iki oda → pencere → parça
  ekle/taşı → ölçü (biri boş) → tül/fon/stor → not → geri al / ileri al →
  oda değiştir, diğer odanın geçmişi ayrı → `am force-stop` → aç → veri
  yerinde.
- Tek commit, push yok.

## 6. PM doğrulaması

- Diff incelemesi: taşınan gövdelerin değişmediği (`git diff -M --color-moved`).
- SM-X210 release APK'da §5'teki duman testi.

**Sonuç (PM, 2026-10-09, `e72caa7`): geçti.**
- Diff: eski dosya ile yeni dosyalar girintiden bağımsız satır satır
  karşılaştırıldı. Taşınan gövdelerin tamamı birebir; farklar yalnız import,
  `export`, slice iskeleti ve §3'teki `stepHistory` birleşimi (okundu, eşdeğer).
  `*.test.ts` diff boş, tsc temiz, jest 579/579. Boylar: kök 100, `types.ts`
  324, diğerleri 44–224.
- SM-X210: yeni müşteri (zorunlu alanlar) → sipariş #4 (arşivli #1–#3
  sayıldı) → oda → pencere → tül + stor → geri al ×2 / ileri al tek tek doğru
  → genişlik 150 ("5 → 4 ölçü eksik") → Oda 2'de Geri Al pasif, Oda 1'de etkin
  → force-stop → aç: 2 oda, "4 ölçü eksik", Geri Al pasif.
- Dev'in emülatör gözlemi ("ilk geri al görünür bir şey değiştirmedi")
  tablette tekrarlanmadı: stor ekle → tek geri al kaldırdı; pencereye dokunma
  ve 2 px sürükleme İleri Al'ı temizlemedi (görünmez geçmiş adımı yok). Kod
  refaktörde birebir taşındığı için kaynağı refaktör olamaz; adb dokunma
  zamanlaması sayıldı, kapatıldı.

## 7. Açık sorular

Yok.
