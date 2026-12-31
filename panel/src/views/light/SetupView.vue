<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { onBeforeRouteLeave, type RouteLocationRaw } from 'vue-router'
import { exampleBill } from '@shared/domain/setupExample'
import AllowanceStep from './setup/AllowanceStep.vue'
import PleatStep from './setup/PleatStep.vue'
import ProductStep from './setup/ProductStep.vue'
import SetupResult from './setup/SetupResult.vue'
import SetupWelcome from './setup/SetupWelcome.vue'
import { QUESTION_STEPS, useSetupFlow } from './setup/useSetupFlow'
import { useKeyboardViewport } from './setup/useKeyboardViewport'

/** İlk kurulum (yalnız sade görünüm): hoş geldiniz, üç soru, örnek hesap. */
const auth = useAuthStore()
const router = useRouter()
const companyData = useCompanyData()
const { ready, canWrite, dismiss } = useSetup()

// Yalnız veri geldikten sonra çizilen alt ağaç okur.
const flow = useSetupFlow(() => companyData.data.value!)

const index = computed(() => QUESTION_STEPS.indexOf(flow.step) + 1)
const name = computed(
  () => companyData.data.value?.settings.shopName ?? auth.status?.companyName ?? null,
)
const bill = computed(() => {
  const data = companyData.data.value!
  return exampleBill(data.fabrics, data.pleatTypes, data.settings)
})

const failed = computed(() => companyData.isError.value || auth.statusState === 'error')
function retry(): void {
  if (auth.statusState === 'error') void auth.loadStatus()
  void companyData.refetch()
}

/** Kendi düğmelerimizle çıkış; bunun dışında ana sayfaya dönüş tarayıcının geri hareketidir. */
let leaving = false

/** Kapanış: bu tarayıcıda bu üyeye bir daha açılmaz. */
function leave(to: RouteLocationRaw): void {
  leaving = true
  dismiss()
  void router.replace(to)
}

// Geri (iPhone kaydırması) önceki soruya döner; ilk sayfada "Şimdi Değil" demektir.
onBeforeRouteLeave((to) => {
  if (leaving || to.name !== 'home') return true
  if (flow.back()) return false
  dismiss()
  return true
})

// Yazamayan hesap (çalışan, salt okunur) adresle gelirse Bugün'e döner.
watch(
  () => ready.value && !canWrite.value,
  (refused) => {
    if (refused) {
      leaving = true
      void router.replace({ name: 'home' })
    }
  },
  { immediate: true },
)

const scroller = ref<HTMLElement | null>(null)
watch(
  () => flow.step,
  () => {
    // Önceki sorunun klavyesi yeni sayfayı örtmesin.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    scroller.value?.scrollTo(0, 0)
  },
)
const frame = useKeyboardViewport(scroller)
</script>

<template>
  <div
    class="bg-background fixed inset-x-0 top-0 flex h-dvh flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    :style="frame"
  >
    <div v-if="!ready" class="space-y-4 p-4">
      <QueryState
        :pending="!failed"
        :failed="failed"
        :error-text="$t('home.statusError')"
        skeleton="card"
        @retry="retry"
      />
      <Button variant="outline" class="h-12 w-full" @click="leave({ name: 'home' })">
        {{ $t('light.setup.goToday') }}
      </Button>
    </div>

    <form v-else class="flex min-h-0 flex-1 flex-col" novalidate @submit.prevent="flow.submit">
      <header v-if="index > 0" class="flex shrink-0 items-center gap-3 px-3 py-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          class="size-11"
          :aria-label="$t('light.back')"
          @click="flow.back"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </Button>
        <div
          role="img"
          :aria-label="$t('light.setup.progress', { n: index })"
          class="flex flex-1 gap-1.5"
        >
          <div
            v-for="(question, position) in QUESTION_STEPS"
            :key="question"
            class="h-1.5 flex-1 rounded-full"
            :class="position < index ? 'bg-primary' : 'bg-border'"
          />
        </div>
        <Button type="button" variant="ghost" class="text-primary h-11 px-3" @click="flow.skip">
          {{ $t('light.setup.later') }}
        </Button>
      </header>

      <div ref="scroller" class="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
        <SetupWelcome v-if="flow.step === 'welcome'" :name="name" />
        <PleatStep v-else-if="flow.step === 'pleat'" :flow="flow" />
        <AllowanceStep v-else-if="flow.step === 'allowance'" :flow="flow" />
        <ProductStep v-else-if="flow.step === 'product'" :flow="flow" />
        <SetupResult v-else :bill="bill" />
        <AlertMessage v-if="flow.errorText" variant="error">{{ flow.errorText }}</AlertMessage>
      </div>

      <footer
        class="bg-card flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      >
        <template v-if="flow.step === 'welcome'">
          <Button
            type="button"
            variant="outline"
            class="h-12 flex-1"
            @click="leave({ name: 'home' })"
          >
            {{ $t('light.setup.notNow') }}
          </Button>
          <Button type="button" class="h-12 flex-1" @click="flow.skip">
            {{ $t('light.setup.start') }}
          </Button>
        </template>
        <Button
          v-else-if="index > 0"
          type="submit"
          class="h-12 flex-1"
          :disabled="!flow.canContinue || flow.busy"
        >
          {{ flow.busy ? $t('light.setup.saving') : $t('light.setup.next') }}
        </Button>
        <template v-else>
          <Button
            type="button"
            variant="outline"
            class="h-12 flex-1"
            @click="leave({ name: 'home' })"
          >
            {{ $t('light.setup.goToday') }}
          </Button>
          <Button type="button" class="h-12 flex-1" @click="leave({ name: 'newJob' })">
            {{ $t('light.setup.firstJob') }}
          </Button>
        </template>
      </footer>
    </form>
  </div>
</template>
