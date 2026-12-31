import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useContractClauseList } from '../../settings/ContractClausesCard';
import { PhoneSubPage } from '../PhoneSubPage';

/** Sözleşme maddeleri (tabletteki kartla aynı liste ve form). İşten açılan pencere `ClausesSheet`tir. */
export function ContractPage() {
  const { list, formBox } = useContractClauseList(useAccountReadOnly());
  return (
    <PhoneSubPage title="Sözleşme Metni">
      <AppText variant="subtitle">Bir kez yazılır, bütün sözleşmelerde kullanılır.</AppText>
      {list}
      {formBox}
    </PhoneSubPage>
  );
}
