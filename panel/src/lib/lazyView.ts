import { defineComponent, h, shallowRef, watchEffect, type Component } from 'vue'
import { usePanelView } from '@/composables/usePanelView'

/** Bir kez indirilen ekran parçası. Router geçişten önce `load` çağırır: indirme hatası `router.onError`a düşer. */
export interface LazyView {
  load: () => Promise<Component>
  component: () => Component | null
}

export function lazyView(loader: () => Promise<{ default: Component }>): LazyView {
  const loaded = shallowRef<Component | null>(null)
  let pending: Promise<Component> | null = null

  function load(): Promise<Component> {
    pending ??= loader().then(
      (module) => (loaded.value = module.default),
      (error: unknown) => {
        pending = null
        throw error
      },
    )
    return pending
  }

  return { load, component: () => loaded.value }
}

export interface SwitchedViews {
  full: LazyView
  light: LazyView
}

/** Aynı adreste görünüm seçimine göre tam ya da sade ekran (bildirim ve paylaşılan bağlantı ikisinde de çalışır). */
export function switchedView(views: SwitchedViews): Component {
  return defineComponent({
    name: 'SwitchedView',
    setup() {
      const { isLight } = usePanelView()
      const view = () => (isLight.value ? views.light : views.full)
      // Sayfadayken görünüm değişirse parça burada istenir (geçiş olmadığı için router yüklemez).
      watchEffect(() => void view().load())
      return () => {
        const component = view().component()
        return component ? h(component) : null
      }
    },
  })
}
