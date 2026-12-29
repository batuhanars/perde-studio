<script setup lang="ts">
import { MapPin, Phone, UserPlus } from 'lucide-vue-next'
import type { Brand } from '@shared/domain/brand'
import {
  CALENDAR_ENTRY_KINDS,
  ENTRY_NOTE_MAX,
  ENTRY_TITLE_MAX,
  isAppointment,
  normalizeCalendarEntry,
  type CalendarEntry,
  type CalendarEntryInput,
} from '@shared/domain/calendarEntry'
import { isArchived, type Customer } from '@shared/domain/customer'
import { newId } from '@shared/lib/id'
import { useCalendarActions } from '@/composables/useCalendar'
import { notifyError, notifySuccess } from '@/lib/notify'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import { ITEM_STYLE } from '../calendarItems'
import CustomerPicker from './CustomerPicker.vue'

/** Takvim kaydı ekle / düzenle. `entry` verilirse düzenleme; salt okunur hesapta alanlar pasif. */
const props = defineProps<{
  open: boolean
  entry: CalendarEntry | null
  /** Yeni kaydın günü. */
  day: string
  customers: readonly Customer[]
  brands: readonly Brand[]
  writable: boolean
}>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const NO_BRAND = '__none__'

const { t } = useI18n()
const router = useRouter()
const { save, setDone, remove } = useCalendarActions()
const createOrder = useCreateOrder()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()

const emptyForm = (): CalendarEntryInput => ({
  kind: 'measure',
  day: props.day,
  time: null,
  customerId: null,
  brandId: null,
  title: null,
  note: null,
})
const form = ref<CalendarEntryInput>(emptyForm())
/** Yeni kaydın kimliği form açılırken üretilir: yanıtı kaybolan gönderim tekrarlanınca ikinci kayıt açılmaz. */
const id = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const { entry } = props
    id.value = entry?.id ?? newId()
    form.value = entry
      ? {
          kind: entry.kind,
          day: entry.day,
          time: entry.time,
          customerId: entry.customerId,
          brandId: entry.brandId,
          title: entry.title,
          note: entry.note,
        }
      : emptyForm()
    save.reset()
  },
  { immediate: true },
)

const clean = computed(() => normalizeCalendarEntry(form.value))
const customer = computed(() => props.customers.find((c) => c.id === form.value.customerId) ?? null)
const activeBrands = computed(() =>
  props.brands
    .filter((brand) => !isArchived(brand) || brand.id === form.value.brandId)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
)
const brandChoice = computed({
  get: () => form.value.brandId ?? NO_BRAND,
  set: (value) => (form.value.brandId = value === NO_BRAND ? null : value),
})
const title = computed({
  get: () => form.value.title ?? '',
  set: (value) => (form.value.title = value),
})
const note = computed({
  get: () => form.value.note ?? '',
  set: (value) => (form.value.note = value),
})
const time = computed({
  get: () => form.value.time ?? '',
  set: (value) => (form.value.time = value || null),
})
const busy = computed(
  () =>
    save.isPending.value ||
    setDone.isPending.value ||
    remove.isPending.value ||
    createOrder.isPending.value,
)
const errorText = computed(() => (save.error.value ? writeErrorText(save.error.value) : null))

async function submit(): Promise<void> {
  if (!clean.value || busy.value || !props.writable) return
  try {
    await save.mutateAsync({ id: id.value, input: clean.value })
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t(props.entry ? 'calendar.form.saved' : 'calendar.form.added'))
  emit('update:open', false)
}

async function toggleDone(): Promise<void> {
  if (!props.entry || busy.value) return
  const done = props.entry.doneAt === null
  try {
    await setDone.mutateAsync({ id: props.entry.id, done })
  } catch (error) {
    notifyError(writeErrorText(error))
    return
  }
  notifySuccess(t(done ? 'calendar.form.doneSaved' : 'calendar.form.undoneSaved'))
  emit('update:open', false)
}

async function deleteEntry(): Promise<void> {
  if (!props.entry || busy.value) return
  const ok = await confirm({
    title: t('calendar.form.deleteTitle'),
    description: t('calendar.form.deleteDescription'),
    confirmLabel: t('calendar.form.delete'),
    cancelLabel: t('calendar.form.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(props.entry.id)
  } catch (error) {
    notifyError(writeErrorText(error))
    return
  }
  notifySuccess(t('calendar.form.deleted'))
  emit('update:open', false)
}

async function openJob(): Promise<void> {
  if (!customer.value || busy.value) return
  try {
    const orderId = await createOrder.mutateAsync(customer.value.id)
    notifySuccess(t('feedback.orderAdded'))
    await router.push({ name: 'order-measure', params: { id: orderId } })
  } catch (error) {
    notifyError(writeErrorText(error))
  }
}

const customerFormOpen = ref(false)
</script>

<template>
  <Sheet :open="open" @update:open="(value) => emit('update:open', value)">
    <SheetContent
      side="right"
      class="gap-0 p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full flex-col" @submit.prevent="submit">
        <SheetHeader class="border-b p-6">
          <SheetTitle>
            {{ $t(entry ? 'calendar.form.editTitle' : 'calendar.form.newTitle') }}
          </SheetTitle>
          <SheetDescription>{{ $t('calendar.form.description') }}</SheetDescription>
        </SheetHeader>

        <fieldset :disabled="!writable" class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="space-y-1.5">
            <p id="entry-kind" class="text-sm font-medium">{{ $t('calendar.form.kind') }}</p>
            <div class="grid grid-cols-2 gap-2" role="group" aria-labelledby="entry-kind">
              <Button
                v-for="kind in CALENDAR_ENTRY_KINDS"
                :key="kind"
                type="button"
                size="sm"
                :variant="form.kind === kind ? 'default' : 'outline'"
                :aria-pressed="form.kind === kind"
                @click="form.kind = kind"
              >
                <component :is="ITEM_STYLE[kind].icon" aria-hidden="true" />
                {{ $t(`calendar.type.${kind}`) }}
              </Button>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div class="min-w-0 space-y-1.5">
              <Label for="entry-day">{{ $t('calendar.form.day') }}</Label>
              <Input id="entry-day" v-model="form.day" type="date" />
            </div>
            <div class="min-w-0 space-y-1.5">
              <Label for="entry-time">{{ $t('calendar.form.time') }}</Label>
              <Input id="entry-time" v-model="time" type="time" />
            </div>
          </div>

          <template v-if="isAppointment(form.kind)">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label for="entry-customer">{{ $t('calendar.form.customer') }}</Label>
                <Button
                  v-if="writable"
                  type="button"
                  size="sm"
                  variant="ghost"
                  @click="customerFormOpen = true"
                >
                  <UserPlus aria-hidden="true" />{{ $t('calendar.form.newCustomer') }}
                </Button>
              </div>
              <CustomerPicker
                id="entry-customer"
                v-model="form.customerId"
                :customers="customers"
              />
            </div>
            <div v-if="customer" class="bg-muted/50 space-y-2 rounded-lg border p-3 text-sm">
              <p class="flex items-center gap-2">
                <Phone class="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <a v-if="customer.phone" :href="`tel:${customer.phone}`" class="hover:underline">
                  {{ customer.phone }}
                </a>
                <span v-else class="text-muted-foreground">{{ $t('calendar.form.noPhone') }}</span>
              </p>
              <p class="flex items-start gap-2">
                <MapPin class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span class="min-w-0 wrap-break-word">
                  {{ customer.address || $t('calendar.form.noAddress') }}
                </span>
              </p>
              <div v-if="entry" class="flex flex-wrap gap-2 pt-1">
                <Button size="sm" variant="outline" as-child>
                  <RouterLink :to="{ name: 'customer', params: { id: customer.id } }">
                    {{ $t('calendar.form.openCustomer') }}
                  </RouterLink>
                </Button>
                <Button
                  v-if="writable"
                  type="button"
                  size="sm"
                  variant="outline"
                  :disabled="busy"
                  @click="openJob"
                >
                  {{
                    $t(
                      createOrder.isPending.value
                        ? 'calendar.form.openingJob'
                        : 'calendar.form.openJob',
                    )
                  }}
                </Button>
              </div>
            </div>
          </template>

          <div v-if="form.kind === 'arrival'" class="space-y-1.5">
            <Label for="entry-brand">{{ $t('calendar.form.brand') }}</Label>
            <Select v-model="brandChoice" :disabled="!writable">
              <SelectTrigger id="entry-brand" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem :value="NO_BRAND">{{ $t('calendar.form.noBrand') }}</SelectItem>
                <SelectItem v-for="brand in activeBrands" :key="brand.id" :value="brand.id">
                  {{ brand.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div v-if="!isAppointment(form.kind)" class="space-y-1.5">
            <Label for="entry-title">
              {{
                $t(form.kind === 'arrival' ? 'calendar.form.arrivalTitle' : 'calendar.form.title')
              }}
            </Label>
            <Input
              id="entry-title"
              v-model="title"
              :maxlength="ENTRY_TITLE_MAX"
              autocomplete="off"
              :placeholder="
                form.kind === 'arrival'
                  ? $t('calendar.form.arrivalPlaceholder')
                  : $t('examples.entryTitle')
              "
            />
          </div>

          <div class="space-y-1.5">
            <Label for="entry-note">{{ $t('calendar.form.note') }}</Label>
            <TextArea
              id="entry-note"
              :placeholder="$t('examples.note')"
              v-model="note"
              rows="3"
              :maxlength="ENTRY_NOTE_MAX"
            />
          </div>

          <div v-if="entry && writable" class="flex flex-wrap gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="sm" :disabled="busy" @click="toggleDone">
              {{ $t(entry.doneAt ? 'calendar.form.markUndone' : 'calendar.form.markDone') }}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="text-destructive hover:text-destructive"
              :disabled="busy"
              @click="deleteEntry"
            >
              {{ $t('calendar.form.delete') }}
            </Button>
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </fieldset>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('calendar.form.cancel') }}
          </Button>
          <Button v-if="writable" type="submit" :disabled="clean === null || busy">
            {{ $t(save.isPending.value ? 'calendar.form.saving' : 'calendar.form.save') }}
          </Button>
        </SheetFooter>
      </form>
      <CustomerFormSheet v-model:open="customerFormOpen" @saved="form.customerId = $event" />
    </SheetContent>
  </Sheet>
</template>
