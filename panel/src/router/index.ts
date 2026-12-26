import { createRouter, createWebHistory } from 'vue-router'
import DashboardLayout from '@/layouts/DashboardLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'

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
          component: () => import('@/views/home/HomeView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.home' },
        },
        {
          path: 'customers',
          name: 'customers',
          component: () => import('@/views/records/CustomersView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.customers' },
        },
        {
          path: 'customers/:id',
          name: 'customer',
          component: () => import('@/views/records/CustomerDetailView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.detail.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id',
          name: 'order',
          component: () => import('@/views/records/OrderDetailView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id/measure',
          name: 'order-measure',
          component: () => import('@/views/records/OrderMeasureEditView.vue'),
          meta: {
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
          component: () => import('@/views/records/OrderDocumentView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'orders/:id/supplier-sheet/:brandKey',
          name: 'order-supplier-sheet',
          component: () => import('@/views/records/OrderSupplierSheetView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'records.order.crumb',
            navName: 'customers',
          },
        },
        {
          path: 'calendar',
          name: 'calendar',
          component: () => import('@/views/calendar/CalendarView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.calendar' },
        },
        {
          path: 'supply',
          name: 'supply',
          component: () => import('@/views/supply/SupplyView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.supply' },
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
          component: () => import('@/views/supply/SupplySheetView.vue'),
          meta: {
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
          component: () => import('@/views/records/ArchiveView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.archive' },
        },
        {
          path: 'catalog',
          name: 'catalog',
          component: () => import('@/views/catalog/CatalogView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.catalog' },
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
          component: () => import('@/views/settings/SettingsView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.settings' },
          // Bildirim tercihleri Hesabım'a taşındı; eski bağlantılar oraya iner.
          beforeEnter: (to) =>
            to.query.tab === 'notifications' ? { name: 'account', hash: '#notifications' } : true,
        },
        {
          path: 'account',
          name: 'account',
          component: () => import('@/views/account/AccountView.vue'),
          meta: { requiresAuth: true, titleKey: 'nav.account' },
        },
        {
          path: 'packages',
          name: 'packages',
          component: () => import('@/views/packages/PackagesView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.packages' },
        },
        {
          path: 'packages/:code/pay',
          name: 'package-pay',
          component: () => import('@/views/packages/PackagePayView.vue'),
          meta: {
            requiresAuth: true,
            companyOnly: true,
            titleKey: 'packages.pay.crumb',
            navName: 'packages',
          },
        },
        {
          path: 'payments',
          name: 'payments',
          component: () => import('@/views/payments/PaymentsView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.payments' },
        },
        {
          path: 'support',
          name: 'support',
          component: () => import('@/views/support/SupportListView.vue'),
          meta: { requiresAuth: true, companyOnly: true, titleKey: 'nav.support' },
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
            titleKey: 'support.crumb',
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
