import { MissingPill } from '../../../components/shared/MissingPill';
import { missingSummaryText, roomMissing } from '../../../domain/missing';
import { useMeasurementStore } from '../../../store/measurementStore';

/**
 * "N ölçü eksik" özeti (F0-11) — ölçü ekranının seçili odaya bağlı kısmı.
 *
 * Görsel hap artık `MissingPill` (`src/components/shared/`, Tur 2b
 * promosyonu — contract §10f: Hızlı Ölçü ekranı "detaylı ekrandaki hapının
 * aynı bileşeni"ni kullanacak). Bu dosyada kalan yalnız METNİ hesaplamak:
 * hangi oda seçili, kaç ölçü/perde eksik. Hızlı Ölçü kendi metnini kendi
 * verisinden (§10c/6) hesaplayıp aynı `MissingPill`e verecek.
 *
 * **Kapsam seçili oda.** F0-11 "ekran üstünde" diyor; Faz 0'da ekranda o an
 * seçili olan oda var, özet de onun toplamı. Tasarımdaki pencere başına
 * "1 ölçü eksik" satırı ALINMADI — iki yerde iki farklı sayı göstermek
 * hatırlatmayı bulandırır, isterler de tek özet istiyor.
 *
 * Eksik yoksa hiçbir şey çizilmez: "0 ölçü eksik" rozeti isterlerde yok,
 * eklenmedi.
 */
export function MissingSummary() {
  const selectedRoom = useMeasurementStore(
    (state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null
  );

  if (selectedRoom === null) return null;

  const text = missingSummaryText(roomMissing(selectedRoom));
  if (text === null) return null;

  return <MissingPill text={text} />;
}
