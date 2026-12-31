import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { liveClauses, type ContractClause } from '@shared/domain/contractClause';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ContractClauseFormBox } from './ContractClauseFormBox';

type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; clause: ContractClause };

interface ClauseRowProps {
  number: number;
  clause: ContractClause;
  onEdit: () => void;
  onRemove: () => void;
  readOnly: boolean;
}

/** Tasarımdaki madde satırı (dc.html "Sözleşme Metni"): teal numara, metin tamamı, kalem ve çöp kutusu. */
function ClauseRow({ number, clause, onEdit, onRemove, readOnly }: ClauseRowProps) {
  return (
    <View
      className="flex-row items-center gap-[10px] rounded-xl border border-line-softer py-2 pl-3 pr-[10px]"
      style={{ minHeight: 64 }}
    >
      <AppText variant="measurement" className="font-num-bold text-[20px] text-primary" style={{ minWidth: 24 }}>
        {number}
      </AppText>
      <AppText variant="body" className="flex-1 text-[15.5px] leading-[20px] text-text-secondary">
        {clause.text}
      </AppText>
      {!readOnly && (
        <>
          <Pressable
            onPress={onEdit}
            accessibilityLabel={`Madde ${number} düzenle`}
            className="items-center justify-center rounded-[10px] border border-line-softer"
            style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
          >
            <MaterialIcons name="edit" size={18} className="text-text-muted" />
          </Pressable>
          <Pressable
            onPress={onRemove}
            accessibilityLabel={`Madde ${number} sil`}
            className="items-center justify-center rounded-[10px] border border-danger-border bg-danger-bg"
            style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
          >
            <MaterialIcons name="delete" size={18} className="text-danger-fg" />
          </Pressable>
        </>
      )}
    </View>
  );
}

/** "Sözleşme Metni" kartı (Sözleşme + İmza S-d). */
export function ContractClausesCard() {
  const { list, formBox } = useContractClauseList();
  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
          Sözleşme Metni
        </AppText>
        <AppText variant="body" className="flex-1 text-right font-sans-semibold text-[13.5px] text-text-muted">
          Sözleşme belgesinde bu maddeler basılır
        </AppText>
      </View>
      {list}
      {formBox}
    </View>
  );
}

/**
 * Numaralı madde listesi (numara sıradan türer), altta "+ Madde Ekle"; telefon da bunu kullanır
 * (`ClausesSheet`). Hazır madde yok; boşken açıklama metni. Silme = arşiv, onaylı. Sıra değiştirme yok.
 * Form ayrı döner: telefon onu alttan açılan pencerenin üstüne değil, yerine koyar.
 */
export function useContractClauseList(readOnly = false) {
  const allClauses = useCatalogStore((state) => state.contractClauses);
  const removeContractClause = useCatalogStore((state) => state.removeContractClause);
  const clauses = liveClauses(allClauses);

  const [form, setForm] = useState<FormState>({ kind: 'closed' });

  function confirmRemove(clause: ContractClause, number: number) {
    AppAlert.alert('Madde silinsin mi?', `Madde ${number} sözleşme metninden kalkar. Sonraki maddelerin numarası kayar.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => withCatalogMessage('contractClauses', MESSAGES.clauseDeleted, () => removeContractClause(clause.id)) },
    ]);
  }

  const formNumber =
    form.kind === 'edit' ? clauses.findIndex((clause) => clause.id === form.clause.id) + 1 : clauses.length + 1;

  const list = (
    <View className="gap-3">
      {clauses.length === 0 ? (
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Henüz madde yok. Sözleşmede basılacak maddeleri buraya ekleyin.
        </AppText>
      ) : (
        clauses.map((clause, index) => (
          <ClauseRow
            key={clause.id}
            number={index + 1}
            clause={clause}
            onEdit={() => setForm({ kind: 'edit', clause })}
            onRemove={() => confirmRemove(clause, index + 1)}
            readOnly={readOnly}
          />
        ))
      )}

      {!readOnly && (
        <Pressable
          onPress={() => setForm({ kind: 'new' })}
          accessibilityLabel="Madde Ekle"
          className="items-center justify-center rounded-xl border-2 border-dashed border-add-border bg-add-bg"
          style={{ height: TOUCH.fieldHeight }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
            + Madde Ekle
          </AppText>
        </Pressable>
      )}
    </View>
  );

  const formBox = (
    <ContractClauseFormBox
      visible={form.kind !== 'closed'}
      clause={form.kind === 'edit' ? form.clause : null}
      number={formNumber}
      onClose={() => setForm({ kind: 'closed' })}
    />
  );

  return { list, formBox, formOpen: form.kind !== 'closed' };
}
