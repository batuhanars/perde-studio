import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { createSignature, isSignatureValid, type Signature } from '../../../domain/signature';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { InkSurface } from './InkSurface';
import { createInkModel } from './inkModel';

/** Tasarım: imza alanı 1132x420 (dc.html "İMZA MODALI"); oran olarak alınır. */
const AREA_ASPECT = 1132 / 420;

interface SignaturePadProps {
  visible: boolean;
  /** "Müşteri İmzası" / "Satıcı İmzası". */
  title: string;
  /** "<ad> · Sipariş #N · <Genel Toplam> · Ölçüler teyit edilmiştir." */
  subtitle: string;
  onCancel: () => void;
  onConfirm: (signature: Signature) => void;
}

interface PadBodyProps extends Omit<SignaturePadProps, 'visible'> {
  cardWidth: number;
}

function SignaturePadBody({ title, subtitle, onCancel, onConfirm, cardWidth }: PadBodyProps) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [valid, setValid] = useState(false);
  const areaRef = useRef(area);
  areaRef.current = area;

  // Ink bir kez kurulur; geçerlilik yalnız eşik geçilince state'i değiştirir (hareket başına render yok).
  const ink = useMemo(
    () =>
      createInkModel((model) => {
        const { width, height } = areaRef.current;
        setValid(isSignatureValid(createSignature(width, height, model.strokes)));
      }),
    [],
  );
  useEffect(() => () => ink.dispose(), [ink]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => ink.beginStroke(event.nativeEvent.locationX, event.nativeEvent.locationY),
        onPanResponderMove: (event) => ink.extendStroke(event.nativeEvent.locationX, event.nativeEvent.locationY),
      }),
    [ink],
  );

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setArea((current) => (current.width === width && current.height === height ? current : { width, height }));
  }

  function handleConfirm() {
    const signature = createSignature(area.width, area.height, ink.strokes);
    if (isSignatureValid(signature)) onConfirm(signature);
  }

  return (
    <View className="overflow-hidden rounded-[18px] bg-white" style={{ width: cardWidth }}>
      <View className="flex-row items-center justify-between gap-3 border-b border-line-faint px-6 pb-3.5 pt-[18px]">
        <View className="flex-1 gap-0.5">
          <AppText variant="title" className="text-[22px]">
            {title}
          </AppText>
          <AppText variant="body" className="font-sans-medium text-[14.5px] text-text-muted">
            {subtitle}
          </AppText>
        </View>
        <Pressable
          onPress={onCancel}
          accessibilityLabel="Kapat"
          className="items-center justify-center rounded-xl border border-line"
          style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
        >
          <MaterialIcons name="close" size={22} className="text-text-secondary" />
        </Pressable>
      </View>

      <View className="px-6 py-[22px]">
        <View
          className="overflow-hidden rounded-[14px] border-2 border-line bg-white"
          style={{ aspectRatio: AREA_ASPECT, width: '100%' }}
          onLayout={handleLayout}
          accessibilityLabel="İmza alanı"
        >
          {area.width > 0 && <InkSurface ink={ink} width={area.width} height={area.height} />}
          <View className="absolute h-px bg-line-softer" style={{ left: '5%', right: '5%', bottom: '15%' }} pointerEvents="none" />
          <AppText
            variant="body"
            className="absolute text-center font-sans-semibold text-[15px] text-hint-muted"
            style={{ left: 0, right: 0, bottom: '5%' }}
            pointerEvents="none"
          >
            Parmağınızla ya da kalemle imzalayın
          </AppText>
          {/* Dokunma katmanı: en üstte, çocuksuz; locationX/Y hep bu alana göre. */}
          <View className="absolute inset-0" {...responder.panHandlers} />
        </View>
      </View>

      <View className="flex-row items-center justify-between gap-3 px-6 pb-[22px]">
        <Pressable
          onPress={() => {
            ink.clear();
            setValid(false);
          }}
          accessibilityLabel="Temizle"
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-7"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-text-secondary">
            Temizle
          </AppText>
        </Pressable>
        <View className="flex-row gap-3">
          <Pressable
            onPress={onCancel}
            accessibilityLabel="Vazgeç"
            className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-6"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-semibold text-[17px] text-text-secondary">
              Vazgeç
            </AppText>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            disabled={!valid}
            accessibilityLabel="Onayla"
            accessibilityState={{ disabled: !valid }}
            className={`items-center justify-center rounded-xl px-10 ${valid ? 'bg-primary' : 'bg-primary/40'}`}
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-[19px] text-white">
              Onayla
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * İmza modalı (Sözleşme + İmza S-h): tam ekran kaplama, geniş beyaz imza alanı,
 * altında taban çizgisi ve ipucu. Kalem (Apple Pencil) dokunma olarak gelir,
 * ayrım yapılmaz. "Onayla" boşta ve çok kısa çizgide pasif. Gövde yalnız açıkken
 * mount edilir: her açılış temiz alan.
 */
export function SignaturePad({ visible, title, subtitle, onCancel, onConfirm }: SignaturePadProps) {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = clampWidth(screenWidth, LAYOUT.signatureModal);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} supportedOrientations={['landscape', 'portrait']}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-overlay/55 p-4">
          <SignaturePadBody title={title} subtitle={subtitle} onCancel={onCancel} onConfirm={onConfirm} cardWidth={cardWidth} />
        </View>
      )}
    </Modal>
  );
}
