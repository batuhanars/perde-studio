import { Pressable, View } from 'react-native';

import type { DeliveryJob, DeliveryState, InstallationRow } from '@shared/domain/deliveryCalendar';
import { formatOrderNumber } from '@shared/domain/order';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { CallButton } from './CallButton';

const STATE_TEXT: Record<DeliveryState, string> = { overdue: 'teslim günü geçti', open: 'teslim edilecek', completed: 'tamamlandı' };

/** Montaj satırının sözü: gün gelmiş ve iş bitmemişse soru. */
function installationText(state: DeliveryState, asking: boolean): string {
  if (state === 'completed') return 'tamamlandı';
  return asking ? 'Montaj yapıldı mı?' : 'montaj yapılacak';
}

interface DeliveryListProps {
  /** Montaj satırlarında saat ve telefon da vardır. */
  jobs: readonly (DeliveryJob & Partial<Pick<InstallationRow, 'time' | 'phone'>>)[];
  onOpen: (orderId: string) => void;
  /** Verilirse liste montaj günüdür; `due`: gün bugün ya da geçmiş. */
  installation?: { due: boolean };
}

/** Seçili günün teslim ya da montaj işleri; dokununca iş sayfası. */
export function DeliveryList({ jobs, onOpen, installation }: DeliveryListProps) {
  return (
    <View>
      {jobs.map((job) => (
        <View key={job.orderId} className="flex-row items-center gap-2 border-b border-line">
          <Pressable
            onPress={() => onOpen(job.orderId)}
            accessibilityRole="button"
            className={`flex-1 flex-row items-center gap-3 py-2 ${job.state === 'completed' ? 'opacity-50' : ''}`}
            style={{ minHeight: TOUCH.fieldHeight }}
          >
            {job.time != null && <AppText className="min-w-[52px] font-num-bold text-[20px]">{job.time}</AppText>}
            <View className="flex-1">
              <AppText className="font-sans-bold text-[16px]">
                {installation === undefined ? (job.customerName ?? '—') : `Montaj · ${job.customerName ?? '—'}`}
              </AppText>
              <AppText
                variant="subtitle"
                className={job.state !== 'completed' && (installation?.due ?? job.state === 'overdue') ? 'text-eksik-dark' : ''}
              >
                {`İş ${formatOrderNumber(job.number)} · ${
                  installation === undefined ? STATE_TEXT[job.state] : installationText(job.state, installation.due)
                }`}
              </AppText>
            </View>
            <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
          </Pressable>
          {job.phone != null && <CallButton name={job.customerName ?? '—'} phone={job.phone} />}
        </View>
      ))}
    </View>
  );
}
