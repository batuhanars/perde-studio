/** Kayıt sihirbazının adımlar arası taşıdığı alanlar (Geri düğmesi veri kaybetmesin diye üst bileşende durur). */
export interface SignupDraft {
  fullName: string
  email: string
  phone: string
  password: string
  confirm: string
  companyName: string
  companyPhone: string
  city: string
}

export const SIGNUP_STEPS = ['person', 'company', 'consent'] as const
export type SignupStep = (typeof SIGNUP_STEPS)[number]
