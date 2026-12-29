<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import type { ContractClause } from '@shared/domain/contractClause'
import { createContractClause, editContractClause } from '@shared/domain/catalogSettingsWrite'
import { newId } from '@shared/lib/id'
import { contractClauseWriteEntries } from '@shared/sync/catalogSettingsWrite'

/**
 * Sözleşme maddesi ekle / düzenle formu (Web D10b §3.5): tek çok satırlı alan, Enter satır ekler. Metin
 * kırpıldıktan sonra boşsa Kaydet pasif (boş madde saklanmaz); kural `createContractClause` / `editContractClause`.
 */
const props = defineProps<{
  open: boolean
  clause?: ContractClause | null
  /** Sıra için firmanın tüm maddeleri (arşivliler dahil). */
  existing: readonly ContractClause[]
  /** "Madde N" etiketindeki numara. */
  number: number
}>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const text = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    text.value = props.clause?.text ?? ''
    write.reset()
  },
  { immediate: true },
)

const canSave = computed(() => text.value.trim() !== '')
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

async function save(): Promise<void> {
  if (!canSave.value || write.isPending.value) return
  const previous = props.clause ?? undefined
  const outcome = previous
    ? editContractClause(previous, text.value)
    : createContractClause(text.value, props.existing, newId())
  if (!outcome.ok) return
  try {
    await write.mutateAsync(contractClauseWriteEntries(outcome.clause, previous))
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(previous ? 'feedback.clauseSaved' : 'feedback.clauseAdded'))
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => emit('update:open', value)">
    <SheetContent
      side="right"
      class="gap-0 p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full flex-col" @submit.prevent="save">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{
            clause ? $t('settings.contract.editTitle') : $t('settings.contract.newTitle')
          }}</SheetTitle>
          <SheetDescription>{{ $t('settings.contract.formDescription') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="clause-text">{{ $t('settings.contract.clauseLabel', { number }) }}</Label>
            <textarea
              id="clause-text"
              :placeholder="$t('examples.clause')"
              v-model="text"
              rows="8"
              autofocus
              class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
            />
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('settings.contract.cancel') }}
          </Button>
          <Button type="submit" :disabled="!canSave || write.isPending.value">
            {{
              write.isPending.value ? $t('settings.contract.saving') : $t('settings.contract.save')
            }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
