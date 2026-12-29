// FCM yolu, sahte fetch ile. Calistirma: node --test supabase/functions/push/fcm.test.mjs
import assert from 'node:assert/strict'
import { generateKeyPairSync, createVerify } from 'node:crypto'
import { test } from 'node:test'

import { createFcmSender, parseServiceAccount } from './fcm.ts'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const SECRET = JSON.stringify({
  project_id: 'ornek-proje',
  client_email: 'gonderen@ornek-proje.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
})
const MESSAGE = {
  id: 'n1', kind: 'appointment_soon', order_id: null, ref_id: 'e1', ref_date: '2027-03-10',
  app_title: '14:00 Ölçü randevusu', app_body: 'Ayrıntı için dokunun.', app_devices: ['t1', 't2'],
}

const reply = (status, body) => new Response(JSON.stringify(body), { status })

function fakeFetch(answer) {
  const calls = []
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init })
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) return reply(200, { access_token: 'erisim', expires_in: 3600 })
    return answer(JSON.parse(init.body).message.token, calls.length)
  }
  return { calls, fetcher }
}

const sender = (fetcher, options = {}) => createFcmSender({ account: parseServiceAccount(SECRET), fetcher, log: () => {}, ...options })

test('gizli değer yoksa ya da bozuksa hesap yok', () => {
  for (const raw of [undefined, '', 'bozuk', '{}', '[]', 'null', JSON.stringify({ project_id: 'x' })]) {
    assert.equal(parseServiceAccount(raw), null)
  }
})

test('imzalı JWT ile erişim anahtarı alır, bir kez; iletiyi adsız metinle gönderir', async () => {
  const { calls, fetcher } = fakeFetch(() => reply(200, { name: 'ok' }))
  const send = sender(fetcher)
  assert.deepEqual(await send([MESSAGE]), { sent: 2, gone: [], failed: 0 })
  await send([MESSAGE])

  const tokenCalls = calls.filter((call) => call.url.includes('oauth2'))
  assert.equal(tokenCalls.length, 1)
  const [header, claims, signature] = new URLSearchParams(tokenCalls[0].init.body).get('assertion').split('.')
  assert.ok(createVerify('RSA-SHA256').update(`${header}.${claims}`).verify(publicKey, signature, 'base64url'))
  const claim = JSON.parse(Buffer.from(claims, 'base64url').toString())
  assert.equal(claim.scope, 'https://www.googleapis.com/auth/firebase.messaging')
  assert.equal(claim.iss, 'gonderen@ornek-proje.iam.gserviceaccount.com')

  const push = calls.find((call) => call.url.includes('fcm.googleapis.com'))
  assert.equal(push.url, 'https://fcm.googleapis.com/v1/projects/ornek-proje/messages:send')
  assert.equal(push.init.headers.Authorization, 'Bearer erisim')
  const { message } = JSON.parse(push.init.body)
  assert.deepEqual(message.notification, { title: '14:00 Ölçü randevusu', body: 'Ayrıntı için dokunun.' })
  assert.deepEqual(message.data, { id: 'n1', kind: 'appointment_soon', orderId: '', refId: 'e1', refDate: '2027-03-10' })
  assert.equal(message.android.ttl, '21600s')
  assert.equal(message.android.priority, 'HIGH')
  assert.equal(message.android.notification.channel_id, 'reminders-2')
  assert.equal(message.android.notification.color, '#16304E')
})

test('boş metin gövdesiz gider; adsız başlık yoksa hiç gitmez', async () => {
  const { calls, fetcher } = fakeFetch(() => reply(200, {}))
  const send = sender(fetcher)
  await send([{ ...MESSAGE, app_body: '', app_devices: ['t1'] }])
  assert.deepEqual(JSON.parse(calls.at(-1).init.body).message.notification, { title: '14:00 Ölçü randevusu' })
  const before = calls.length
  assert.deepEqual(await send([{ ...MESSAGE, app_title: null }, { ...MESSAGE, app_devices: undefined }]), { sent: 0, gone: [], failed: 0 })
  assert.equal(calls.length, before)
})

test('yalnız UNREGISTERED kaydı düşürür', async () => {
  const unregistered = { error: { details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] } }
  const { fetcher } = fakeFetch((token) => (token === 't1' ? reply(404, unregistered) : reply(200, {})))
  assert.deepEqual(await sender(fetcher)([MESSAGE]), { sent: 1, gone: ['t1'], failed: 0 })

  for (const [status, body] of [[404, {}], [400, { error: { status: 'INVALID_ARGUMENT' } }], [403, {}], [500, {}]]) {
    const other = fakeFetch(() => reply(status, body))
    assert.deepEqual(await sender(other.fetcher)([{ ...MESSAGE, app_devices: ['t1'] }]), { sent: 0, gone: [], failed: 1 })
  }
})

test('5xx bir kez yeniden dener; ağ hatası ve jeton hatası atmaz; kayda jeton ve metin yazılmaz', async () => {
  const lines = []
  const log = (...parts) => lines.push(parts.join(' '))
  const flaky = fakeFetch((_token, count) => (count === 2 ? reply(503, {}) : reply(200, {})))
  assert.deepEqual(await sender(flaky.fetcher, { log })([{ ...MESSAGE, app_devices: ['gizli-jeton'] }]), { sent: 1, gone: [], failed: 0 })

  const down = async () => { throw new TypeError('gizli-jeton') }
  assert.deepEqual(await sender(down, { log })([{ ...MESSAGE, app_devices: ['gizli-jeton'] }]), { sent: 0, gone: [], failed: 1 })
  const denied = async () => reply(401, {})
  assert.deepEqual(await sender(denied, { log })([MESSAGE]), { sent: 0, gone: [], failed: 2 })
  assert.ok(lines.length > 0)
  assert.ok(!lines.join('\n').match(/gizli-jeton|randevusu|PRIVATE KEY|erisim/))
})

test('bozuk özel anahtar atmaz', async () => {
  const account = { projectId: 'p', clientEmail: 'a@b', privateKey: '-----BEGIN PRIVATE KEY-----\nxx\n-----END PRIVATE KEY-----' }
  const { fetcher } = fakeFetch(() => reply(200, {}))
  const send = createFcmSender({ account, fetcher, log: () => {} })
  assert.deepEqual(await send([MESSAGE]), { sent: 0, gone: [], failed: 2 })
})
