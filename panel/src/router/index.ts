import { createRouter, createWebHistory } from 'vue-router'
import DashboardLayout from '@/layouts/DashboardLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { usePanelView } from '@/composables/usePanelView'
import { openNotice } from '@/lib/openNotice'
import { lazyView, switchedView } from '@/lib/lazyView'

const homeViews = {
  full: lazyView(() => import('@/views/home/HomeView.vue')),
  light: lazyView(() => import('@/views/light/TodayView.vue')),
}
const customersViews = {
  full: lazyView(() => import('@/views/records/CustomersView.vue')),
  light: lazyView(() => import('@/views/light/CustomersView.vue')),
}
const customerViews = {
  full: lazyView(() => import('@/views/records/CustomerDetailView.vue')),
  light: lazyView(() => import('@/views/light/CustomerView.vue')),
}
const orderViews = {
  full: lazyView(() => import('@/views/records/OrderDetailView.vue')),
  light: lazyView(() => import('@/views/light/JobView.vue')),
}
const measureViews = {
  full: lazyView(() => import('@/views/records/OrderMeasureEditView.vue')),
  light: lazyView(() => import('@/views/light/MeasureView.vue')),
}
const calendarViews = {
  full: lazyView(() => import('@/views/calendar/CalendarView.vue')),
  light: lazyView(() => import('@/views/light/CalendarView.vue')),
}
const documentViews = {
  full: lazyView(() => import('@/views/records/OrderDocumentView.vue')),
  light: lazyView(() => import('@/views/light/JobDocumentView.vue')),
}

const settingsViews = {
  full: lazyView(() => import('@/views/settings/SettingsView.vue')),
  light: lazyView(() => import('@/views/light/SettingsView.vue')),
}
const archiveViews = {
  full: lazyView(() => import('@/views/records/ArchiveView.vue')),
  light: lazyView(() => import('@/views/light/ArchiveView.vue')),
}
const catalogViews = {
  full: lazyView(() => import('@/views/catalog/CatalogView.vue')),
  light: lazyView(() => import('@/views/light/CatalogView.vue')),
}
const supplyViews = {
  full: lazyView(() => import('@/views/supply/SupplyView.vue')),
  light: lazyView(() => import('@/views/light/SupplyView.vue')),
}
const supplySheetViews = {
  full: lazyView(() => import('@/views/supply/SupplySheetView.vue')),
  light: lazyView(() => import('@/views/light/SupplySheetView.vue')),
}
const orderSupplierSheetViews = {
  full: lazyView(() => import('@/views/records/OrderSupplierSheetView.vue')),
  light: lazyView(() => import('@/views/light/JobSupplierSheetView.vue')),
}

/** Yalnız sade görünümde olan adresler; tam görünümde karşılığına gider. */
const lightOnly = (fullName: string) => () =>
  usePanelView().isLight.value ? true : { name: fullName }

/** Ayarlar'ın telefondaki alt sayfaları; tam panelde hepsi Ayarlar'ın sekmelerindedir. */
const settingsPages = [
  { path: 'shop', component: () => import('@/views/light/settings/ShopView.vue') },
  { path: 'rates', component: () => import('@/views/light/settings/RatesView.vue') },
  { path: 'variants', component: () => import('@/views/light/settings/VariantsView.vue') },
  { path: 'rules', component: () => import('@/views/light/settings/RulesView.vue') },
  { path: 'contract', component: () => import('@/views/light/settings/ContractView.vue') },
].map(({ path, component }) => ({
  path: `settings/${path}`,
  name: `settings-${path}`,
  component,
  beforeEnter: lightOnly('settings'),
  meta: {
    requiresAuth: true,
    companyOnly: true,
    titleKey: 'nav.settings',
    light: 'bare' as const,
    navName: 'settings',
  },
}))

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: DashboardLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'home',
          component: switchedView(homeViews),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.home',
            light: 'screen',
            views: homeViews,
          },
        },
        {
          // Android telefonda kapalı ekranların yerine geçen tek sayfa.
          path: 'get-app',
          name: 'get-app',
          component: () => import('@/views/light/GetAppView.vue'),
          meta: { requiresAuth: true, light: 'bare' },
        },
        {
          path: 'jobs',
          name: 'jobs',
          component: () => import('@/views/light/JobsView.vue'),
          beforeEnter: lightOnly('customers'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'light.tabs.jobs',
            light: 'screen',
          },
        },
        {
          path: 'jobs/new',
          name: 'newJob',
          component: () => import('@/views/light/NewJobView.vue'),
          beforeEnter: lightOnly('customers'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.customerForm.newOrder',
            light: 'screen',
          },
        },
        {
          path: 'notifications',
          name: 'notifications',
          component: () => import('@/views/light/NotificationsView.vue'),
          beforeEnter: lightOnly('home'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'notifications.title',
            light: 'screen',
          },
        },
        {
          path: 'report',
          name: 'report',
          component: () => import('@/views/light/ReportView.vue'),
          beforeEnter: lightOnly('home'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'light.tabs.report',
            light: 'screen',
          },
        },
        {
          // Telefon bildiriminin adresi (`sw.js`): okundu yapar, ilgili sayfaya geçer; kendi ekranı yoktur.
          path: 'notice',
          name: 'notice',
          redirect: (to) => openNotice(to.query),
          meta: { requiresAuth: true, companyOnly: true },
        },
        {
          path: 'customers',
          name: 'customers',
          component: switchedView(customersViews),
          meta: {
            light: 'bare',
            views: customersViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.customers',
          },
        },
        {
          path: 'customers/:id',
          name: 'customer',
          component: switchedView(customerViews),
          meta: {
            light: 'bare',
            views: customerViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.detail.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id',
          name: 'order',
          component: switchedView(orderViews),
          meta: {
            light: 'screen',
            views: orderViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id/measure',
          name: 'order-measure',
          component: switchedView(measureViews),
          meta: {
            light: 'bare',
            views: measureViews,
            requiresAuth: true,
            companyOnly: true,
            fullscreen: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id/documents/:kind',
          name: 'order-document',
          component: switchedView(documentViews),
          meta: {
            light: 'bare',
            views: documentViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id/supplier-sheet/:brandKey',
          name: 'order-supplier-sheet',
          component: switchedView(orderSupplierSheetViews),
          meta: {
            light: 'bare',
            views: orderSupplierSheetViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'calendar',
          name: 'calendar',
          component: switchedView(calendarViews),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.calendar',
            light: 'screen',
            views: calendarViews,
          },
        },
        {
          path: 'supply',
          name: 'supply',
          component: switchedView(supplyViews),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.supply',
            light: 'screen',
            views: supplyViews,
          },
        },
        {
          path: 'supply/document',
          name: 'supply-document',
          component: () => import('@/views/supply/SupplyDocumentView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.supply',
            navName: 'supply',
          },
        },
        {
          path: 'supply/sheet/:brandKey',
          name: 'supply-sheet',
          component: switchedView(supplySheetViews),
          meta: {
            light: 'bare',
            views: supplySheetViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.supply',
            navName: 'supply',
          },
        },
        {
          path: 'accounting',
          name: 'accounting',
          component: () => import('@/views/accounting/AccountingView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.accounting' },
        },
        {
          path: 'accounting/document',
          name: 'accounting-document',
          component: () => import('@/views/accounting/AccountingDocumentView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.accounting',
            navName: 'accounting',
          },
        },
        {
          path: 'archive',
          name: 'archive',
          component: switchedView(archiveViews),
          meta: {
            light: 'bare',
            views: archiveViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.archive',
          },
        },
        {
          path: 'catalog',
          name: 'catalog',
          component: switchedView(catalogViews),
          meta: {
            light: 'bare',
            views: catalogViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.catalog',
          },
        },
        {
          path: 'brands',
          name: 'brands',
          component: () => import('@/views/catalog/BrandsView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.brands' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: switchedView(settingsViews),
          meta: {
            light: 'bare',
            views: settingsViews,
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.settings',
          },
          // Bildirim tercihleri Hesabım'a taşındı; eski bağlantılar oraya iner.
          beforeEnter: (to) =>
            to.query.tab === 'notifications' ? { name: 'account', hash: '#notifications' } : true,
        },
        ...settingsPages,
        {
          path: 'setup',
          name: 'setup',
          component: () => import('@/views/light/SetupView.vue'),
          beforeEnter: lightOnly('home'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'nav.home',
            light: 'bare',
            navName: 'home',
          },
        },
        {
          path: 'account',
          name: 'account',
          component: () => import('@/views/account/AccountView.vue'),
          meta: { requiresAuth: true, titleKey: 'nav.account', light: 'wrapped' },
        },
        {
          path: 'packages',
          name: 'packages',
          component: () => import('@/views/packages/PackagesView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            openInApp: true,
            titleKey: 'nav.packages',
            light: 'wrapped',
          },
        },
        {
          path: 'packages/:code/pay',
          name: 'package-pay',
          component: () => import('@/views/packages/PackagePayView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            openInApp: true,
            titleKey: 'packages.pay.crumb',
            light: 'wrapped',
            navName: 'packages',
          },
        },
        {
          path: 'payments',
          name: 'payments',
          component: () => import('@/views/payments/PaymentsView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            openInApp: true,
            titleKey: 'nav.payments',
            light: 'wrapped',
          },
        },
        {
          path: 'support',
          name: 'support',
          component: () => import('@/views/support/SupportListView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            openInApp: true,
            titleKey: 'nav.support',
            light: 'wrapped',
          },
        },
        {
          path: 'support/new',
          redirect: { name: 'support', query: { new: '1' } },
        },
        {
          path: 'support/:id',
          name: 'support-thread',
          component: () => import('@/views/support/SupportThreadView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            openInApp: true,
            titleKey: 'support.crumb',
            light: 'wrapped',
            navName: 'support',
          },
        },
        {
          path: 'admin',
          name: 'admin-home',
          component: () => import('@/views/admin/overview/AdminOverviewView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.home' },
        },
        {
          path: 'admin/payments',
          name: 'admin-payments',
          component: () => import('@/views/admin/payments/AdminPaymentsView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminPayments' },
        },
        {
          path: 'admin/companies',
          name: 'admin-companies',
          component: () => import('@/views/admin/companies/AdminCompaniesView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminCompanies' },
        },
        {
          path: 'admin/companies/:id',
          name: 'admin-company',
          component: () => import('@/views/admin/companies/AdminCompanyView.vue'),
          meta: {
            requiresAuth: true,
            requiresAdmin: true,
            titleKey: 'admin.company.crumb',
            navName: 'admin-companies',
          },
        },
        {
          path: 'admin/deletions',
          name: 'admin-deletions',
          component: () => import('@/views/admin/deletions/AdminDeletionsView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminDeletions' },
        },
        {
          path: 'admin/support',
          name: 'admin-support',
          component: () => import('@/views/admin/support/AdminSupportView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminSupport' },
        },
        {
          path: 'admin/support/:id',
          name: 'admin-support-thread',
          component: () => import('@/views/admin/support/AdminSupportThreadView.vue'),
          meta: {
            requiresAuth: true,
            requiresAdmin: true,
            titleKey: 'support.crumb',
            navName: 'admin-support',
          },
        },
        {
          path: 'admin/announcements',
          name: 'admin-announcements',
          component: () => import('@/views/admin/support/AdminAnnouncementsView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminAnnouncements' },
        },
        {
          path: 'admin/logs',
          name: 'admin-logs',
          component: () => import('@/views/admin/activity/AdminLogsView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminLogs' },
        },
        {
          path: 'admin/settings',
          name: 'admin-settings',
          component: () => import('@/views/admin/settings/AdminSettingsView.vue'),
          meta: { requiresAuth: true, requiresAdmin: true, titleKey: 'nav.adminSettings' },
        },
      ],
    },
    {
      path: '/login',
      component: AuthLayout,
      children: [
        {
          path: '',
          name: 'login',
          component: () => import('@/views/auth/LoginView.vue'),
          meta: { requiresAuth: false },
        },
      ],
    },
    {
      path: '/signup',
      component: AuthLayout,
      children: [
        {
          path: '',
          name: 'signup',
          component: () => import('@/views/auth/signup/SignupView.vue'),
          meta: { requiresAuth: false },
        },
      ],
    },
    {
      path: '/verify-email',
      component: AuthLayout,
      children: [
        {
          path: '',
          name: 'verify-email',
          component: () => import('@/views/auth/VerifyEmailView.vue'),
          meta: { requiresAuth: false },
        },
      ],
    },
    {
      path: '/forgot-password',
      component: AuthLayout,
      children: [
        {
          path: '',
          name: 'forgot-password',
          component: () => import('@/views/auth/ForgotPasswordView.vue'),
          meta: { requiresAuth: false },
        },
      ],
    },
    {
      path: '/reset-password',
      component: AuthLayout,
      children: [
        {
          path: '',
          name: 'reset-password',
          component: () => import('@/views/auth/ResetPasswordView.vue'),
          meta: { requiresAuth: false },
        },
      ],
    },
  ],
})

export default router
