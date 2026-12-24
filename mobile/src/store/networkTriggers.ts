import * as Network from 'expo-network';
import { AppState } from 'react-native';

import { AUTH_ENABLED } from '../remote/config';
import { isSyncEligible, useSyncStore } from './syncStore';

/** Ağ olayından sonra beklenen süre: Android olayı, bağlantı kullanılabilir olmadan önce de gönderebiliyor. */
export const NETWORK_SETTLE_MS = 2000;
/** Bağlantı var görünüp tur yine "internet yok" bitirse yeniden deneme araları (modem yeni açılmış olabilir). */
export const NETWORK_RETRY_MS = [10_000, 30_000] as const;

/**
 * İnternet dönünce eşitleme: bekleyen kayıtlar kullanıcı bir şey yapmadan gider. Sistemin ağ bildirimini dinler;
 * periyodik sorgu yok, yeniden deneme sayılıdır. Yalnız kopma görüldüyse ya da son tur internetsiz bittiyse çalışır:
 * Wi-Fi ↔ mobil geçişi boşuna eşitleme başlatmaz. Uygulama arkadayken çalışmaz; öne geliş turu `syncTriggers`ta.
 */
export function startNetworkTriggers(): () => void {
  if (!AUTH_ENABLED) return () => {};

  let disconnected = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function schedule(delay: number, attempt: number): void {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void check(attempt);
    }, delay);
  }

  async function check(attempt: number): Promise<void> {
    const state = await Network.getNetworkStateAsync().catch(() => null);
    // Bekleme sırasında yeni olay geldiyse onun denetimi geçerli.
    if (stopped || timer !== null) return;
    if (state === null || state.isConnected !== true) {
      disconnected = true;
      return;
    }
    if (AppState.currentState !== 'active' || !isSyncEligible()) return;
    if (!disconnected && useSyncStore.getState().status !== 'offline') return;

    await useSyncStore.getState().syncNow();
    if (stopped || timer !== null) return;
    if (useSyncStore.getState().status !== 'offline') {
      disconnected = false;
      return;
    }
    const delay = NETWORK_RETRY_MS[attempt];
    if (delay !== undefined) schedule(delay, attempt + 1);
  }

  const subscription = Network.addNetworkStateListener((state) => {
    if (state.isConnected === false) disconnected = true;
    schedule(NETWORK_SETTLE_MS, 0);
  });

  return () => {
    stopped = true;
    subscription.remove();
    if (timer !== null) clearTimeout(timer);
  };
}
