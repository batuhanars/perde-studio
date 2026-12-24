import { z } from 'zod'

/** Yeni parola kuralı: sıfırlama sayfası ve Hesabım'daki "Parolayı Değiştir" aynı şemayı kullanır. */
export const MIN_PASSWORD_LENGTH = 8

export function newPasswordSchema(t: (key: string) => string) {
  return z
    .object({
      password: z
        .string()
        .min(1, t('validation.required'))
        .min(MIN_PASSWORD_LENGTH, t('auth.reset.tooShort')),
      confirm: z.string().min(1, t('validation.required')),
    })
    .refine((v) => v.password === v.confirm, {
      message: t('auth.reset.mismatch'),
      path: ['confirm'],
    })
}
