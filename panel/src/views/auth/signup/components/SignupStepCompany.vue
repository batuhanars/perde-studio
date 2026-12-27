<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { CITIES, SIGNUP_CLOSED_CITIES } from '@/lib/cities'
import { isValidPhone } from '@/lib/phone'
import type { SignupDraft } from '@/types/signup'

const props = defineProps<{ draft: SignupDraft }>()
const emit = defineEmits<{
  next: [values: Partial<SignupDraft>]
  back: [values: Partial<SignupDraft>]
}>()

const { t } = useI18n()

const schema = computed(() =>
  toTypedSchema(
    z.object({
      companyName: z.string().trim().min(1, t('validation.required')),
      companyPhone: z
        .string()
        .min(1, t('validation.required'))
        .refine(isValidPhone, t('validation.phone')),
      city: z
        .string()
        .min(1, t('validation.required'))
        .refine((v) => CITIES.includes(v), t('signup.cityInvalid'))
        .refine(
          (v) => !SIGNUP_CLOSED_CITIES.includes(v),
          (v) => ({ message: t('signup.cityClosed', { city: v }) }),
        ),
    }),
  ),
)

const { handleSubmit, values } = useForm({
  validationSchema: schema,
  initialValues: {
    companyName: props.draft.companyName,
    // Firma telefonu cep telefonuyla dolu gelir, değiştirilebilir.
    companyPhone: props.draft.companyPhone || props.draft.phone,
    city: props.draft.city,
  },
})

const onSubmit = handleSubmit((v) => emit('next', v))
</script>

<template>
  <form class="space-y-4" novalidate @submit="onSubmit">
    <FormField
      name="companyName"
      :label="$t('signup.companyName')"
      placeholder="Yılmaz Perde Evi"
    />
    <FormField
      name="companyPhone"
      type="tel"
      :label="$t('signup.companyPhone')"
      placeholder="05xx xxx xx xx"
    />
    <CityCombobox
      name="city"
      :label="$t('signup.city')"
      :placeholder="$t('signup.cityPlaceholder')"
    />

    <div class="flex gap-3">
      <Button type="button" variant="outline" class="flex-1" @click="emit('back', values)">
        {{ $t('signup.back') }}
      </Button>
      <Button type="submit" class="flex-1 font-semibold">{{ $t('signup.next') }}</Button>
    </div>
  </form>
</template>
