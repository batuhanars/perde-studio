/**
 * Hızlı Ölçü'nün saf fonksiyonları (Sipariş Akışı Tur 2, contract
 * `SIPARIS_AKISI_CONTRACT.md` §10c). Bütün kurallar burada ve **testli** —
 * store yalnız çağırır, ekran hiçbir hesabı kendisi yapmaz.
 *
 * `./order`dan yalnız TİP alınır (`import type`). `order.ts` bu dosyadan
 * `paneCount`i (bir DEĞER, `orderSummary`in hızlı dalı için) içe aktarıyor;
 * tip-only içe aktarma derlemede tamamen SİLİNDİĞİ için bu dosya gerçek
 * çalışma zamanında `order.ts`i hiç `require` etmiyor — döngü yalnız tip
 * düzeyinde, çalışma zamanında değil.
 */
import { preserveIdentity, reindex } from '../lib/arrays';
import { newId } from '../lib/id';
import { nextNumberedName } from '../lib/numberedName';
import { normalizeOptionalText } from '../lib/text';
import { totalWidth } from './measurement';
import type { QuickGroup, QuickPane } from './order';
import type { Measurement } from './types';

/**
 * Sıradaki "Grup N" adı (contract §10c/1). `Oda N`nin aynı kuralı
 * (FAZ0 §7b) — sayıdan değil var olan en büyük numaradan türetilir.
 * `nextNumberedName`e delege eder, ikinci bir kopya yazılmaz (DRY;
 * `measurementStore.ts`teki `nextRoomName` de aynı yere delege ediyor).
 */
export function nextGroupName(existingNames: readonly string[]): string {
  return nextNumberedName('Grup', existingNames);
}

/**
 * Grup adını normalize eder (contract §10c/2). Kenar boşlukları kırpılır;
 * boş/yalnız-boşluk girişte `null` döner — çağıran taraf (store'un
 * `renameQuickGroup`u) bu durumda MEVCUT adı korur, `normalizeRoomName`in
 * oda kuralıyla birebir aynı. `normalizeOptionalText`e delege eder (DRY,
 * `src/lib/text.ts`teki ortak yardımcı).
 */
export function normalizeGroupName(input: string): string | null {
  return normalizeOptionalText(input);
}

/**
 * Bir grubun gözlerinin toplam genişliği (contract §10c/3). **Herhangi bir
 * göz `null` ise toplam `null`** — eksik gözü atlayıp kalanları toplamak
 * pencerenin toplam genişliği diye yanlış bir sayı basar. Gözsüz grup
 * `null` döner, `0` değil.
 *
 * `totalWidth`in (F0-3, `measurement.ts`) sözleşmesi birebir aynı olduğu
 * için ONA delege edilir — ikinci bir toplama döngüsü yazılmaz (contract:
 * "`totalWidth` aynı sözleşmeyi karşılıyorsa yeniden kullanılır").
 */
export function groupTotalWidth(panes: readonly Pick<QuickPane, 'width'>[]): Measurement {
  return totalWidth(panes);
}

/**
 * Bütün grupların gözleri üzerinden TOPLAM genişlik (contract §10c/4,
 * "Otomatik Hesap" panelinin "Toplam genişlik"i). Aynı `null`-yayılma
 * kuralı; tüm gruplardaki gözler tek bir listede birleştirilip
 * `totalWidth`e verilir, ikinci bir toplama döngüsü yazılmaz.
 */
export function totalWidthAcrossGroups(groups: readonly Pick<QuickGroup, 'panes'>[]): Measurement {
  return totalWidth(groups.flatMap((group) => group.panes));
}

/**
 * Bütün gruplardaki göz SAYISI (contract §10c/5 — "Otomatik Hesap"
 * panelinin "Göz adedi"si VE `orderSummary`in hızlı dalının "N göz"ü, AYNI
 * fonksiyon, ikinci bir sayma yazılmaz). `null` genişlikli gözler DAHİL:
 * göz var, genişliği bilinmiyor demektir — sayılmaması gereken bir gözü
 * yok saymak olurdu.
 */
export function paneCount(groups: readonly Pick<QuickGroup, 'panes'>[]): number {
  return groups.reduce((count, group) => count + group.panes.length, 0);
}

/**
 * Hızlı Ölçü'nün eksik ölçü sayısı (contract §10c/6) — `roomMissing`in
 * (`missing.ts`) hızlı karşılığı: `null` genişlikli göz sayısı + gözü OLAN
 * ve `commonHeight === null` olan grup sayısı.
 *
 * **Gözsüz grup 0 sayılır** — `roomMissing`in "penceresiz oda 0" kuralının
 * aynısı: yeni açılmış boş bir grup "1 ölçü eksik" demez, henüz hiçbir göz
 * eklenmemiş bir grubun yüksekliğinin "eksik" olması anlamsızdır.
 */
export function quickMissingCount(
  groups: readonly Pick<QuickGroup, 'panes' | 'commonHeight'>[]
): number {
  let missing = 0;
  for (const group of groups) {
    missing += group.panes.filter((pane) => pane.width === null).length;
    if (group.panes.length > 0 && group.commonHeight === null) missing += 1;
  }
  return missing;
}

// --- Liste dönüşümleri (PM denetimi, contract §10i: "eylem gövdeleri saf
// fonksiyonları çağıran birkaç satırdır") ---
//
// Aşağıdaki yedi fonksiyon `measurementStore.ts`teki `addQuickGroup` vb.
// eylemlerin GÖVDESİydi; store artık bunları `updateQuickOrder` üzerinden
// çağırıyor, kuralın kendisi burada. Hepsi `Pick`siz TAM `QuickGroup[]`
// alır/döner — `updateQuickOrder`in `updater` imzasıyla birebir eşleşsin
// diye (store bunları doğrudan `(groups) => addPane(groups, groupId, width)`
// gibi tek satırla geçiriyor).
//
// **No-op sözleşmesi** (`rooms`/`widthSegments` mutasyonlarındaki
// `removeWindowFromRooms`/`updateWindowSegments` kalıbının aynısı):
// eşleşen grup/göz yoksa ya da değer zaten aynıysa fonksiyon GİRDİYLE AYNI
// referansı döner. Bu, `updateQuickOrder`in kendi `preserveIdentity`
// kontrolüyle birleşince gerçek bir no-op'un `orders` referansını hiç
// değiştirmemesini sağlar — store eylemleri (özellikle `addQuickPane`)
// "bir şey gerçekten değişti mi" sorusunu buradan, referans karşılaştırarak
// cevaplar.

/**
 * Yeni grup ekler (contract §10f: "Yeni grup ekler ... ve sona
 * yerleştirir"). `Grup N` adı `nextGroupName`den (DRY, ikinci bir sayım
 * yazılmaz), `commonHeight: null`, gözsüz. Durum DEĞİŞMEZ (§10c/7) — bu
 * çağıranın işi, burada `status` yok zaten.
 */
export function addGroup(groups: QuickGroup[]): QuickGroup[] {
  const newGroup: QuickGroup = {
    id: newId(),
    sortIndex: groups.length,
    name: nextGroupName(groups.map((group) => group.name)),
    commonHeight: null,
    panes: [],
  };
  return reindex([...groups, newGroup]);
}

/**
 * Grubu yeniden adlandırır (contract §10c/2). Boş/yalnız-boşluk ad İSTEĞİ
 * SESSİZCE YOK SAYILIR — mevcut ad korunur, girdiyle aynı referans döner
 * (`renameRoom`in oda kuralının aynısı, `normalizeGroupName` üzerinden).
 * Eşleşen grup yoksa da aynı şekilde no-op.
 */
export function renameGroup(groups: QuickGroup[], groupId: string, name: string): QuickGroup[] {
  const normalizedName = normalizeGroupName(name);
  if (normalizedName === null) return groups;
  return preserveIdentity(
    groups,
    groups.map((group) =>
      group.id === groupId && group.name !== normalizedName ? { ...group, name: normalizedName } : group
    )
  );
}

/** Grubun ortak yüksekliğini yazar. Eşleşen grup yoksa ya da değer zaten aynıysa no-op. */
export function setGroupHeight(groups: QuickGroup[], groupId: string, height: Measurement): QuickGroup[] {
  return preserveIdentity(
    groups,
    groups.map((group) =>
      group.id === groupId && group.commonHeight !== height ? { ...group, commonHeight: height } : group
    )
  );
}

/**
 * Grubu ve içindeki bütün gözleri siler; kalan gruplar yeniden sıralanır
 * (contract §10f: "Son grup da silinebilir"). Eşleşen grup yoksa no-op —
 * `filter`in her zaman yeni bir dizi üretmesine rağmen `preserveIdentity`
 * elemanları karşılaştırıp değişmediğini görünce girdiyle AYNI referansı
 * döner (`removeWindowFromRooms`teki dış `preserveIdentity` sarmalayıcının
 * aynı kalıbı).
 */
export function removeGroup(groups: QuickGroup[], groupId: string): QuickGroup[] {
  return preserveIdentity(groups, reindex(groups.filter((group) => group.id !== groupId)));
}

/**
 * Gruba yeni bir göz ekler (contract §10f/3, seri giriş). `width`
 * DOĞRUDAN verilir — seri girişin kendisi "boş Tamam" (göz eklenmez) ile
 * "Sil" (`width: null` göz eklenir) ayrımını ekranda yapıyor, bu fonksiyon
 * yalnız ekleme mekaniğini bilir. Eşleşen grup yoksa no-op, girdiyle aynı
 * referans döner — **bu no-op, çağıran tarafın (store `addQuickPane`)
 * "gerçekten göz eklendi mi" kontrolünün TEK dayanağı** (contract §10c/7:
 * durum yalnız gerçekten göz eklendiyse `measuring`e geçer).
 */
export function addPane(groups: QuickGroup[], groupId: string, width: Measurement): QuickGroup[] {
  return preserveIdentity(
    groups,
    groups.map((group) => {
      if (group.id !== groupId) return group;
      const newPane: QuickPane = { id: newId(), sortIndex: group.panes.length, width };
      return { ...group, panes: [...group.panes, newPane] };
    })
  );
}

/** Bir gözün genişliğini yazar. Eşleşen grup/göz yoksa ya da değer zaten aynıysa no-op. */
export function setPaneWidth(
  groups: QuickGroup[],
  groupId: string,
  paneId: string,
  width: Measurement
): QuickGroup[] {
  return preserveIdentity(
    groups,
    groups.map((group) => {
      if (group.id !== groupId) return group;
      const panes = preserveIdentity(
        group.panes,
        group.panes.map((pane) => (pane.id === paneId && pane.width !== width ? { ...pane, width } : pane))
      );
      return panes === group.panes ? group : { ...group, panes };
    })
  );
}

/**
 * Bir gözü siler; kalan gözler yeniden sıralanır. Eşleşen grup/göz yoksa
 * no-op.
 *
 * **`preserveIdentity` iki KATMANDA da gerekli** (`updateWindowSegments`teki
 * çift katmanlı kalıbın aynısı): `filter` paneId eşleşmese bile her zaman
 * YENİ bir dizi üretir — bu yüzden içteki sonucu doğrudan `group.panes`e
 * `===` ile kıyaslamak yanlış sonuç verirdi (paneId bulunamasa da "değişti"
 * derdi). İçteki `preserveIdentity(group.panes, reindex(...))` bunu düzeltip
 * gerçek no-op'ta `group.panes`in KENDİSİNİ döndürüyor.
 */
export function removePane(groups: QuickGroup[], groupId: string, paneId: string): QuickGroup[] {
  return preserveIdentity(
    groups,
    groups.map((group) => {
      if (group.id !== groupId) return group;
      const panes = preserveIdentity(group.panes, reindex(group.panes.filter((pane) => pane.id !== paneId)));
      return panes === group.panes ? group : { ...group, panes };
    })
  );
}
