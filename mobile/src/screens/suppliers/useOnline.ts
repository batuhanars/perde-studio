import * as Network from 'expo-network';
import { useEffect, useState } from 'react';

/** İnternet var mı (sistem bildirimi; sorgu yok). Bilinmiyorken "var" sayılır: asıl cevabı istek verir. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let alive = true;
    void Network.getNetworkStateAsync()
      .then((state) => alive && setOnline(state.isConnected !== false))
      .catch(() => {});
    const subscription = Network.addNetworkStateListener((state) => setOnline(state.isConnected !== false));
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return online;
}
