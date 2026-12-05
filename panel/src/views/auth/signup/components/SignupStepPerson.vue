<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { isValidPhone } from '@/lib/phone'
import type { SignupDraft } from '@/types/signup'

const MIN_PASSWORD_LENGTH = 8

const props = defineProps<{ draft: SignupDraft }>()
const emit = defineEmits<{ next: [values: Partial<SignupDraft>] }>()

const { t } = useI18n()

const schema = computed(() =>
  toTypedSchema(
    z
      .object({
        fullName: z.string().trim().min(1, t('validation.required')),
        email: z.string().min(1, t('validation.required')).email(t('validation.email')),
        phone: z
          .string()
          .min(1, t('validation.required'))
          .refine(isValidPhone, t('validation.phone')),
        password: z
          .string()
          .min(1, t('validation.required'))
          .min(MIN_PASSWORD_LENGTH, t('signup.passwordShort')),
        confirm: z.string().min(1, t('validation.required')),
      })
      .refine((v) => v.password === v.confirm, {
        message: t('signup.mismatch'),
        path: ['confirm'],
      }),
  ),
)

const { handleSubmit } = useForm({
  validationSchema: schema,
  initialValues: {
    fullName: props.draft.fullName,
    email: props.draft.email,
    phone: props.draft.phone,
    password: props.draft.password,
    confirm: props.draft.confirm,
  },
})

const onSubmit = handleSubmit((values) => emit('next', values))
</script>

<template>
  <form class="space-y-4" novalidate @submit="onSubmit">
    <FormField name="fullName" :label="$t('signup.fullName')" placeholder="Ayşe Yılmaz" />
    <FormField
      name="email"
      type="email"
      :label="$t('auth.login.email')"
      placeholder="ornek@eposta.com"
    />
    <FormField name="phone" type="tel" :label="$t('signup.phone')" placeholder="05xx xxx xx xx" />
    <FormField
      name="password"
      type="password"
      revealable
      :label="$t('auth.login.password')"
      placeholder="••••••••"
    />
    <FormField
      name="confirm"
      type="password"
      revealable
      :label="$t('signup.confirm')"
      placeholder="••••••••"
    />
    <Button type="submit" class="w-full font-semibold">{{ $t('signup.next') }}</Button>
  </form>
</template>
