import { create } from 'zustand';

export const MESSAGE_MS = 2_500;

interface MessageStore {
  /** `id`: aynı söz üst üste gelince de yeni mesaj sayılır. */
  message: { id: number; text: string } | null;
  hide: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let lastId = 0;

function stopTimer(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

export const useMessageStore = create<MessageStore>((set) => ({
  message: null,
  hide: () => {
    stopTimer();
    set({ message: null });
  },
}));

/** Kısa işlem mesajı: yenisi öncekinin yerine geçer, sıra birikmez. */
export function showMessage(text: string): void {
  stopTimer();
  lastId += 1;
  useMessageStore.setState({ message: { id: lastId, text } });
  timer = setTimeout(() => useMessageStore.getState().hide(), MESSAGE_MS);
}

/** Kayıt içerik olarak değişti mi; listelerde yalnız farklı nesneler karşılaştırılır. */
function differs(before: unknown, after: unknown): boolean {
  if (Object.is(before, after)) return false;
  if (Array.isArray(before) && Array.isArray(after)) {
    return before.length !== after.length || before.some((item, index) => differs(item, after[index]));
  }
  return JSON.stringify(before) !== JSON.stringify(after);
}

/**
 * Eylemi çalıştırır; `read`in gösterdiği kayıt değiştiyse mesajı gösterir. Reddedilen (salt okunur, tutuş, kilit)
 * ya da hiçbir şey değiştirmeyen eylemde mesaj çıkmaz. Eylemin sonucunu aynen döndürür.
 */
export function withMessage<T>(text: string, read: () => unknown, action: () => T): T {
  const before = read();
  const result = action();
  if (differs(before, read())) showMessage(text);
  return result;
}
