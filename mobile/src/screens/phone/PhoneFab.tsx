import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ActionIcon, type ActionName } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';

const OPEN_MS = 180;
/** Düğmeler sırayla belirir; aradaki gecikme. */
const STAGGER_MS = 40;
const EDGE = 16;
const SHADOW = { shadowColor: '#14201F', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 6 } as const;

/** Düğmenin altında kalan listenin son satırı görünsün diye bırakılan boşluk. */
export const FAB_CLEARANCE = TOUCH.fieldHeight + EDGE * 2;

export interface FabAction {
  icon: ActionName;
  label: string;
  onPress: () => void;
}

/** Sağ alttaki ekleme düğmesi (`compact`: yazısı gizli, yalnız `+`): tek eylemde yazılı ve doğrudan, birden çok eylemde `+` ve üstünde beliren küçük düğmeler. */
export function PhoneFab({ actions, compact = false }: { actions: readonly FabAction[]; compact?: boolean }) {
  if (actions.length === 0) return null;
  return actions.length === 1 ? <SingleFab action={actions[0]} compact={compact} /> : <SpeedDial actions={actions} />;
}

function SingleFab({ action, compact }: { action: FabAction; compact: boolean }) {
  return (
    <Animated.View
      layout={LinearTransition.duration(OPEN_MS)}
      className="absolute rounded-full bg-primary"
      style={{ right: EDGE, bottom: EDGE, height: TOUCH.fieldHeight, ...SHADOW }}
    >
      <Pressable
        onPress={action.onPress}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        className="flex-1 flex-row items-center gap-1.5 px-4"
      >
        <MaterialIcons name="add" size={24} className="text-white" />
        {!compact && (
          <Animated.View entering={FadeIn.duration(OPEN_MS)}>
            <AppText numberOfLines={1} className="pr-1 font-sans-bold text-[16px] text-white">
              {action.label}
            </AppText>
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}

function SpeedDial({ actions }: { actions: readonly FabAction[] }) {
  const [open, setOpen] = useState(false);
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, { duration: OPEN_MS });
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [open, turn]);

  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 45}deg` }] }));

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {open && (
        <Animated.View entering={FadeIn.duration(OPEN_MS)} exiting={FadeOut.duration(OPEN_MS)} style={StyleSheet.absoluteFill}>
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityLabel="Kapat"
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14, 32, 31, 0.4)' }]}
          />
        </Animated.View>
      )}
      <View pointerEvents="box-none" className="absolute items-end gap-3" style={{ right: EDGE, bottom: EDGE }}>
        {open &&
          actions.map((action, index) => (
            <Animated.View
              key={action.label}
              entering={FadeInDown.duration(OPEN_MS).delay((actions.length - 1 - index) * STAGGER_MS)}
              exiting={FadeOutDown.duration(OPEN_MS)}
            >
              <Pressable
                onPress={() => {
                  setOpen(false);
                  action.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                className="flex-row items-center gap-2 rounded-full bg-white px-4"
                style={{ height: TOUCH.closeButton, ...SHADOW }}
              >
                <ActionIcon action={action.icon} size={20} className="text-primary" />
                <AppText className="font-sans-bold text-[15px]">{action.label}</AppText>
              </Pressable>
            </Animated.View>
          ))}
        <Pressable
          onPress={() => setOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Eklemeyi kapat' : 'Ekle'}
          accessibilityState={{ expanded: open }}
          className="items-center justify-center rounded-full bg-primary"
          style={{ width: TOUCH.fieldHeight, height: TOUCH.fieldHeight, ...SHADOW }}
        >
          <Animated.View style={turned}>
            <MaterialIcons name="add" size={28} className="text-white" />
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}
