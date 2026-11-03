import { useState } from 'react';
import { View } from 'react-native';

import { ScreenTopBar } from '../shell/ScreenTopBar';
import { CatalogPanel } from './CatalogPanel';

/**
 * Katalog ekranı (Fiyat contract §5b, F1-6; Teslim K2: beş gruplu): üst şerit +
 * seçili sekmenin özeti ve gövde `CatalogPanel`. Ölçü ekranındaki `CatalogModal`
 * aynı paneli kullanır.
 */
export function CatalogScreen() {
  const [summary, setSummary] = useState('');

  return (
    <View className="flex-1">
      <ScreenTopBar title="Katalog" subtitle={summary} />
      <CatalogPanel onSummaryChange={setSummary} />
    </View>
  );
}
