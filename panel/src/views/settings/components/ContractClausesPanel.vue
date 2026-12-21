<script setup lang="ts">
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { liveClauses, type ContractClause } from '@shared/domain/contractClause'
import { archiveContractClauseAt } from '@shared/domain/catalogSettingsWrite'
import { contractClauseWriteEntries } from '@shared/sync/catalogSettingsWrite'
import ContractClauseFormSheet from './ContractClauseFormSheet.vue'

/**
 * Sözleşme Metni sekmesi (Web D10b §3.5): tabletteki `ContractClausesCard`. Numaralı maddeler (numara canlı
 * listeden türer), "+ Madde Ekle", satırda düzenle / sil. Sil = arşiv, onaylı; sıra değiştirme yok. İmzalı
 * sözleşmeler anlık kopyayla saklandığı için madde değişikliği onları etkilemez.
 */
const props = defineProps<{ clauses: readonly ContractClause[] }>()
const { canWrite } = useSettingsWrite()
const { confirm } = useConfirm()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const formOpen = ref(false)
const editing = ref<ContractClause | null>(null)
const removeError = ref<string | null>(null)

const live = computed(() => liveClauses(props.clauses))
// Formdaki "Madde N": düzenlemede mevcut sırası, yenide sona eklenecek sıra.
const formNumber = computed(() => {
  const target = editing.value
  return target
    ? live.value.findIndex((clause) => clause.id === target.id) + 1
    : live.value.length + 1
})

function openNew(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(clause: ContractClause): void {
  editing.value = clause
  formOpen.value = true
}

async function remove(clause: ContractClause, number: number): Promise<void> {
  removeError.value = null
  const ok = await confirm({
    title: t('settings.contract.remove.title'),
    description: t('settings.contract.remove.description', { number }),
    confirmLabel: t('settings.contract.remove.confirm'),
    cancelLabel: t('settings.contract.remove.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await write.mutateAsync(
      contractClauseWriteEntries(archiveContractClauseAt(clause, new Date().toISOString()), clause),
    )
  } catch (error) {
    removeError.value = writeErrorText(error)
  }
}
</script>

<template>
  <Card class="space-y-3 p-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('settings.contract.title') }}
      </h3>
      <p class="text-muted-foreground text-sm">{{ $t('settings.contract.subtitle') }}</p>
    </div>

    <p v-if="live.length === 0" class="text-muted-foreground text-sm">
      {{ $t('settings.contract.empty') }}
    </p>
    <ol v-else class="space-y-2">
      <li
        v-for="(clause, index) in live"
        :key="clause.id"
        class="flex min-h-14 items-center gap-3 rounded-xl border py-2 pr-2 pl-3"
      >
        <span class="text-primary w-6 text-lg font-bold tabular-nums">{{ index + 1 }}</span>
        <span class="text-muted-foreground min-w-0 flex-1 text-sm whitespace-pre-line">{{
          clause.text
        }}</span>
        <template v-if="canWrite">
          <Button
            variant="outline"
            size="icon"
            :aria-label="$t('settings.contract.edit', { number: index + 1 })"
            @click="openEdit(clause)"
          >
            <Pencil class="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            class="text-destructive"
            :aria-label="$t('settings.contract.delete', { number: index + 1 })"
            @click="remove(clause, index + 1)"
          >
            <Trash2 class="size-4" aria-hidden="true" />
          </Button>
        </template>
      </li>
    </ol>

    <AlertMessage v-if="removeError" variant="error">{{ removeError }}</AlertMessage>

    <Button v-if="canWrite" variant="outline" class="w-full border-dashed" @click="openNew">
      <Plus aria-hidden="true" />{{ $t('settings.contract.add') }}
    </Button>

    <ContractClauseFormSheet
      v-model:open="formOpen"
      :clause="editing"
      :existing="clauses"
      :number="formNumber"
    />
  </Card>
</template>
