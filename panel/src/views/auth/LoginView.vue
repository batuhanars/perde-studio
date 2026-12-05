<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { Sun, Moon } from 'lucide-vue-next'
import { classifyError } from '@/lib/errors'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const { isDark, toggle: toggleTheme } = useTheme()
const { t } = useI18n()

const submitError = ref<string | null>(null)

const loginSchema = computed(() =>
  toTypedSchema(
    z.object({
      email: z.string().min(1, t('validation.required')).email(t('validation.email')),
      password: z.string().min(1, t('validation.required')),
    }),
  ),
)

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: loginSchema,
  initialValues: { email: '', password: '' },
})

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  try {
    await authStore.login(values)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.push(redirect.startsWith('/') ? redirect : '/')
  } catch (err) {
    submitError.value = t(`auth.login.errors.${classifyError(err)}`)
  }
})
</script>

<template>
  <div class="bg-background flex min-h-screen">
    <!-- Sol panel: marka (lg ve üzeri) -->
    <div
      class="relative hidden flex-1 flex-col justify-between overflow-hidden bg-[#11243B] p-10 lg:flex"
    >
      <div
        class="pointer-events-none absolute inset-0"
        style="
          background-image: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.055) 1.5px,
            transparent 1.5px
          );
          background-size: 28px 28px;
        "
      ></div>

      <div class="relative flex items-center gap-3">
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="108"
          height="108"
          class="size-27 shrink-0"
        />
        <img
          src="/wordmark.png"
          alt=""
          width="158"
          height="60"
          class="h-[60px] w-auto brightness-0 invert"
        />
      </div>

      <p class="relative max-w-sm text-lg leading-relaxed text-white/80">
        {{ $t('auth.login.tagline') }}
      </p>
    </div>

    <!-- Sağ panel: form -->
    <div class="bg-background relative flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div class="absolute top-4 right-4">
        <button
          class="border-border text-muted-foreground hover:bg-accent flex size-9 items-center justify-center rounded-lg border transition-colors"
          :title="t('theme.toggle')"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" class="size-4" />
          <Moon v-else class="size-4" />
        </button>
      </div>

      <div class="w-full max-w-sm space-y-7">
        <div class="space-y-2 text-center">
          <img
            src="/logo-badge.png"
            alt="Perde Studio"
            width="64"
            height="64"
            class="mx-auto mb-5 size-16 lg:hidden"
          />
          <h1 class="text-foreground text-2xl font-bold tracking-tight">
            {{ $t('auth.login.title') }}
          </h1>
          <p class="text-muted-foreground text-sm">{{ $t('auth.login.subtitle') }}</p>
        </div>

        <form class="space-y-4" novalidate @submit="onSubmit">
          <FormField
            name="email"
            type="email"
            :label="$t('auth.login.email')"
            placeholder="ornek@eposta.com"
          />
          <FormField
            name="password"
            type="password"
            :label="$t('auth.login.password')"
            placeholder="••••••••"
          />

          <p v-if="submitError" role="alert" class="text-destructive text-sm">{{ submitError }}</p>

          <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
            {{ isSubmitting ? $t('common.loading') : $t('auth.login.submit') }}
          </Button>
        </form>
      </div>
    </div>
  </div>
</template>
