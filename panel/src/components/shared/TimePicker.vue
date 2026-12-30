<script setup lang="ts">
import { Clock, X } from 'lucide-vue-next'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { cn } from '@/lib/utils'

/** Saat seçici: solda saat, sağda dakika. Değer `HH:MM`, boş = `''`. Dakikaya basınca kapanır. */
defineOptions({ inheritAttrs: false })
defineProps<{
  id?: string
  clearable?: boolean
  disabled?: boolean
}>()
const model = defineModel<string>({ required: true })

const MINUTE_STEP = 5
const two = (value: number) => String(value).padStart(2, '0')
const HOURS = Array.from({ length: 24 }, (_, index) => two(index))
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, index) => two(index * MINUTE_STEP))

const open = ref(false)
const valueId = useId()
const hour = computed(() => model.value.slice(0, 2))
const minute = computed(() => model.value.slice(3, 5))

function pickHour(value: string): void {
  model.value = `${value}:${minute.value || '00'}`
}
function pickMinute(value: string): void {
  model.value = `${hour.value || '09'}:${value}`
  open.value = false
}
</script>

<template>
  <div class="flex min-w-0 items-center gap-1">
    <PopoverRoot v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          :disabled="disabled"
          :aria-describedby="valueId"
          v-bind="$attrs"
          :class="
            cn(
              'min-w-0 flex-1 justify-start font-normal',
              !model && 'text-muted-foreground',
              $attrs.class as string | undefined,
            )
          "
        >
          <Clock class="text-muted-foreground" aria-hidden="true" />
          <span :id="valueId" class="truncate tabular-nums">
            {{ model || $t('timePicker.placeholder') }}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="4"
          :collision-padding="8"
          :aria-label="$t('timePicker.label')"
          class="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-50 flex max-h-(--reka-popover-content-available-height) gap-3 overflow-y-auto rounded-md border p-3 shadow-md motion-reduce:animate-none"
        >
          <div role="group" :aria-label="$t('timePicker.hour')">
            <p class="text-muted-foreground mb-2 text-center text-xs">
              {{ $t('timePicker.hour') }}
            </p>
            <div class="grid grid-cols-4 gap-1">
              <Button
                v-for="value in HOURS"
                :key="value"
                type="button"
                size="sm"
                class="w-9 px-0 tabular-nums"
                :variant="hour === value ? 'default' : 'ghost'"
                :aria-pressed="hour === value"
                @click="pickHour(value)"
              >
                {{ value }}
              </Button>
            </div>
          </div>
          <div class="border-l pl-3" role="group" :aria-label="$t('timePicker.minute')">
            <p class="text-muted-foreground mb-2 text-center text-xs">
              {{ $t('timePicker.minute') }}
            </p>
            <div class="grid grid-cols-2 gap-1">
              <Button
                v-for="value in MINUTES"
                :key="value"
                type="button"
                size="sm"
                class="w-9 px-0 tabular-nums"
                :variant="minute === value ? 'default' : 'ghost'"
                :aria-pressed="minute === value"
                @click="pickMinute(value)"
              >
                {{ value }}
              </Button>
            </div>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
    <Button
      v-if="clearable && model && !disabled"
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="$t('timePicker.clear')"
      @click="model = ''"
    >
      <X aria-hidden="true" />
    </Button>
  </div>
</template>
