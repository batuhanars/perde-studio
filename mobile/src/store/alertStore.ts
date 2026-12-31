import { create } from 'zustand';

export interface AlertButton {
  text: string;
  /** `cancel`: geri tuşu da bunu seçer. `destructive`: kırmızı. */
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface AlertRequest {
  id: number;
  title: string;
  message?: string;
  buttons: readonly AlertButton[];
}

const DEFAULT_BUTTONS: readonly AlertButton[] = [{ text: 'Tamam' }];
let lastId = 0;

/** Bekleyen onay ve uyarı kutuları; ilk sıradaki gösterilir (`AlertHost`). */
export const useAlertStore = create<{ queue: readonly AlertRequest[] }>(() => ({ queue: [] }));

/**
 * Uygulamanın kendi onay/uyarı kutusu. Sistem kutusu cihazın koyu temasını aldığından düğmeleri okunmuyordu.
 * İmza react-native `Alert.alert` ile aynıdır.
 */
export const AppAlert = {
  alert(title: string, message?: string, buttons: readonly AlertButton[] = DEFAULT_BUTTONS): void {
    lastId += 1;
    const request: AlertRequest = { id: lastId, title, message, buttons: buttons.length > 0 ? buttons : DEFAULT_BUTTONS };
    useAlertStore.setState(({ queue }) => ({ queue: [...queue, request] }));
  },
};

/** Kutuyu kapatır, sonra düğmenin işini yapar. Kapanmış kutuya gelen ikinci dokunuş yok sayılır. */
export function answerAlert(id: number, button?: AlertButton): void {
  if (!useAlertStore.getState().queue.some((request) => request.id === id)) return;
  useAlertStore.setState(({ queue }) => ({ queue: queue.filter((request) => request.id !== id) }));
  button?.onPress?.();
}

/** Geri tuşunun karşılığı: Vazgeç, o yoksa tek düğme. İkisi de değilse kutu açık kalır. */
export function backButtonOf(buttons: readonly AlertButton[]): AlertButton | undefined {
  return buttons.find((button) => button.style === 'cancel') ?? (buttons.length === 1 ? buttons[0] : undefined);
}
