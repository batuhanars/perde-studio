import { preserveIdentity } from '../lib/arrays';
import { newId } from '../lib/id';
import type { HeightPoint, WidthSegment } from './types';

/**
 * Yükseklik noktasının gösterim adı. Tasarımın kendi metni ("Yükseklik 1",
 * "Yükseklik 2" — `Perde Olcu Ekrani.dc.html` satır 834-841) korundu.
 *
 * Nokta listesi parça listesiyle aynı sırada tutulduğu için (bkz.
 * `reconcileHeightPoints`) buradaki N, o noktanın ait olduğu parçanın da
 * sırasıdır: "Yükseklik 2" = "Parça 2'nin yüksekliği". Tasarımın sözcüğü
 * değişmeden modelin anlamını taşıyor, bu yüzden yeni bir etiket
 * uydurulmadı.
 */
export function heightPointLabel(index: number): string {
  return `Yükseklik ${index + 1}`;
}

/**
 * Yükseklik noktalarını genişlik parçalarıyla **eşitler** — pencerenin
 * sakladığı değişmez kural (invariant) burada tek yerde uygulanır:
 *
 *   her genişlik parçası için tam olarak bir yükseklik noktası vardır,
 *   noktaların sırası parçaların sırasıdır, sahipsiz nokta kalmaz.
 *
 * Sözleşme:
 * - Girdi: pencerenin GÜNCEL parça listesi + MEVCUT nokta listesi.
 * - Çıktı: parça listesiyle birebir eşleşen yeni nokta listesi.
 * - Yeni parçaya `height: null` ile nokta doğar (F0-6 — `0` değil).
 * - Parçası silinmiş nokta **düşer** (yetim nokta kalmaz).
 * - Hayatta kalan noktanın nesne kimliği korunur — girilmiş ölçü sıralama
 *   ya da komşu parça silme yüzünden kaybolmaz.
 * - Hiçbir nokta eklenmedi/düşmediyse ve sıra aynıysa **girilen dizi aynen**
 *   döner (yeni dizi üretilmez) — `preserveIdentity`.
 *
 * Neden ayrı bir fonksiyon: bu kuralı `addWindow`, `addSegment`,
 * `removeSegment`, `moveSegmentUp/Down` çağrılarının her birinin ayrı ayrı
 * hatırlaması gerekseydi, unutulan tek çağrı sessizce yetim nokta ya da
 * yükseklik girilemeyen parça üretirdi. Kural tek sınırda (store'un
 * `updateWindowSegments` yardımcısı) uygulanıyor, çağıran taraf
 * düşünmüyor.
 */
export function reconcileHeightPoints(
  segments: readonly WidthSegment[],
  heightPoints: readonly HeightPoint[]
): HeightPoint[] {
  const bySegmentId = new Map(heightPoints.map((point) => [point.segmentId, point]));

  const next = segments.map(
    (segment) =>
      bySegmentId.get(segment.id) ?? { id: newId(), segmentId: segment.id, height: null }
  );

  // Hiçbir şey değişmediyse ESKİ diziyi döndür: geçmiş yığını "bu eylem bir
  // şey değiştirdi mi?" sorusunu referansa bakarak cevaplıyor (bkz.
  // `preserveIdentity`).
  return preserveIdentity(heightPoints, next);
}
