<script setup lang="ts">
import { EllipsisVertical, Plus } from 'lucide-vue-next'
import { formatPleatRatio, pleatTypesNewestFirst, type PleatType } from '@shared/domain/catalog'
import { archivePleatTypeAt } from '@shared/domain/catalogSettingsWrite'
import { pleatTypeWriteEntries } from '@shared/sync/catalogSettingsWrite'
import PleatTypeFormSheet from './PleatTypeFormSheet.vue'

/**
 * Pile Türleri sekmesi (Web D10b §3.2): tabletteki `PleatTypesCard`. Satırlar en yeni üstte (tabletle aynı),
 * arşivliler görünmez. Ekle / düzenle yalnız yönetici ve (`useSettingsWrite`); kaldır = arşiv, onaylı.
 */
const props = defineProps<{ pleatTypes: readonly PleatType[] }>()
const { canWrite } = useSettingsWrite()
const { confirm } = useConfirm()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const formOpen = ref(false)
const editing = ref<PleatType | null>(null)
const removeError = ref<string | null>(null)

const rows = computed(() =>
  pleatTypesNewestFirst(props.pleatTypes.filter((pleat) => pleat.archivedAt === null)),
)

function openNew(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(pleat: PleatType): void {
  editing.value = pleat
  formOpen.value = true
}

async function remove(pleat: PleatType): Promise<void> {
  removeError.value = null
  const ok = await confirm({
    title: t('settings.pleat.remove.title'),
    description: t('settings.pleat.remove.description', { name: pleat.name }),
    confirmLabel: t('settings.pleat.remove.confirm'),
    cancelLabel: t('settings.pleat.remove.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await write.mutateAsync(
      pleatTypeWriteEntries(archivePleatTypeAt(pleat, new Date().toISOString()), pleat),
    )
  } catch (error) {
    removeError.value = writeErrorText(error)
  }
}
</script>

<template>
  <Card class="space-y-3 p-5">
    <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ $t('settings.pleat.title') }}
    </h3>

    <p v-if="rows.length === 0" class="text-muted-foreground text-sm">
      {{ $t('settings.pleat.empty') }}
    </p>
    <ul v-else class="space-y-2">
      <li
        v-for="pleat in rows"
        :key="pleat.id"
        class="flex min-h-14 items-center gap-3 rounded-xl border px-3"
      >
        <span class="min-w-0 flex-1 truncate font-semibold">{{ pleat.name }}</span>
        <span class="text-primary text-lg font-bold tabular-nums">{{
          formatPleatRatio(pleat.ratio)
        }}</span>
        <DropdownMenu v-if="canWrite">
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon"
              :aria-label="$t('settings.pleat.rowMenu', { name: pleat.name })"
            >
              <EllipsisVertical class="size-[18px]" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem @select="openEdit(pleat)">{{
              $t('settings.pleat.edit')
            }}</DropdownMenuItem>
            <DropdownMenuItem class="text-destructive" @select="remove(pleat)">
              {{ $t('settings.pleat.remove.action') }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    </ul>

    <AlertMessage v-if="removeError" variant="error">{{ removeError }}</AlertMessage>

    <Button v-if="canWrite" variant="outline" class="w-full border-dashed" @click="openNew">
      <Plus aria-hidden="true" />{{ $t('settings.pleat.add') }}
    </Button>

    <PleatTypeFormSheet v-model:open="formOpen" :pleat="editing" :existing="pleatTypes" />
  </Card>
</template>
