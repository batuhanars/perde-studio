<script setup lang="ts">
import { installationDayText } from '@shared/domain/installation'
import type { Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import { useInstallation } from '@/composables/useInstallation'

/** İş özetinin montaj bölümü (§5); tam ve sade görünüm aynısını kullanır. */
const props = defineProps<{
  order: Order
  state: PersistedState
  edit: ReturnType<typeof useOrderEdit>
}>()

const {
  section,
  disabled,
  pickerOpen,
  day,
  time,
  openPicker,
  closePicker,
  saveDay,
  complete,
  reopen,
} = useInstallation(() => props)

const phase = computed(() => section.value.state)
const writable = computed(() => section.value.writable)
const dayText = computed(() => installationDayText(props.order))
/** Gün beklemeden bitirme yolları. */
const early = computed(() => ['ready', 'unplanned', 'scheduled'].includes(phase.value))
const visible = computed(() => {
  if (phase.value === 'none') return false
  return phase.value !== 'completed' || writable.value || props.order.installationOn !== null
})
</script>

<template>
  <section v-if="visible" class="space-y-3" :aria-label="$t('records.order.installation.title')">
    <h2 class="text-foreground text-[1.0625rem] font-bold">
      {{ $t('records.order.installation.title') }}
    </h2>

    <div
      v-if="phase === 'ready'"
      class="border-alert-success-border bg-alert-success-bg space-y-3 rounded-lg border p-3"
    >
      <p class="text-alert-success text-sm font-semibold">
        {{ $t('records.order.installation.ready') }}
      </p>
      <Button class="h-11 w-full" :disabled="disabled" @click="openPicker()">
        {{ $t('records.order.installation.set') }}
      </Button>
    </div>

    <Button
      v-else-if="phase === 'unplanned'"
      variant="outline"
      class="h-11 w-full"
      :disabled="disabled"
      @click="openPicker()"
    >
      {{ $t('records.order.installation.set') }}
    </Button>

    <div
      v-else-if="phase === 'scheduled'"
      class="flex flex-wrap items-center justify-between gap-3"
    >
      <p class="text-foreground font-semibold tabular-nums">
        {{ $t('records.order.installation.on', { date: dayText }) }}
      </p>
      <Button
        variant="outline"
        class="h-11"
        :disabled="disabled"
        @click="openPicker(order.installationOn ?? '', order.installationTime ?? '')"
      >
        {{ $t('records.order.installation.change') }}
      </Button>
    </div>

    <div
      v-else-if="phase === 'due'"
      class="border-alert-warning-border bg-alert-warning-bg space-y-3 rounded-lg border p-3"
    >
      <p class="text-alert-warning font-semibold">
        {{ $t('records.order.installation.question') }}
        <span class="block text-sm tabular-nums">
          {{ $t('records.order.installation.on', { date: dayText }) }}
        </span>
      </p>
      <div class="grid gap-2">
        <Button class="h-11" :disabled="disabled" @click="complete('installed', true)">
          {{ $t('records.order.installation.yes') }}
        </Button>
        <Button variant="outline" class="h-11" :disabled="disabled" @click="openPicker()">
          {{ $t('records.order.installation.no') }}
        </Button>
      </div>
    </div>

    <p v-else-if="order.installationOn !== null" class="text-muted-foreground text-sm tabular-nums">
      {{ $t('records.order.installation.on', { date: dayText }) }}
    </p>

    <div v-if="writable && (early || phase === 'due')" class="grid grid-cols-[auto_1fr] gap-2">
      <Button
        v-if="early"
        variant="outline"
        class="h-11 px-3"
        :disabled="disabled"
        @click="complete('installed', false)"
      >
        {{ $t('records.order.installation.done') }}
      </Button>
      <Button
        variant="outline"
        class="h-11 px-3"
        :class="!early && 'col-span-2'"
        :disabled="disabled"
        @click="complete('delivered', false)"
      >
        {{ $t('records.order.installation.delivered') }}
      </Button>
    </div>

    <Button
      v-if="phase === 'completed' && writable"
      variant="outline"
      class="h-11 w-full"
      :disabled="disabled"
      @click="reopen"
    >
      {{ $t('records.order.installation.reopen') }}
    </Button>

    <AlertDialog :open="pickerOpen" @update:open="$event || closePicker()">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ $t('records.order.installation.pickerTitle') }}</AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('records.order.installation.pickerBody') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div class="space-y-2">
          <Label for="installation-day">{{ $t('records.order.installation.day') }}</Label>
          <DatePicker id="installation-day" v-model="day" class="h-11" />
          <Label for="installation-time">{{ $t('calendar.form.time') }}</Label>
          <TimePicker id="installation-time" v-model="time" clearable class="h-11" />
          <Button
            variant="outline"
            class="h-11 w-full whitespace-normal"
            :disabled="disabled"
            @click="saveDay(null)"
          >
            {{ $t('records.order.installation.unknown') }}
          </Button>
        </div>
        <AlertDialogFooter>
          <Button variant="outline" :disabled="edit.busy.value" @click="closePicker">
            {{ $t('records.order.installation.cancel') }}
          </Button>
          <Button :disabled="day === '' || disabled" @click="saveDay(day)">
            {{ $t('records.order.installation.save') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>
</template>
