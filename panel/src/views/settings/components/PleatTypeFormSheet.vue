<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import type { PleatType } from '@shared/domain/catalog'
import { createPleatType, editPleatType } from '@shared/domain/catalogSettingsWrite'
import { newId } from '@shared/lib/id'
import { pleatTypeWriteEntries } from '@shared/sync/catalogSettingsWrite'

/**
 * Pile türü ekle / düzenle formu (Web D10b §3.2): Ad + Katsayı. Kurallar tabletle aynı saf fonksiyonlardan
 * (`createPleatType` / `editPleatType`): boş ad, sıfırdan büyük olmayan katsayı (virgül kabul, `parseNum`) ve
 * mükerrer ad doğrulayıcının metniyle formda gösterilir.
 */
const props = defineProps<{
  open: boolean
  pleat?: PleatType | null
  /** Mükerrer denetimi için firmanın tüm pile türleri (arşivliler dahil, sıra için). */
  existing: readonly PleatType[]
  /** Kaldırma formun içinde (telefon); tam panelde satır menüsünde. */
  removable?: boolean
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; saved: [pleat: PleatType] }>()
const removePleat = useRemovePleatType()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const name = ref('')
const ratioText = ref('')
const ruleError = ref<string | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    name.value = props.pleat?.name ?? ''
    ratioText.value = props.pleat ? String(props.pleat.ratio).replace('.', ',') : ''
    ruleError.value = null
    write.reset()
  },
  { immediate: true },
)

const errorText = computed(
  () => ruleError.value ?? (write.error.value ? writeErrorText(write.error.value) : null),
)

async function save(): Promise<void> {
  if (write.isPending.value) return
  const previous = props.pleat ?? undefined
  const outcome = previous
    ? editPleatType(previous, name.value, ratioText.value, props.existing)
    : createPleatType(name.value, ratioText.value, props.existing, newId())
  if (!outcome.ok) {
    ruleError.value = outcome.error
    return
  }
  try {
    await write.mutateAsync(pleatTypeWriteEntries(outcome.pleat, previous))
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(previous ? 'feedback.pleatSaved' : 'feedback.pleatAdded'))
  emit('update:open', false)
  emit('saved', outcome.pleat)
}

async function remove(): Promise<void> {
  if (props.pleat && (await removePleat(props.pleat))) emit('update:open', false)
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
            pleat ? $t('settings.pleat.editTitle') : $t('settings.pleat.newTitle')
          }}</SheetTitle>
          <SheetDescription>{{ $t('settings.pleat.formDescription') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <Label for="pleat-name">{{ $t('settings.pleat.name') }}</Label>
            <Input
              id="pleat-name"
              :placeholder="$t('examples.pleat')"
              v-model="name"
              autocomplete="off"
              autofocus
              @input="ruleError = null"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="pleat-ratio">{{ $t('settings.pleat.ratio') }}</Label>
            <Input
              id="pleat-ratio"
              v-model="ratioText"
              inputmode="decimal"
              autocomplete="off"
              @input="ruleError = null"
            />
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
          <Button
            v-if="removable && pleat"
            type="button"
            variant="destructive-outline"
            class="w-full"
            @click="remove"
          >
            {{ $t('settings.pleat.remove.action') }}
          </Button>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('settings.pleat.cancel') }}
          </Button>
          <Button type="submit" :disabled="write.isPending.value">
            {{ write.isPending.value ? $t('settings.pleat.saving') : $t('settings.pleat.save') }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
