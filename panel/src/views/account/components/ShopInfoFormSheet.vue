<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { isLogoDataUri, isLogoWithinLimit, type ShopSettings } from '@shared/domain/catalog'
import { applyShopInfo } from '@shared/domain/shopInfo'
import { settingsWriteEntries } from '@shared/sync/settingsWrite'
import { LOGO_ACCEPT, logoFileToDataUri } from '@/lib/logoImage'

/**
 * Firma bilgisi formu (Web D10a §4.2-4.3): tabletteki `ShopInfoFormBox` ile aynı alanlar. Kural tabletle aynı saf
 * fonksiyondan (`applyShopInfo`); panel ek olarak firma adını zorunlu tutar (sunucu boş adı yok sayar, sessizce eski
 * ad kalırdı). Logo formun parçasıdır: Kaydet'e kadar yazılmaz; PNG'ye çevrilir, bulut sınırını aşarsa kaydedilmez.
 */
const props = defineProps<{ open: boolean; settings: ShopSettings }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { onFocusOutside, onPointerDownOutside } = useSheetOpenGuard(() => props.open)

const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const name = ref('')
const address = ref('')
const phone = ref('')
const taxOffice = ref('')
const taxNumber = ref('')
const logo = ref<string | null>(null)
const logoError = ref<string | null>(null)
const picking = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

// Her açılışta alanlar kayıtlı değerle dolar; açıkken dışarıdan gelen veri yazılanı ezmez.
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const current = props.settings
    name.value = current.shopName ?? ''
    address.value = current.shopAddress ?? ''
    phone.value = current.shopPhone ?? ''
    taxOffice.value = current.shopTaxOffice ?? ''
    taxNumber.value = current.shopTaxNumber ?? ''
    logo.value = current.shopLogo
    logoError.value = null
    picking.value = false
    write.reset()
  },
  { immediate: true },
)

const nameMissing = computed(() => name.value.trim() === '')
const hasLogo = computed(() => isLogoDataUri(logo.value))
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // aynı dosya yeniden seçilebilsin
  if (file === undefined) return
  picking.value = true
  logoError.value = null
  try {
    const dataUri = await logoFileToDataUri(file)
    if (!isLogoWithinLimit(dataUri)) {
      logoError.value = t('settings.shop.errors.logoTooLarge')
      return
    }
    logo.value = dataUri
  } catch {
    logoError.value = t('settings.shop.errors.logoFailed')
  } finally {
    picking.value = false
  }
}

function removeLogo(): void {
  logo.value = null
  logoError.value = null
}

async function save(): Promise<void> {
  if (nameMissing.value || picking.value || write.isPending.value) return
  const next = applyShopInfo(props.settings, {
    name: name.value,
    address: address.value,
    phone: phone.value,
    logo: logo.value,
    taxOffice: taxOffice.value,
    taxNumber: taxNumber.value,
  })
  if (next === null) {
    emit('update:open', false) // değişiklik yok
    return
  }
  try {
    await write.mutateAsync(settingsWriteEntries(next, props.settings))
  } catch {
    return // hata formda gösterilir, girilenler durur
  }
  notifySuccess(t('feedback.shopSaved'))
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="(value) => emit('update:open', value)">
    <SheetContent
      side="right"
      class="gap-0 p-0"
      @focus-outside="onFocusOutside"
      @pointer-down-outside="onPointerDownOutside"
    >
      <form class="flex h-full flex-col" @submit.prevent="save">
        <SheetHeader class="border-b p-6">
          <SheetTitle>{{ $t('settings.shop.formTitle') }}</SheetTitle>
          <SheetDescription>{{ $t('settings.shop.formDescription') }}</SheetDescription>
        </SheetHeader>

        <div class="flex-1 space-y-4 overflow-y-auto p-6">
          <div class="flex flex-wrap items-center gap-3">
            <div
              v-if="hasLogo"
              class="bg-card flex size-16 items-center justify-center overflow-hidden rounded-xl border"
            >
              <img
                :src="logo ?? ''"
                :alt="$t('settings.shop.logoPreview')"
                class="size-full object-contain p-1"
              />
            </div>
            <input
              ref="fileInput"
              type="file"
              class="hidden"
              :accept="LOGO_ACCEPT"
              @change="onFile"
            />
            <Button type="button" variant="outline" :disabled="picking" @click="fileInput?.click()">
              {{ hasLogo ? $t('settings.shop.logoChange') : $t('settings.shop.logoAdd') }}
            </Button>
            <Button v-if="hasLogo" type="button" variant="ghost" @click="removeLogo">
              {{ $t('settings.shop.logoRemove') }}
            </Button>
          </div>
          <p v-if="logoError" class="text-destructive text-sm">{{ logoError }}</p>

          <div class="space-y-1.5">
            <Label for="shop-name">{{ $t('settings.shop.name') }}</Label>
            <Input
              id="shop-name"
              :placeholder="$t('examples.shop')"
              v-model="name"
              autocomplete="off"
              autofocus
            />
            <p v-if="nameMissing" class="text-destructive text-sm">
              {{ $t('settings.shop.errors.nameRequired') }}
            </p>
          </div>
          <div class="space-y-1.5">
            <Label for="shop-address">{{ $t('settings.shop.address') }}</Label>
            <textarea
              id="shop-address"
              :placeholder="$t('examples.shopAddress')"
              v-model="address"
              rows="3"
              class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="shop-phone">{{ $t('settings.shop.phone') }}</Label>
            <Input
              id="shop-phone"
              :placeholder="$t('examples.phone')"
              v-model="phone"
              type="tel"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="shop-tax-office">{{ $t('settings.shop.taxOffice') }}</Label>
            <Input
              id="shop-tax-office"
              :placeholder="$t('examples.taxOffice')"
              v-model="taxOffice"
              autocomplete="off"
            />
          </div>
          <div class="space-y-1.5">
            <Label for="shop-tax-number">{{ $t('settings.shop.taxNumber') }}</Label>
            <Input
              id="shop-tax-number"
              :placeholder="$t('examples.taxNumber')"
              v-model="taxNumber"
              inputmode="numeric"
              autocomplete="off"
            />
          </div>
          <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
        </div>

        <SheetFooter class="flex-row justify-end gap-2 border-t p-6">
          <Button type="button" variant="outline" @click="emit('update:open', false)">
            {{ $t('settings.shop.cancel') }}
          </Button>
          <Button type="submit" :disabled="nameMissing || picking || write.isPending.value">
            {{ write.isPending.value ? $t('settings.shop.saving') : $t('settings.shop.save') }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
