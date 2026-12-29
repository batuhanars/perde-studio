import { liveClauses } from '@shared/domain/contractClause';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { useContractClauseList } from '../../settings/ContractClausesCard';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';

interface ClausesSheetProps {
  onClose: () => void;
  /** Bir işten açıldıysa: en az bir madde girilince sözleşmeye geçiş düğmesi çıkar. */
  onContinue?: () => void;
}

/** Sözleşme maddeleri telefonda (tabletteki "Sözleşme Metni" kartıyla aynı liste ve form). */
export function ClausesSheet({ onClose, onContinue }: ClausesSheetProps) {
  const hasClause = useCatalogStore((state) => liveClauses(state.contractClauses).length > 0);
  const { list, formBox, formOpen } = useContractClauseList();
  // Form listenin üstüne değil yerine açılır; dar ekranda üst üste iki pencere durmaz.
  if (formOpen) return formBox;
  return (
    <BottomSheet title="Sözleşme Metni" onClose={onClose}>
      <AppText variant="subtitle">Bir kez yazılır, bütün sözleşmelerde kullanılır.</AppText>
      {list}
      {hasClause && onContinue !== undefined && <PhoneButton label="Sözleşmeye Geç" onPress={onContinue} />}
    </BottomSheet>
  );
}
