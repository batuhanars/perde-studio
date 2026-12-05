#!/usr/bin/env bash
# Perde Studio gece yedegi: dokum + saglamlik denetimi + paket + age sifreleme.
# Yukleme (R2) bu betikte yok, workflow yapar. Contract: contracts/GECE_YEDEGI_CONTRACT.md
#
# Girdi (ortam degiskenleri):
#   SUPABASE_DB_URL  zorunlu  Session pooler baglanti adresi (SIR, kayda yazilmaz)
#   AGE_RECIPIENT    zorunlu  age acik anahtari (age1...)
#   OUT_DIR          istege bagli, varsayilan backup-out
#   BACKUP_DATE      istege bagli, varsayilan bugun (UTC, YYYY-MM-DD)
#   SUPABASE_CLI     istege bagli, varsayilan "npx --yes supabase@3.4.0"
#   AGE_BIN          istege bagli, varsayilan age
#
# Cikti: $OUT_DIR/perde-YYYY-MM-DD.tar.gz.age (yalniz basarida). Duz metin dokum her durumda silinir.
# Dikkat: set -x yok; CLI ciktisi basarida hic yazilmaz, hatada adres ve parola maskelenerek yazilir.

set -euo pipefail

: "${SUPABASE_DB_URL:?SUPABASE_DB_URL bos}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT bos}"

OUT_DIR="${OUT_DIR:-backup-out}"
BACKUP_DATE="${BACKUP_DATE:-$(date -u +%F)}"
SUPABASE_CLI="${SUPABASE_CLI:-npx --yes supabase@3.4.0}"
AGE_BIN="${AGE_BIN:-age}"

# Maskelenecek degerler: tam adres ve parola kismi.
secret_pass=""
rest="${SUPABASE_DB_URL#*://}"
if [[ "$rest" == *:*@* ]]; then
  secret_pass="${rest#*:}"
  secret_pass="${secret_pass%%@*}"
fi

mask() {
  local text="$1"
  text="${text//"$SUPABASE_DB_URL"/***}"
  if [[ -n "$secret_pass" ]]; then
    text="${text//"$secret_pass"/***}"
  fi
  printf '%s\n' "$text"
}

mkdir -p "$OUT_DIR"
work="$(mktemp -d "$OUT_DIR/.work-XXXXXX")"
cleanup() { rm -rf "$work"; }
trap cleanup EXIT

# Komutu sessizce calistirir; hatada ciktiyi maskeleyip yazar.
run_masked() {
  local log
  if ! log="$("$@" 2>&1)"; then
    echo "HATA: komut basarisiz: $1 ..." >&2
    mask "$log" >&2
    return 1
  fi
}

dump() { # dump <dosya> <ek bayraklar...>
  local file="$1"; shift
  # SUPABASE_CLI bilerek bolunur (npx --yes supabase@3.4.0).
  # shellcheck disable=SC2086
  run_masked $SUPABASE_CLI db dump --db-url "$SUPABASE_DB_URL" "$@" -f "$work/$file"
}

echo "1/5 roles.sql"
dump roles.sql --role-only
echo "2/5 schema.sql"
dump schema.sql
echo "3/5 data.sql"
dump data.sql --data-only --use-copy
# Storage kullanilmiyor ve tablolari platforma ait (postgres rolu yazamaz, geri yuklemeyi dusurur).
# CLI'nin --exclude bayragi "storage.*" desenini kabul etmiyor, bu yuzden COPY bloklari suzulur.
awk '/^COPY "?storage"?\./ { skip = 1 } !skip { print } skip && /^\\\.$/ { skip = 0 }' \
  "$work/data.sql" > "$work/data.filtered.sql"
mv "$work/data.filtered.sql" "$work/data.sql"

echo "4/5 saglamlik denetimi"
for f in roles.sql schema.sql data.sql; do
  if [[ ! -s "$work/$f" ]]; then
    echo "HATA: $f bos" >&2
    exit 1
  fi
done
for t in public.orders public.customers public.companies auth.users; do
  schema="${t%%.*}"
  table="${t##*.}"
  if ! grep -Eq "^COPY \"?${schema}\"?\.\"?${table}\"? " "$work/data.sql"; then
    echo "HATA: data.sql icinde $t icin COPY satiri yok" >&2
    exit 1
  fi
done

echo "5/5 paket + age"
tar -czf "$work/perde.tar.gz" -C "$work" roles.sql schema.sql data.sql
final="$OUT_DIR/perde-${BACKUP_DATE}.tar.gz.age"
"$AGE_BIN" -r "$AGE_RECIPIENT" -o "$work/perde.tar.gz.age" "$work/perde.tar.gz"
if [[ ! -s "$work/perde.tar.gz.age" ]]; then
  echo "HATA: sifreli paket bos" >&2
  exit 1
fi
mv "$work/perde.tar.gz.age" "$final"
size="$(wc -c < "$final" | tr -d ' ')"
echo "Tamam: $final ($size bayt)"
