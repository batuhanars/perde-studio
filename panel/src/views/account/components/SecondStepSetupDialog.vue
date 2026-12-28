<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import type { SecondStepSetup } from '@/lib/secondStepApi'

/** Telefon ekleme: ad → kare kod + 6 haneli kod. Anahtar yalnız bu pencerede durur. */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; added: [] }>()

const name = ref('')
const setup = ref<SecondStepSetup | null>(null)
const starting = ref(false)
const startError = ref<string | null>(null)

const { code, busy, errorText, isComplete, send, clear, messageOf } = useSecondStepCode(
  async (value) => {
    if (!setup.value) return
    await api.secondStep.confirm(setup.value.id, value)
    emit('added')
    emit('update:open', false)
  },
)

watch(
  () => props.open,
  () => {
    name.value = ''
    setup.value = null
    startError.value = null
    clear()
  },
)

async function start(): Promise<void> {
  if (!name.value.trim() || starting.value) return
  starting.value = true
  startError.value = null
  try {
    const next = await api.secondStep.start(name.value.trim())
    // Beklerken pencere kapandıysa anahtar bellekte kalmaz.
    if (props.open) setup.value = next
  } catch (error) {
    startError.value = messageOf(error)
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogTitle class="text-lg font-semibold">{{ $t('secondStep.setupTitle') }}</DialogTitle>
      <DialogDescription class="text-muted-foreground text-sm">
        {{ $t('secondStep.setupText') }}
      </DialogDescription>
      <form v-if="!setup" class="space-y-4" novalidate @submit.prevent="start">
        <div class="space-y-1.5">
          <Label for="second-step-name">{{ $t('secondStep.name') }}</Label>
          <Input
            id="second-step-name"
            v-model="name"
            maxlength="40"
            autocomplete="off"
            :placeholder="$t('secondStep.namePlaceholder')"
          />
        </div>
        <AlertMessage v-if="startError" variant="error">{{ startError }}</AlertMessage>
        <Button type="submit" class="w-full font-semibold" :disabled="!name.trim() || starting">
          {{ starting ? $t('common.loading') : $t('secondStep.start') }}
        </Button>
      </form>
      <form v-else class="space-y-4" novalidate @submit.prevent="send">
        <!-- Kare kod koyu temada da okunabilsin diye zemini hep beyaz. -->
        <img :src="setup.qrCode" alt="" class="mx-auto size-48 rounded-md bg-white p-2" />
        <p class="text-muted-foreground text-sm">
          {{ $t('secondStep.manual') }}
          <code class="text-foreground mt-1 block font-mono break-all select-all">
            {{ setup.secret }}
          </code>
        </p>
        <CodeInput id="second-step-code" v-model="code" />
        <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        <Button type="submit" class="w-full font-semibold" :disabled="!isComplete || busy">
          {{ busy ? $t('common.loading') : $t('secondStep.confirm') }}
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
