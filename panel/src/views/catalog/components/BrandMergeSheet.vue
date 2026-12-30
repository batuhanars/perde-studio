<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { brandFabricCount, suspectBrandGroups, type Brand } from '@shared/domain/brand'
import { mergeBrandsPlan } from '@shared/domain/brandWrite'
import type { Fabric } from '@shared/domain/catalog'
import { brandMergeEntries } from '@shared/sync/brandWrite'
import { buildPushPayloadFromRows } from '@shared/sync/pushPayload'
import { mergedSupplierId } from '@shared/domain/supplier'
import { withSupplierLink } from '@shared/sync/supplierWrite'

/**
 * Markaları Birleştir (Teslim Revize BC §4, yalnız yönetici). Şüpheli gruplar listelenir (kayıt sayılarıyla), bütün
 * markalar elle de seçilebilir. En az iki marka seçilince kalacak ad sorulur ve ÖNİZLEME gösterilir; "Birleştir"e
 * basılana kadar hiçbir şey yazılmaz. Birleştirme tek işlemdir (`brandMergeEntries`): kalan marka, katılanlar
 * `deleted`, taşınan kayıtlar, ikiz düşenin yenisi arşiv. Siparişlere dokunulmaz.
 */
const props = defineProps<{
  open: boolean
  brands: readonly Brand[]
  fabrics: readonly Fabric[]
  /** Marka kimliği → tedarikçi kimliği (TD). */
  supplierLinks: ReadonlyMap<string, string>
}>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const selected = ref<string[]>([])
const keepId = ref<string | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    selected.value = []
    keepId.value = null
    write.reset()
  },
  { immediate: true },
)

const groups = computed(() => suspectBrandGroups(props.brands))
const sorted = computed(() => [...props.brands].sort((a, b) => a.name.localeCompare(b.name, 'tr')))
const chosen = computed(() => sorted.value.filter((b) => selected.value.includes(b.id)))
const effectiveKeep = computed<Brand | undefined>(() => {
  const explicit = chosen.value.find((b) => b.id === keepId.value)
  if (explicit) return explicit
  return [...chosen.value].sort(
    (a, b) =>
      brandFabricCount(props.fabrics, b) - brandFabricCount(props.fabrics, a) ||
      (a.createdAt < b.createdAt ? -1 : 1),
  )[0]
})
const plan = computed(() => {
  const keep = effectiveKeep.value
  if (keep === undefined || chosen.value.length < 2) return null
  const mergeIds = chosen.value.filter((b) => b.id !== keep.id).map((b) => b.id)
  return mergeBrandsPlan(props.brands, props.fabrics, keep.id, mergeIds, new Date().toISOString())
})

function toggle(id: string): void {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((value) => value !== id)
    : [...selected.value, id]
  keepId.value = null
}

function pickGroup(group: Brand[]): void {
  selected.value = group.map((b) => b.id)
  keepId.value = null
}

async function merge(): Promise<void> {
  const current = plan.value
  const keep = effectiveKeep.value
  if (current === null || keep === undefined || write.isPending.value) return
  const removed = props.brands.filter((b) => current.removedBrandIds.includes(b.id))
  const entries = brandMergeEntries(current, keep, removed, props.fabrics)
  // Tedarikçi çakışırsa kalan marka kazanır; kalanın hiç bilgisi yoksa katılanınki devralınır (TD).
  const inherited = mergedSupplierId(keep, removed, props.supplierLinks)
  const built = inherited === null ? null : buildPushPayloadFromRows(entries)
  try {
    await write.mutateAsync(
      built?.ok === true && inherited !== null
        ? withSupplierLink(built.payload, keep.id, inherited)
        : entries,
    )
  } catch {
    return
  }
  notifySuccess(t('feedback.brandsMerged'))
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
      <form class="flex h-full flex-col" @submit.prevent="merge">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{ $t('catalog.merge.title') }}</SheetTitle>
          <SheetDescription>{{ $t('catalog.merge.description') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-5 overflow-y-auto p-6">
          <div class="space-y-2">
            <Label>{{ $t('catalog.merge.suspects') }}</Label>
            <p v-if="groups.length === 0" class="text-muted-foreground text-sm">
              {{ $t('catalog.merge.none') }}
            </p>
            <Button
              v-for="group in groups"
              :key="group[0].id"
              type="button"
              variant="outline"
              class="h-auto w-full justify-start py-2 text-left whitespace-normal"
              @click="pickGroup(group)"
            >
              {{ group.map((b) => `${b.name} (${brandFabricCount(fabrics, b)})`).join(' · ') }}
            </Button>
          </div>

          <div class="space-y-2">
            <Label>{{ $t('catalog.merge.manual') }}</Label>
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="b in sorted"
                :key="b.id"
                type="button"
                size="sm"
                :variant="selected.includes(b.id) ? 'default' : 'outline'"
                :aria-pressed="selected.includes(b.id)"
                @click="toggle(b.id)"
              >
                {{ b.name }} ({{ brandFabricCount(fabrics, b) }})
              </Button>
            </div>
          </div>

          <fieldset v-if="chosen.length >= 2 && effectiveKeep" class="space-y-2">
            <legend class="mb-2 text-sm font-medium">{{ $t('catalog.merge.keep') }}</legend>
            <label v-for="b in chosen" :key="b.id" class="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="keep-brand"
                :value="b.id"
                :checked="b.id === effectiveKeep.id"
                @change="keepId = b.id"
              />
              <span>{{ b.name }}</span>
            </label>
          </fieldset>

          <div v-if="plan" class="space-y-1.5 text-sm">
            <p class="font-medium">
              {{ $t('catalog.merge.preview', { count: plan.moveCount, name: plan.keep.name }) }}
            </p>
            <template v-if="plan.twins.length > 0">
              <p class="text-destructive">{{ $t('catalog.merge.twins') }}</p>
              <p v-for="twin in plan.twins" :key="twin.label" class="text-destructive">
                {{ $t('catalog.merge.twinRow', { label: twin.label, count: twin.count }) }}
              </p>
            </template>
          </div>

          <AlertMessage v-if="write.error.value" variant="error">
            {{ writeErrorText(write.error.value) }}
          </AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('catalog.form.cancel') }}
          </Button>
          <Button type="submit" :disabled="plan === null || write.isPending.value">
            {{ write.isPending.value ? $t('catalog.merge.merging') : $t('catalog.merge.confirm') }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
