import { useRouter } from 'expo-router';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useCatalogStore } from '../../../store/catalogStore';
import { clampWidth, KEYBOARD_GROWTH_ALLOWANCE, LAYOUT, TOUCH, withBottomInset } from '../../../theme/layout';
import { PhoneButton } from '../../phone/PhoneButton';
import { exampleBill } from '@shared/domain/setupExample';
import { exampleDraft } from '../setupSteps';
import { useSetupStore } from '../setupStore';
import { useSetupFlow } from '../useSetupFlow';
import { QUESTION_STEPS, useSetupScreen } from '../useSetupScreen';
import { SetupExamplePanel } from './SetupExamplePanel';
import { TabletSetupStep } from './TabletSetupSteps';

/** Geri, üç parçalı ilerleme ve "Sonra". */
function StepHeader({ index, onBack, onLater }: { index: number; onBack: () => void; onLater: () => void }) {
  return (
    <View className="flex-1 flex-row items-center gap-4">
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        className="items-center justify-center rounded-xl border border-line-strong bg-white"
        style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="arrow-back" size={22} className="text-primary" />
      </Pressable>
      <View accessible accessibilityLabel={`Üç adımdan ${index}.`} className="w-2/5 flex-row gap-2">
        {QUESTION_STEPS.map((step, position) => (
          <View key={step} className={`h-1.5 flex-1 rounded-full ${position < index ? 'bg-primary' : 'bg-line'}`} />
        ))}
      </View>
      <View className="flex-1" />
      <Pressable
        onPress={onLater}
        accessibilityRole="button"
        accessibilityLabel="Sonra"
        className="items-center justify-center px-2"
        style={{ minHeight: TOUCH.rowMin, minWidth: TOUCH.rowMin }}
      >
        <AppText className="font-sans-bold text-[17px] text-primary">Sonra</AppText>
      </Pressable>
    </View>
  );
}

/** Tablette ilk kurulum (Telefon Kurulum TK4): solda örnek hesap, sağda sorular. Mantık telefonla ortak. */
export function TabletSetupScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  const flow = useSetupFlow();
  const { step, savedProduct } = flow;
  const { index, leave, close } = useSetupScreen(flow, scrollProps.ref);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const settings = useCatalogStore((state) => state.settings);
  const draft = exampleDraft({ step, pleat: flow.pleat, allowance: flow.allowance, product: savedProduct === null ? flow.product : null });
  const bill = exampleBill(fabrics, pleatTypes, settings, draft);
  const compact = keyboardHeight > 0;

  const newCustomer = () =>
    leave(() => {
      useSetupStore.getState().requestNewCustomer();
      router.back();
    });

  return (
    <View className="flex-1 flex-row bg-surface" style={{ paddingBottom: keyboardHeight }}>
      <SetupExamplePanel bill={bill} keyboardOpen={compact} width={clampWidth(width, LAYOUT.setupPicture)} />
      <View className="flex-1">
        <View className={`flex-row items-center px-10 ${compact ? 'pt-1' : 'pt-5'}`} style={{ minHeight: TOUCH.closeButton }}>
          {index > 0 && <StepHeader index={index} onBack={() => void flow.back()} onLater={flow.skip} />}
        </View>
        <ScrollView
          {...scrollProps}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 14, paddingHorizontal: 40, paddingVertical: compact ? 8 : 20 }}
        >
          <TabletSetupStep flow={flow} complete={bill.complete} />
        </ScrollView>
        <View
          className="flex-row justify-end gap-3 px-10"
          style={{ paddingTop: compact ? 6 : 14, paddingBottom: compact ? KEYBOARD_GROWTH_ALLOWANCE : withBottomInset(24, bottom) }}
        >
          {step === 'welcome' && (
            <>
              <PhoneButton label="Şimdi Değil" tone="outline" onPress={close} />
              <PhoneButton label="Başla" onPress={flow.skip} />
            </>
          )}
          {index > 0 && <PhoneButton label="Devam" disabled={!flow.canContinue} onPress={flow.submit} />}
          {step === 'done' && (
            <>
              <PhoneButton label="Müşteriler’e Git" tone="outline" onPress={close} />
              <PhoneButton label="Yeni Müşteri" onPress={newCustomer} />
            </>
          )}
        </View>
      </View>
    </View>
  );
}
