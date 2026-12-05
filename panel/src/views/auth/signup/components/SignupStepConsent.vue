<script setup lang="ts">
import { useField, useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { LEGAL_DOCUMENTS } from '@/lib/legal'
import type { ApiErrorKind } from '@/lib/errors'

defineProps<{
  submitting: boolean
  errorKind: ApiErrorKind | null
}>()
const emit = defineEmits<{
  submit: [captchaToken: string | undefined]
  back: []
}>()

const { t, te } = useI18n()

const schema = computed(() =>
  toTypedSchema(
    z.object({
      kvkk: z.boolean().refine((v) => v, t('signup.consentRequired')),
      terms: z.boolean().refine((v) => v, t('signup.consentRequired')),
    }),
  ),
)

const { handleSubmit } = useForm({
  validationSchema: schema,
  initialValues: { kvkk: false, terms: false },
})
const kvkk = useField<boolean>('kvkk')
const terms = useField<boolean>('terms')

const turnstile = ref<{ getToken: () => Promise<string | undefined> } | null>(null)

const onSubmit = handleSubmit(async () => {
  emit('submit', await turnstile.value?.getToken())
})
</script>

<template>
  <form class="space-y-4" novalidate @submit="onSubmit">
    <div class="space-y-1">
      <div class="flex items-start gap-3">
        <Checkbox
          id="kvkk"
          :model-value="kvkk.value.value"
          class="mt-0.5"
          @update:model-value="kvkk.value.value = $event === true"
        />
        <Label for="kvkk" class="text-sm leading-snug font-normal">
          <i18n-t keypath="signup.consent.kvkk" tag="span">
            <template #link>
              <a
                :href="LEGAL_DOCUMENTS.kvkk.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary underline"
              >
                {{ $t('signup.consent.kvkkLink') }}
              </a>
            </template>
          </i18n-t>
        </Label>
      </div>
      <p v-if="kvkk.errorMessage.value" class="text-destructive text-xs">
        {{ kvkk.errorMessage.value }}
      </p>
    </div>

    <div class="space-y-1">
      <div class="flex items-start gap-3">
        <Checkbox
          id="terms"
          :model-value="terms.value.value"
          class="mt-0.5"
          @update:model-value="terms.value.value = $event === true"
        />
        <Label for="terms" class="text-sm leading-snug font-normal">
          <i18n-t keypath="signup.consent.terms" tag="span">
            <template #link>
              <a
                :href="LEGAL_DOCUMENTS.terms.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary underline"
              >
                {{ $t('signup.consent.termsLink') }}
              </a>
            </template>
          </i18n-t>
        </Label>
      </div>
      <p v-if="terms.errorMessage.value" class="text-destructive text-xs">
        {{ terms.errorMessage.value }}
      </p>
    </div>

    <TurnstileWidget ref="turnstile" />

    <AlertMessage v-if="errorKind" variant="error">
      {{
        t(te(`signup.errors.${errorKind}`) ? `signup.errors.${errorKind}` : 'signup.errors.unknown')
      }}
    </AlertMessage>

    <div class="flex gap-3">
      <Button
        type="button"
        variant="outline"
        class="flex-1"
        :disabled="submitting"
        @click="emit('back')"
      >
        {{ $t('signup.back') }}
      </Button>
      <Button type="submit" class="flex-1 font-semibold" :disabled="submitting">
        {{ submitting ? $t('common.loading') : $t('signup.submit') }}
      </Button>
    </div>
  </form>
</template>
