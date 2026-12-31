<script setup lang="ts">
import {
  Archive,
  BookOpen,
  Bell,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Package,
  Receipt,
  Ruler,
  Smartphone,
  Store,
  UserRound,
  Users,
} from 'lucide-vue-next'
import { activeFabrics } from '@shared/domain/catalog'
import { liveClauses } from '@shared/domain/contractClause'
import LightPage from './components/LightPage.vue'
import SettingsGroup from './components/SettingsGroup.vue'
import SettingsRow from './components/SettingsRow.vue'

/** Telefonun Ayarlar sayfası: kim, işletme, uygulama ve hesap satırları. */
const auth = useAuthStore()
const { user, status } = storeToRefs(auth)
const router = useRouter()
const companyData = useCompanyData()
const { setView } = usePanelView()
const { isDark, toggle } = useTheme()
const { canInstall } = useInstall()
const { status: push } = usePush()
const { t } = useI18n()
const guideOpen = ref(false)

const person = computed(() =>
  [status.value?.fullName, user.value?.email].filter(Boolean).join(', '),
)

const values = computed(() => {
  const data = companyData.data.value
  if (!data) return { catalog: null, rates: null, contract: null }
  const count = activeFabrics(data.fabrics).length
  const clauses = liveClauses(data.contractClauses).length
  const complete =
    data.pleatTypes.some((pleat) => pleat.archivedAt === null) &&
    data.settings.fabricAllowanceCm !== null
  return {
    catalog:
      count === 0 ? t('light.settings.emptyValue') : t('light.settings.products', { n: count }),
    rates: complete ? null : t('light.settings.missing'),
    contract: clauses === 0 ? null : t('light.settings.clauses', { n: clauses }),
  }
})

const PUSH_VALUE_KEYS = {
  on: 'light.settings.on',
  off: 'light.settings.off',
  blocked: 'light.settings.blocked',
} as const
const pushValue = computed(() => {
  const key = PUSH_VALUE_KEYS[push.value as keyof typeof PUSH_VALUE_KEYS]
  return key ? t(key) : null
})

async function useFullPanel(): Promise<void> {
  // Geçmişteki bu kaydın yerine ana sayfa yazılır (geri, Ayarlar'ın boş kopyasına dönmesin), sonra görünüm değişir.
  await router.replace({ name: 'home', force: true, state: { overlay: false } })
  setView('full')
}

const { confirmSignOut } = usePendingMeasures()
async function logout(): Promise<void> {
  if (!(await confirmSignOut())) return
  await auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <LightPage :title="t('settings.title')" :back="{ name: 'home' }">
    <div>
      <p v-if="status?.companyName" class="text-lg font-bold break-words">
        {{ status.companyName }}
      </p>
      <p class="text-muted-foreground text-sm break-words">{{ person }}</p>
    </div>

    <SettingsGroup :title="t('light.settings.business')">
      <SettingsRow
        :icon="Store"
        :label="t('light.settings.shop')"
        :to="{ name: 'settings-shop' }"
      />
      <SettingsRow
        :icon="BookOpen"
        :label="t('nav.catalog')"
        :value="values.catalog"
        :to="{ name: 'catalog' }"
      />
      <SettingsRow
        :icon="Ruler"
        :label="t('light.settings.rates.title')"
        :value="values.rates"
        :to="{ name: 'settings-rates' }"
      />
      <SettingsRow
        :icon="FileText"
        :label="t('settings.tabs.contract')"
        :value="values.contract"
        :to="{ name: 'settings-contract' }"
      />
      <SettingsRow :icon="Users" :label="t('nav.customers')" :to="{ name: 'customers' }" />
      <SettingsRow :icon="Archive" :label="t('nav.archive')" :to="{ name: 'archive' }" />
    </SettingsGroup>

    <SettingsGroup :title="t('light.settings.app')">
      <SettingsRow
        :icon="Bell"
        :label="t('notifications.title')"
        :value="pushValue"
        :to="{ name: 'account', hash: '#notifications' }"
      />
      <button
        type="button"
        role="switch"
        :aria-checked="isDark"
        class="hover:bg-accent focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 px-3 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-inset"
        @click="toggle"
      >
        <Moon class="size-5 shrink-0" aria-hidden="true" />
        <span class="flex-1">{{ t('light.settings.darkTheme') }}</span>
        <span class="text-muted-foreground text-sm font-medium" aria-hidden="true">
          {{ isDark ? t('light.settings.on') : t('light.settings.off') }}
        </span>
      </button>
      <SettingsRow
        v-if="canInstall"
        :icon="Smartphone"
        :label="t('install.title')"
        action
        @press="guideOpen = true"
      />
      <SettingsRow
        :icon="LayoutDashboard"
        :label="t('light.fullPanel')"
        action
        @press="useFullPanel"
      />
    </SettingsGroup>

    <SettingsGroup :title="t('light.settings.account')">
      <SettingsRow :icon="UserRound" :label="t('nav.account')" :to="{ name: 'account' }" />
      <SettingsRow :icon="Package" :label="t('nav.packages')" :to="{ name: 'packages' }" />
      <SettingsRow :icon="Receipt" :label="t('nav.payments')" :to="{ name: 'payments' }" />
      <SettingsRow :icon="LifeBuoy" :label="t('nav.support')" :to="{ name: 'support' }" />
      <SettingsRow :icon="LogOut" :label="t('auth.logout')" action danger @press="logout" />
    </SettingsGroup>
    <InstallGuideDialog :open="guideOpen" @close="guideOpen = false" />
  </LightPage>
</template>
