import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { heightPointLabel } from '../../../domain/heightPoint';
import { formatMeasurement } from '../../../domain/measurement';
import type { Window } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

interface HeightPointsSectionProps {
  win: Window;
}

/**
 * Sağ panelin "Yükseklikler" bölümü (F0-4, contract §7e).
 *
 * Satır anatomisi tasarımdan (`Perde Olcu Ekrani.dc.html` satır 392-404):
 * bölüm etiketi, yükseklik 44 satırlar, `row-border` kenar, `row-bg` zemin,
 * köşe 10, değer Barlow Semi Condensed 21/600.
 *
 * **Tasarımdan iki sapma — ikisi de aynı gerekçeden:**
 *
 * 1. **"+ Yükseklik Ekle" düğmesi yok.**
 * 2. **Satırda silme düğmesi yok.**
 *
 * Gerekçe: yükseklik noktası isterler §5'te `yukseklik_noktasi (parca_ref,
 * …)`, F0-4'te "yükseklik **parça başına** ayrı" olarak tanımlı — yani nokta
 * kümesi genişlik parçalarından **türer**, bağımsız bir liste değil. Serbest
 * ekleme/silme parçası olmayan ya da parçasına karşılık gelmeyen nokta
 * üretirdi. Nokta eklemenin yolu parça eklemektir; bölüm bu yüzden salt
 * okunur bir görünümdür ve ekleme/silme "Genişlik Parçaları" bölümünde kalır.
 *
 * Tasarımın kendi verisi zaten bu modele uyuyor: üç parçalı pencerede İKİ
 * yükseklik gösteriyor (satır 834-841), yani nokta sayısını parça sayısına
 * kilitlememiş — ama serbest de bırakmamış, her pencerede sabit iki kutu
 * çizmiş. Bu modelde tasarımın o hali "üçüncü parçanın yüksekliği henüz
 * girilmemiş" durumudur ve `?` olarak görünür.
 *
 * Değer burada da **salt okunur** — "Genişlik Parçaları"ndaki "tuvalden
 * düzenle" ipucunun aynısı geçerli (F0-10: sayının asıl düzenleme yeri
 * tuval). İpucu metni bölüm başına tekrar yazılmadı; panelin tamamı için
 * bir kez söylenmiş durumda.
 */
export function HeightPointsSection({ win }: HeightPointsSectionProps) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
        Yükseklikler
      </AppText>

      {win.heightPoints.length === 0 ? (
        // Parçası olmayan pencerede yükseklik de yoktur (`blank` şablonu
        // parçasız doğar). Boş bir bölüm başlığı bırakmak yerine ne
        // yapılacağını söylüyoruz — F0-11'in hatırlatma tonuyla aynı dil.
        <AppText variant="body" className="text-[13px] text-text-muted">
          Önce genişlik parçası ekleyin; her parça için bir yükseklik açılır.
        </AppText>
      ) : (
        win.heightPoints.map((point, index) => (
          <View
            key={point.id}
            className="flex-row items-center gap-2 rounded-[10px] border border-row-border bg-row-bg px-3"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText
              variant="body"
              className="flex-1 font-sans-semibold text-[15px] text-text-secondary"
              numberOfLines={1}
            >
              {heightPointLabel(index)}
            </AppText>
            <AppText
              variant="measurement"
              className={
                point.height === null
                  ? 'font-num-bold text-[21px] text-eksik-text'
                  : 'font-num-semibold text-[21px]'
              }
            >
              {formatMeasurement(point.height)}
            </AppText>
          </View>
        ))
      )}
    </View>
  );
}
