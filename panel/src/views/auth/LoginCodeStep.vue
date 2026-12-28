<script setup lang="ts">
/** Girişin ikinci adımı: parola doğru, telefondaki kod bekleniyor. */
const emit = defineEmits<{ done: [] }>()
const auth = useAuthStore()

const { code, busy, errorText, isComplete, send } = useSecondStepCode(async (value) => {
  await auth.submitCode(value)
  emit('done')
})

onMounted(() => document.getElementById('login-code')?.focus())
</script>

<template>
  <AuthShell :title="$t('secondStep.loginTitle')" :subtitle="$t('secondStep.loginSubtitle')">
    <form class="space-y-4" novalidate @submit.prevent="send">
      <CodeInput id="login-code" v-model="code" />
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <Button type="submit" class="w-full font-semibold" :disabled="!isComplete || busy">
        {{ busy ? $t('common.loading') : $t('auth.login.submit') }}
      </Button>
    </form>
    <p class="text-center">
      <button
        type="button"
        class="text-primary text-sm hover:underline"
        :disabled="busy"
        @click="auth.cancelCode()"
      >
        {{ $t('secondStep.loginBack') }}
      </button>
    </p>
  </AuthShell>
</template>
