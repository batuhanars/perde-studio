import { ApiError, classifyError, toApiError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'

/** Girişin ikinci adımı: doğrulama uygulamasının ürettiği 6 haneli kod (TOTP). Asıl kural sunucuda. */
export interface SecondStepDevice {
  id: string
  name: string
  addedOn: string
}

export interface SecondStepSetup {
  id: string
  /** `img` kaynağı olarak kullanılan SVG. */
  qrCode: string
  /** Kare kod okutulamazsa elle yazılan anahtar; yalnız ekranda durur, saklanmaz. */
  secret: string
}

const ISSUER = 'Perde Studio'

/** Kod hangi cihazınsa onunla doğrular; hiçbiri tutmazsa `invalid_code`. */
export async function verifyWithAnyFactor(
  client: ReturnType<typeof getSupabase>,
  code: string,
): Promise<void> {
  const { data, error } = await client.auth.mfa.listFactors()
  if (error) throw toApiError(error)
  for (const factor of data.totp) {
    const { error: verifyError } = await client.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code,
    })
    if (!verifyError) return
    if (classifyError(verifyError) !== 'invalid_code') throw toApiError(verifyError)
  }
  throw new ApiError('invalid_code')
}

async function removeDevice(id: string): Promise<void> {
  const { error } = await getSupabase().auth.mfa.unenroll({ factorId: id })
  if (error) throw toApiError(error)
}

export const secondStepApi = {
  /** Parola girilmiş ama kod girilmemiş oturum mu (cihazı olmayan hesapta hep `false`). */
  async isPending(): Promise<boolean> {
    const { data, error } = await getSupabase().auth.mfa.getAuthenticatorAssuranceLevel()
    if (error) throw toApiError(error)
    return data.currentLevel === 'aal1' && data.nextLevel === 'aal2'
  },
  async verify(code: string): Promise<void> {
    await verifyWithAnyFactor(getSupabase(), code)
  },
  async list(): Promise<SecondStepDevice[]> {
    const { data, error } = await getSupabase().auth.mfa.listFactors()
    if (error) throw toApiError(error)
    return data.totp.map((f) => ({
      id: f.id,
      name: f.friendly_name ?? '',
      addedOn: f.created_at,
    }))
  },
  /** Yarım kalmış eşleştirmeleri temizler, yenisini başlatır. */
  async start(name: string): Promise<SecondStepSetup> {
    const { mfa } = getSupabase().auth
    const { data: factors, error: listError } = await mfa.listFactors()
    if (listError) throw toApiError(listError)
    for (const factor of factors.all) {
      if (factor.status === 'unverified') await removeDevice(factor.id)
    }
    const { data, error } = await mfa.enroll({
      factorType: 'totp',
      friendlyName: name,
      issuer: ISSUER,
    })
    if (error) throw toApiError(error)
    return { id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
  },
  /** Doğru kodla cihaz kaydolur; bu oturum açık kalır, kodsuz diğer oturumlar kapanır. */
  async confirm(id: string, code: string): Promise<void> {
    const { error } = await getSupabase().auth.mfa.challengeAndVerify({ factorId: id, code })
    if (error) throw toApiError(error)
  },
  async remove(id: string): Promise<void> {
    await removeDevice(id)
    // Oturum seviyesi hemen güncellensin; alınamazsa sıradaki yenilemede düzelir.
    await getSupabase().auth.refreshSession()
  },
}

export const mockSecondStepApi: typeof secondStepApi = {
  isPending: () => Promise.resolve(false),
  verify: () => Promise.resolve(),
  list: () => Promise.resolve([]),
  start: () => Promise.reject(new ApiError('unknown')),
  confirm: () => Promise.resolve(),
  remove: () => Promise.resolve(),
}
