import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCatalogStore } from '../../../store/catalogStore';
import { TOUCH, withBottomInset } from '../../../theme/layout';
import { exampleBill } from '@shared/domain/setupExample';
import { useSetupFlow } from '../../setup/useSetupFlow';
import { QUESTION_STEPS, useSetupScreen } from '../../setup/useSetupScreen';
import { PhoneButton } from '../PhoneButton';
import { AllowanceStep, PleatStep, ProductStep } from './SetupSteps';
import { SetupResult } from './SetupResult';
import { SetupWelcome } from './SetupWelcome';

/** Geri, üç parçalı ilerleme ve "Sonra". */
function StepHeader({ index, onBack, onLater }: { index: number; onBack: () => void; onLater: () => void }) {
  return (
    <View className="flex-row items-center gap-3 px-3 py-2">
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        className="items-center justify-center rounded-xl border border-line bg-white"
        style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
      >
        <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
      </Pressable>
      <View accessible accessibilityLabel={`Üç adımdan ${index}.`} className="flex-1 flex-row gap-1.5">
        {QUESTION_STEPS.map((step, position) => (
          <View key={step} className={`h-1.5 flex-1 rounded-full ${position < index ? 'bg-primary' : 'bg-line'}`} />
        ))}
      </View>
      <Pressable
        onPress={onLater}
        accessibilityRole="button"
        accessibilityLabel="Sonra"
        className="items-center justify-center px-2"
        style={{ minHeight: TOUCH.rowMin, minWidth: TOUCH.rowMin }}
      >
        <AppText className="font-sans-bold text-primary">Sonra</AppText>
      </Pressable>
    </View>
  );
}

/** İlk kurulum: hoş geldiniz, üç soru, örnek hesap. Mantık `screens/setup` altında; burası yalnız çizer. */
export function PhoneSetupScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  const flow = useSetupFlow();
  const { step } = flow;
  const { index, leave, close } = useSetupScreen(flow, scrollProps.ref);

  const complete = useCatalogStore((state) => exampleBill(state.fabrics, state.pleatTypes, state.settings).complete);

  return (
    <View className="flex-1 bg-surface" style={{ paddingBottom: keyboardHeight }}>
      {index > 0 && <StepHeader index={index} onBack={() => void flow.back()} onLater={flow.skip} />}
      {step === 'done' && (
        <AppText className="px-4 pt-4 font-sans-bold text-[22px]">
          {complete ? 'Hazırsınız' : 'Başlayabilirsiniz'}
        </AppText>
      )}
      <ScrollView
        {...scrollProps}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 14, padding: 16 }}
      >
        {step === 'welcome' && <SetupWelcome />}
        {step === 'pleat' && <PleatStep flow={flow} />}
        {step === 'allowance' && <AllowanceStep flow={flow} />}
        {step === 'product' && <ProductStep flow={flow} />}
        {step === 'done' && <SetupResult />}
      </ScrollView>
      <View className="flex-row gap-2 border-t border-line bg-white px-4 pt-3" style={{ paddingBottom: withBottomInset(12, bottom) }}>
        {step === 'welcome' && (
          <>
            <PhoneButton label="Şimdi Değil" tone="outline" grow onPress={close} />
            <PhoneButton label="Başla" grow onPress={flow.skip} />
          </>
        )}
        {index > 0 && <PhoneButton label="Devam" grow disabled={!flow.canContinue} onPress={flow.submit} />}
        {step === 'done' && (
          <>
            <PhoneButton label="Bugün'e Git" tone="outline" grow onPress={close} />
            <PhoneButton label="İlk İşi Aç" grow onPress={() => leave(() => router.replace('/jobs/new'))} />
          </>
        )}
      </View>
    </View>
  );
}
