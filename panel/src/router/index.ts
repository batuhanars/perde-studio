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
          path: 'admin',
          redirect: { name: 'admin-payments' },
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
