import { View } from 'react-native';

import { fabricPriceUnitText } from '@shared/domain/pricingPanel';
import { formatMeasurement, parseNum } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { AllowanceField, PleatFields, ProductFields } from '../../setup/SetupFields';
import { firstPleat } from '@shared/domain/setupExample';
import { CurtainPicture, FabricBars } from '../../setup/SetupPictures';
import type { useSetupFlow } from '../../setup/useSetupFlow';

type Flow = ReturnType<typeof useSetupFlow>;

function Question({ title, children }: { title: string; children: string }) {
  return (
    <View className="gap-1.5">
      <AppText className="font-sans-bold text-[20px]">{title}</AppText>
      <AppText variant="subtitle">{children}</AppText>
    </View>
  );
}

export function PleatStep({ flow }: { flow: Flow }) {
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const saved = pleatTypes.filter((pleat) => pleat.archivedAt === null);
  const parsed = parseNum(flow.pleat.ratio);
  const typed = parsed !== null && parsed > 0 ? parsed : null;
  const ratio = typed ?? saved[saved.length - 1]?.ratio ?? null;

  return (
    <>
      <CurtainPicture ratio={ratio} />
      <FabricBars ratio={ratio} allowanceCm={null} />
      <Question title="Tülde kaç kat kumaş kullanıyorsunuz?">
        Pencere genişliğinin kaç katı kumaş kestiğinizi yazın. Kullandığınız her pile için ayrı ad verebilirsiniz.
      </Question>
      {saved.map((pleat) => (
        <View key={pleat.id} className="flex-row items-center justify-between border-b border-line py-2">
          <AppText className="font-sans-semibold text-[16px]">{pleat.name}</AppText>
          <AppText className="font-num-semibold text-[15px]">{`${formatMeasurement(pleat.ratio)} kat`}</AppText>
        </View>
      ))}
      <PleatFields flow={flow} />
    </>
  );
}

export function AllowanceStep({ flow }: { flow: Flow }) {
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  return (
    <>
      <FabricBars ratio={firstPleat(pleatTypes)?.ratio ?? 1} allowanceCm={parseNum(flow.allowance)} />
      <Question title="Kesimde ne kadar pay bırakıyorsunuz?">
        Kenar dikişi ve kesim için eklediğiniz toplam kumaş. Her tül ve fona bir kez eklenir. Pay bırakmıyorsanız 0 yazın.
      </Question>
      <AllowanceField flow={flow} />
    </>
  );
}

export function ProductStep({ flow }: { flow: Flow }) {
  const { savedProduct } = flow;
  return (
    <>
      <Question title="En çok sattığınız bir ürünü ekleyin">
        Kataloğun tamamını şimdi girmeniz gerekmez. Yeni ürünleri ölçü alırken de ekleyebilirsiniz, bir kez eklenen ürün hep listede kalır.
      </Question>
      {savedProduct !== null ? (
        <View className="flex-row items-center justify-between gap-3 border-b border-line py-2">
          <View className="flex-1">
            <AppText className="font-sans-semibold text-[16px]">{[savedProduct.model, savedProduct.color].filter(Boolean).join(', ')}</AppText>
            <AppText variant="subtitle">{savedProduct.brand}</AppText>
          </View>
          <AppText className="font-num-semibold text-[15px]">{fabricPriceUnitText(savedProduct)}</AppText>
        </View>
      ) : (
        <ProductFields flow={flow} />
      )}
    </>
  );
}
