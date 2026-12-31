import { View } from 'react-native';

import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { AllowanceField, PleatFields, ProductFields } from '../SetupFields';
import type { useSetupFlow } from '../useSetupFlow';
import { useSetupShopName } from '../useSetupScreen';

/** Kurulumun sağ sütunu: her adımın başlığı, açıklaması ve alanları. Metinler tablet taslağından. */
type Flow = ReturnType<typeof useSetupFlow>;

function Title({ children }: { children: string }) {
  return <AppText className="font-sans-bold text-[30px]">{children}</AppText>;
}

function Text({ children }: { children: string }) {
  return <AppText variant="subtitle" className="text-base">{children}</AppText>;
}

function Chip({ label }: { label: string }) {
  return (
    <View className="rounded-[10px] bg-primary-light px-3.5 py-2">
      <AppText className="font-sans-semibold text-[16px]">{label}</AppText>
    </View>
  );
}

function Welcome() {
  const name = useSetupShopName();
  return (
    <>
      <Title>{name === null ? 'Hoş geldiniz' : `Hoş geldiniz, ${name}`}</Title>
      <Text>
        Ölçüyü siz girin, kumaş miktarını ve tutarı uygulama hesaplasın. Bunun için üç kısa sorumuz var: pile katsayınız, kumaş payınız ve en çok
        sattığınız bir ürün.
      </Text>
      <Text>Cevapladıkça soldaki örnek hesap dolacak.</Text>
    </>
  );
}

function Pleat({ flow }: { flow: Flow }) {
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const saved = pleatTypes.filter((pleat) => pleat.archivedAt === null);
  return (
    <>
      <Title>Tülde kaç kat kumaş kullanıyorsunuz?</Title>
      <Text>Pencere genişliğinin kaç katı kumaş kestiğinizi yazın. Kullandığınız her pile için ayrı ad verebilirsiniz.</Text>
      {saved.length > 0 && (
        <View className="flex-row flex-wrap gap-2">
          {saved.map((pleat) => (
            <Chip key={pleat.id} label={`${pleat.name}, ${formatMeasurement(pleat.ratio)} kat`} />
          ))}
        </View>
      )}
      <PleatFields flow={flow} wide />
    </>
  );
}

function Allowance({ flow }: { flow: Flow }) {
  return (
    <>
      <Title>Kesimde ne kadar pay bırakıyorsunuz?</Title>
      <Text>Kenar dikişi ve kesim için eklediğiniz toplam kumaş. Her tül ve fona bir kez eklenir. Pay bırakmıyorsanız 0 yazın.</Text>
      <View className="w-1/2">
        <AllowanceField flow={flow} />
      </View>
    </>
  );
}

function Product({ flow }: { flow: Flow }) {
  const { savedProduct } = flow;
  return (
    <>
      <Title>En çok sattığınız bir ürünü ekleyin</Title>
      <Text>Kataloğun tamamını şimdi girmeniz gerekmez. Yeni ürünleri ölçü alırken de ekleyebilirsiniz.</Text>
      {savedProduct !== null ? (
        <>
          <View className="flex-row">
            <Chip label={`${savedProduct.brand}, ${savedProduct.model}`} />
          </View>
          <Text>Bu ürün kataloğunuza eklendi.</Text>
        </>
      ) : (
        <ProductFields flow={flow} wide />
      )}
    </>
  );
}

function Done({ complete }: { complete: boolean }) {
  return (
    <>
      <Title>{complete ? 'Hazırsınız' : 'Başlayabilirsiniz'}</Title>
      <Text>
        {complete
          ? 'Soldaki hesap her ölçüde kendiliğinden yapılır. Miktarı ve fiyatı her üründe elle değiştirebilirsiniz.'
          : 'Soru işaretli bilgiler ölçü sırasında sorulur. İsterseniz şimdi Ayarlar ve Katalog’dan da girebilirsiniz.'}
      </Text>
      <Text>Sıradaki adım ilk müşterinizi eklemek.</Text>
    </>
  );
}

export function TabletSetupStep({ flow, complete }: { flow: Flow; complete: boolean }) {
  switch (flow.step) {
    case 'welcome':
      return <Welcome />;
    case 'pleat':
      return <Pleat flow={flow} />;
    case 'allowance':
      return <Allowance flow={flow} />;
    case 'product':
      return <Product flow={flow} />;
    case 'done':
      return <Done complete={complete} />;
  }
}
