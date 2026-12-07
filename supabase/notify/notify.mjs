#!/usr/bin/env node
// Perde Studio e-posta isi: yoneticiye odeme bildirimi ozeti + abonelik hatirlatmalari + otomatik hesap silme
// (silmeden 7 gun once sahibine uyari, sure dolunca silme, yoneticiye bilgi).
// Contract: contracts/PANEL_W4_CONTRACT.md §4, contracts/OTOMATIK_SILME_CONTRACT.md §3. Bagimliligi yok (Node 20+, psql, Resend HTTP API).
//
// Ortam degiskenleri:
//   SUPABASE_DB_URL     zorunlu (NOTIFY_PSQL verilmediyse)  Session pooler adresi (SIR)
//   RESEND_API_KEY      yoksa KURU CALISMA: e-postalar stdout'a basilir, hicbir sey isaretlenmez
//   ADMIN_NOTIFY_EMAIL  yonetici ozetinin gidecegi adres (SIR, repoya yazilmaz)
//   RESEND_API_URL      istege bagli, varsayilan https://api.resend.com/emails (yerel sahte uc nokta icin)
//   NOTIFY_PSQL         istege bagli, psql komutu (yerel dener: "docker exec -i <kap> psql -U postgres")
//
// Cikis kodu: tum gonderimler ve silmeler basariliysa 0, herhangi biri basarisizsa 1. Basarisiz gonderim
// isaretlenmez; sonraki saatte yeniden denenir. Kuru calismada hicbir firma silinmez. Log'a e-posta adresi ve IBAN yazilmaz.

import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const PANEL_URL = 'https://panel.perdestudio.com.tr'
const FROM = 'Perde Studio <bildirim@perdestudio.com.tr>'
const DEFAULT_RESEND_URL = 'https://api.resend.com/emails'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const REMINDER_KINDS = new Set(['expiry_7d', 'expired'])

// ── Sablonlar (PM metni, W2/W3 e-postalariyla ayni yapi ve renkler) ──────────

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** YYYY-MM-DD → gg.aa.yyyy */
export function formatDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}.${m}.${y}`
}

export function formatMoney(amount) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount))
}

function layout(title, bodyHtml, buttonLabel, buttonUrl) {
  return `<!doctype html>
<html lang="tr">
  <body style="margin:0;padding:24px;background:#f8fafa;font-family:Arial,Helvetica,sans-serif;color:#14201f;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #d6dcde;border-radius:10px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#16304e;">${escapeHtml(title)}</h1>
${bodyHtml}
      <p style="margin:24px 0;">
        <a href="${escapeHtml(buttonUrl)}" style="display:inline-block;background:#16304e;color:#f8fafa;text-decoration:none;font-size:15px;font-weight:bold;padding:12px 24px;border-radius:8px;">${escapeHtml(buttonLabel)}</a>
      </p>
      <p style="margin:0;font-size:15px;color:#16304e;font-weight:bold;">Perde Studio</p>
    </div>
  </body>
</html>
`
}

function paragraph(text) {
  return `      <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">${text}</p>`
}

export function buildAdminEmail(notices) {
  const rows = notices
    .map(
      (n) =>
        `        <li style="margin:0 0 8px;">${escapeHtml(n.company_name)} · ${escapeHtml(n.payment_reference)} · ${escapeHtml(n.plan_name)} · ${escapeHtml(formatMoney(n.amount_try))}</li>`,
    )
    .join('\n')
  const url = `${PANEL_URL}/admin/payments`
  const html = layout(
    'Yeni ödeme bildirimi',
    `${paragraph('Onay bekleyen ödeme bildirimleri:')}
      <ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.5;">
${rows}
      </ul>`,
    'Bildirimleri Aç',
    url,
  )
  const text = [
    'Onay bekleyen ödeme bildirimleri:',
    ...notices.map(
      (n) =>
        `- ${n.company_name} · ${n.payment_reference} · ${n.plan_name} · ${formatMoney(n.amount_try)}`,
    ),
    '',
    `Bildirimleri Aç: ${url}`,
  ].join('\n')
  return { subject: `Yeni ödeme bildirimi (${notices.length})`, html, text }
}

export function buildDeletionEmail(items) {
  const fresh = items.filter((i) => i.kind === 'new')
  const ripe = items.filter((i) => i.kind === 'ripe')
  const completed = items.filter((i) => i.kind === 'completed')
  const url = `${PANEL_URL}/admin/deletions`
  const plainLines = [
    ...fresh.map((i) => `Yeni hesap silme talebi: ${i.company_name}`),
    ...ripe.map((i) => `Süresi doldu, otomatik silinemedi: ${i.company_name}`),
    ...completed.map((i) => `Silindi: ${i.company_name}`),
  ]
  const rows = plainLines
    .map((line) => `        <li style="margin:0 0 8px;">${escapeHtml(line)}</li>`)
    .join('\n')
  const html = layout(
    'Hesap silme talebi',
    `${paragraph('Hesap silme taleplerinde güncelleme:')}
      <ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.5;">
${rows}
      </ul>`,
    'Silme Taleplerini Aç',
    url,
  )
  const text = [...plainLines, '', `Silme Taleplerini Aç: ${url}`].join('\n')
  return { subject: `Hesap silme talebi (${items.length})`, html, text }
}

export function buildWarningEmail(warning) {
  const date = formatDate(warning.delete_after)
  const url = `${PANEL_URL}/account`
  const plain = `${warning.company_name} için hesap silme talebiniz var. ${date} tarihinde firmanıza ait bütün müşteri, sipariş, ölçü ve ayarlar kalıcı olarak silinecek; tablet ve web panel girişleri kapanacak. Vazgeçmek istiyorsanız bu tarihten önce panele girip Hesabım sayfasından Vazgeç'e basın.`
  return {
    subject: `Perde Studio hesabınız ${date} tarihinde silinecek`,
    html: layout('Hesabınız silinecek', paragraph(escapeHtml(plain)), "Hesabım'ı Aç", url),
    text: `${plain}

Hesabım'ı Aç: ${url}`,
  }
}

/** YYYY-MM-DD + gun (UTC takvim aritmetigi, saat dilimi kaymasi yok). */
export function addDays(iso, days) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

function reminderEmail({ subject, title, plainBody, htmlBody, url }) {
  return {
    subject,
    html: layout(title, paragraph(htmlBody), 'Paketleri Gör', url),
    text: `${plainBody}

Paketleri Gör: ${url}`,
  }
}

export function buildReminderEmail(reminder) {
  const date = formatDate(reminder.ref_date)
  const url = `${PANEL_URL}/packages`
  const company = reminder.company_name
  const trial = reminder.is_trial === true

  if (reminder.kind === 'expiry_7d') {
    const plain = trial
      ? `${company} için Perde Studio deneme süreniz ${date} tarihinde bitiyor. Kesintisiz kullanım için panelden paket seçebilirsiniz; şimdi alırsanız kalan deneme günleriniz korunur.`
      : `${company} için Perde Studio aboneliğiniz ${date} tarihinde bitiyor. Kesintisiz kullanım için süreyi panelden uzatabilirsiniz. Süre biterse 7 gün sonra hesabınız salt okunur olur; verileriniz silinmez.`
    return reminderEmail({
      subject: trial
        ? `Perde Studio deneme süreniz ${date} tarihinde bitiyor`
        : `Perde Studio aboneliğiniz ${date} tarihinde bitiyor`,
      title: trial ? 'Deneme süreniz yakında bitiyor' : 'Aboneliğiniz yakında bitiyor',
      plainBody: plain,
      htmlBody: escapeHtml(plain),
      url,
    })
  }

  const readOnlyFrom = formatDate(addDays(reminder.ref_date, 8))
  const noun = trial ? 'deneme süreniz' : 'aboneliğiniz'
  const plain = `${company} için Perde Studio ${noun} ${date} tarihinde sona erdi. ${readOnlyFrom} tarihine kadar uygulamayı kullanmaya devam edebilirsiniz; sonra hesabınız salt okunur olur. Verileriniz silinmez, paket seçtiğinizde kaldığınız yerden devam edersiniz.`
  return reminderEmail({
    subject: `Perde Studio ${noun} sona erdi`,
    title: trial ? 'Deneme süreniz sona erdi' : 'Aboneliğiniz sona erdi',
    plainBody: plain,
    htmlBody: escapeHtml(plain),
    url,
  })
}

// ── Veritabani (psql) ────────────────────────────────────────────────────────

function psqlCommand(env) {
  if (env.NOTIFY_PSQL) {
    const [cmd, ...args] = env.NOTIFY_PSQL.trim().split(/\s+/)
    return { cmd, args }
  }
  const url = (env.SUPABASE_DB_URL ?? '').trim()
  if (!url) throw new Error('SUPABASE_DB_URL bos')
  return { cmd: 'psql', args: [url] }
}

/** Tek bir SQL calistirir, ciktiyi (tek satir) dondurur. Hata mesajinda adres/parola yazilmaz. */
function runSql(env, sql) {
  const { cmd, args } = psqlCommand(env)
  const result = spawnSync(cmd, [...args, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], {
    input: sql,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.error || result.status !== 0) {
    // Yalniz kisa, kucuk harfli hata kodu (ornek: protected_admin) log'a gecer; baska metin gecmez.
    const code = /ERROR:\s+([a-z_]{1,40})\s*$/m.exec(result.stderr ?? '')?.[1] ?? 'bilinmiyor'
    throw new Error(`psql basarisiz (cikis ${result.status ?? 'yok'}, kod ${code})`)
  }
  return result.stdout.trim()
}

function queryJson(env, innerSql) {
  const out = runSql(env, `select coalesce(json_agg(t), '[]'::json) from (${innerSql}) t;`)
  return JSON.parse(out)
}

// ── Gonderim ─────────────────────────────────────────────────────────────────

async function sendEmail(env, to, email) {
  const response = await fetch(env.RESEND_API_URL || DEFAULT_RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM, to: [to], subject: email.subject, html: email.html, text: email.text }),
  })
  if (!response.ok) throw new Error(`Resend yaniti ${response.status}`)
}

function printDry(env, to, email, label) {
  // GitHub log'una adres, firma adi ya da e-posta metni yazilmaz: yalniz tur ve kimlik.
  if (env.GITHUB_ACTIONS === 'true') {
    console.log(`KURU CALISMA: ${label}`)
    return
  }
  console.log(`--- KURU CALISMA: ${to}
Konu: ${email.subject}
${email.text}
`)
}

function assertSafeIds(rows) {
  for (const r of rows) {
    if (!UUID_RE.test(r.id ?? r.company_id)) throw new Error('beklenmeyen kimlik biçimi')
  }
}

export async function run(env = process.env) {
  const dry = !(env.RESEND_API_KEY ?? '').trim()
  const adminTo = (env.ADMIN_NOTIFY_EMAIL ?? '').trim()
  let failures = 0
  let sent = 0
  let warned = 0
  let deleted = 0

  // 0a) Sahibine silme uyarisi (silinmeden 7 gun once): her satir icin ayri e-posta, basarida isaretle.
  const warnings = queryJson(env, 'select * from app.pending_deletion_warnings()')
  assertSafeIds(warnings)
  for (const w of warnings) {
    if (!DATE_RE.test(String(w.delete_after))) throw new Error('beklenmeyen uyari satiri')
    const email = buildWarningEmail(w)
    if (dry) {
      printDry(env, w.owner_email, email, `silme_uyarisi talep ${w.id}`)
      continue
    }
    try {
      await sendEmail(env, w.owner_email, email)
      sent += 1
      warned += 1
      runSql(env, `select app.mark_deletion_warning_sent(array['${w.id}']::uuid[]);`)
    } catch (error) {
      console.error(`HATA: silme uyarisi talep ${w.id}: ${error.message}`)
      failures += 1
    }
  }

  // 0b) Otomatik silme: uyarisi 7+ gun once gitmis, suresi dolmus talepler. Her kimlik ayri psql cagrisi.
  // Kuru calismada hicbir sey silinmez.
  const due = queryJson(env, 'select * from app.due_account_deletions()')
  assertSafeIds(due)
  for (const d of due) {
    if (dry) {
      console.log(`KURU: silinecekti ${d.id}`)
      continue
    }
    try {
      runSql(env, `select app.complete_account_deletion('${d.id}', null);`)
      deleted += 1
    } catch (error) {
      console.error(`HATA: otomatik silme talep ${d.id}: ${error.message}`)
      failures += 1
    }
  }

  // a) Yonetici ozeti: tek e-posta, basarida isaretle.
  const notices = queryJson(env, 'select * from app.pending_admin_notices()')
  assertSafeIds(notices)
  if (notices.length > 0) {
    const email = buildAdminEmail(notices)
    if (dry) {
      printDry(env, adminTo || '[ADMIN_NOTIFY_EMAIL yok]', email, `yonetici_ozeti bildirim ${notices.length}`)
    } else if (!adminTo) {
      console.error('HATA: ADMIN_NOTIFY_EMAIL bos; yonetici ozeti gonderilemedi')
      failures += 1
    } else {
      try {
        await sendEmail(env, adminTo, email)
        sent += 1
        const ids = notices.map((n) => `'${n.id}'`).join(',')
        runSql(env, `select app.mark_admin_notified(array[${ids}]::uuid[]);`)
      } catch (error) {
        console.error(`HATA: yonetici ozeti: ${error.message}`)
        failures += 1
      }
    }
  }

  // a2) Hesap silme: yeni talepler ve silinebilir hale gelenler, tek ozet; basarida kind basina isaretle.
  const deletions = queryJson(env, 'select * from app.pending_deletion_notices()')
  assertSafeIds(deletions)
  if (deletions.length > 0) {
    const email = buildDeletionEmail(deletions)
    if (dry) {
      printDry(env, adminTo || '[ADMIN_NOTIFY_EMAIL yok]', email, `silme_ozeti talep ${deletions.length}`)
    } else if (!adminTo) {
      console.error('HATA: ADMIN_NOTIFY_EMAIL bos; silme ozeti gonderilemedi')
      failures += 1
    } else {
      try {
        await sendEmail(env, adminTo, email)
        sent += 1
        for (const kind of ['new', 'ripe', 'completed']) {
          const ids = deletions.filter((d) => d.kind === kind).map((d) => `'${d.id}'`)
          if (ids.length > 0) {
            runSql(env, `select app.mark_deletion_notified(array[${ids.join(',')}]::uuid[], '${kind}');`)
          }
        }
      } catch (error) {
        console.error(`HATA: silme ozeti: ${error.message}`)
        failures += 1
      }
    }
  }

  // b) Hatirlatmalar: her satir icin ayri e-posta, basarida kaydet. Biri dusse digerleri surer.
  const reminders = queryJson(env, 'select * from app.due_reminders()')
  assertSafeIds(reminders)
  for (const r of reminders) {
    if (!REMINDER_KINDS.has(r.kind) || !DATE_RE.test(r.ref_date)) {
      throw new Error('beklenmeyen hatirlatma satiri')
    }
    const email = buildReminderEmail(r)
    if (dry) {
      printDry(env, r.email, email, `${r.kind} firma ${r.company_id}`)
      continue
    }
    try {
      await sendEmail(env, r.email, email)
      sent += 1
      runSql(env, `select app.log_email('${r.kind}', '${r.company_id}', '${r.ref_date}');`)
    } catch (error) {
      console.error(`HATA: ${r.kind} firma ${r.company_id}: ${error.message}`)
      failures += 1
    }
  }

  console.log(
    `${dry ? 'KURU CALISMA. ' : ''}Bekleyen bildirim: ${notices.length}, silme talebi: ${deletions.length}, hatirlatma: ${reminders.length}, uyari: ${warned}, silinen: ${deleted}, gonderilen: ${sent}, hata: ${failures}`,
  )
  return failures === 0 ? 0 : 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run().then(
    (code) => process.exit(code),
    (error) => {
      console.error(`HATA: ${error.message}`)
      process.exit(1)
    },
  )
}
