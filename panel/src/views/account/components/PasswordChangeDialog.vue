<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { toast } from 'vue-sonner'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import { classifyError, type ApiErrorKind } from '@/lib/errors'
import { newPasswordSchema } from '@/lib/passwordRule'

/**
 * Parolayı Değiştir. Sunucu parola değişince diğer oturumları kapatır (auth `UpdatePassword` →
 * `LogoutAllExceptMe`); bu yüzden tablet uyarısı önceden yazılır. Parola hiçbir yerde tutulmaz.
 */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { t, te } = useI18n()

const errorKind = ref<ApiErrorKind | null>(null)
const errorText = computed(() => {
  if (!errorKind.value) return null
  const key = `accountPage.password.errors.${errorKind.value}`
  return t(te(key) ? key : 'accountPage.password.errors.unknown')
})

const schema = computed(() => toTypedSchema(newPasswordSchema(t)))
const { handleSubmit, isSubmitting, resetForm } = useForm({
  validationSchema: schema,
  initialValues: { password: '', confirm: '' },
})

watch(
  () => props.open,
  () => {
    resetForm()
    errorKind.value = null
  },
)

const onSubmit = handleSubmit(async (values) => {
  errorKind.value = null
  try {
    await api.auth.updatePassword(values.password)
    resetForm()
    emit('update:open', false)
    toast.success(t('accountPage.password.done'))
  } catch (err) {
    errorKind.value = classifyError(err)
  }
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogTitle class="text-lg font-semibold">
        {{ $t('accountPage.password.button') }}
      </DialogTitle>
      <DialogDescription class="text-muted-foreground text-sm">
        {{ $t('accountPage.password.otherSessions') }}
      </DialogDescription>
      <form class="space-y-4" novalidate @submit="onSubmit">
        <FormField
          name="password"
          type="password"
          revealable
          :label="$t('accountPage.password.next')"
        />
        <FormField
          name="confirm"
          type="password"
          revealable
          :label="$t('accountPage.password.repeat')"
        />
        <AlertMessage v-if="errorText" variant="error">
          <p>{{ errorText }}</p>
          <RouterLink
            v-if="errorKind === 'reauth_required'"
            :to="{ name: 'forgot-password' }"
            class="font-medium underline"
          >
            {{ $t('auth.login.forgot') }}
          </RouterLink>
        </AlertMessage>
        <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
          {{ isSubmitting ? $t('common.loading') : $t('accountPage.password.button') }}
        </Button>
      </form>
    </DialogContent>
  </Dialog>
</template>
