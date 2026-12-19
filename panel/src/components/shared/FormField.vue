<script setup lang="ts">
import { useField } from 'vee-validate'
import { Eye, EyeOff } from 'lucide-vue-next'

const props = defineProps<{
  name: string
  label?: string
  type?: string
  placeholder?: string
  /** Parola alanında göster/gizle düğmesi */
  revealable?: boolean
}>()

const { t } = useI18n()
const { value, errorMessage } = useField<string>(() => props.name)
const revealed = ref(false)
const inputType = computed(() =>
  props.revealable && revealed.value ? 'text' : (props.type ?? 'text'),
)
</script>

<template>
  <div class="space-y-1.5">
    <Label v-if="label" :for="name">{{ label }}</Label>
    <div class="relative">
      <Input
        :id="name"
        v-model="value"
        :type="inputType"
        :placeholder="placeholder"
        :class="[
          revealable ? 'pr-10' : '',
          errorMessage ? 'border-destructive focus-visible:ring-destructive' : '',
        ]"
      />
      <button
        v-if="revealable"
        type="button"
        class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
        :aria-label="revealed ? t('auth.hidePassword') : t('auth.showPassword')"
        @mousedown.prevent
        @click="revealed = !revealed"
      >
        <EyeOff v-if="revealed" class="size-4" />
        <Eye v-else class="size-4" />
      </button>
    </div>
    <p v-if="errorMessage" class="text-destructive text-xs">{{ errorMessage }}</p>
  </div>
</template>
