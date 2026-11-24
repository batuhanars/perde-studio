"""
Hiz Olcumu (contracts/HIZ_OLCUMU_CONTRACT.md) icin yedek dosyasi uretir.

Kullanim:  python scripts/perf/mkbackup.py <base|y1|y3> <cikti.db>

- Sabit tohum (20261013): ayni seviye her seferinde birebir ayni dosyayi uretir.
- Cikti, uygulamanin v6 semasiyla "Yedekten Geri Yukle" yolunun kabul ettigi yedektir
  (app_meta.snapshot_at dolu, user_version = 6). Sema src/persistence/migrations.ts'den
  okunur, kopyalanmaz.
- Seviyeler: base = bugunku kucuk veri (8 siparis), y1 = 350 musteri / 1000 siparis,
  y3 = 1000 musteri / 3000 siparis. Her seviyede 1 "buyuk siparis" (12 oda x 3 pencere x
  3 katman, hepsi fiyatli, 6 aksesuar, kilitli) ve >= 20 siparisli bir musteri vardir.
- Uygulama koduna import edilmez; yalniz olcum aracidir.
"""
import os
import random
import re
import sqlite3
import sys
from datetime import datetime, timedelta, timezone

LEVELS = {
    'base': dict(customers=4, orders=8, heavy=3, years=0.1),
    'y1': dict(customers=350, orders=1000, heavy=25, years=1.0),
    'y3': dict(customers=1000, orders=3000, heavy=60, years=3.0),
}
level, out = sys.argv[1], sys.argv[2]
cfg = LEVELS[level]
rnd = random.Random(20261013)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = open(os.path.join(ROOT, 'src', 'persistence', 'migrations.ts'), encoding='utf-8').read()
schemas = [re.search(r'const SCHEMA_V%d = `(.*?)`;' % i, src, re.S).group(1) for i in range(1, 7)]

if os.path.exists(out):
    os.remove(out)
db = sqlite3.connect(out)
for s in schemas:
    db.executescript(s)
db.execute('PRAGMA user_version = 6')

NOW = datetime(2026, 10, 13, 9, 0, 0, tzinfo=timezone.utc)
def iso(d): return d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
T = iso(NOW)
START = NOW - timedelta(days=365 * cfg['years'])

rows = {}
def ins(table, **kw):
    kw.setdefault('updated_at', T)
    kw.setdefault('deleted', 0)
    rows.setdefault(table, []).append(kw)
seq = [0]
def nid(p):
    seq[0] += 1
    return f'{p}{seq[0]}'

db.execute("INSERT INTO app_meta VALUES ('snapshot_at', ?)", (T,))
ins('shop_settings', id='shop', fabric_allowance_cm=20, shop_name='Yıldırım Perde Dekorasyon',
    shop_address='Örnek Mah. Örnek Cad. No:1, Merkez', shop_phone='0212 000 00 00')
for i, (pid, name, ratio) in enumerate([('p3', "3'lü", 3), ('p25', "2,5'lu", 2.5), ('p2', "2'li", 2)]):
    ins('pleat_types', id=pid, sort_index=i, name=name, ratio=ratio)

# Kumas katalogu: 150 kumas, 8 marka
BRANDS = ['Taç', 'Perdino', 'Perdekor', 'Bella Vita', 'Elit Home', 'Saray Tekstil', 'Doğan Perde', 'Anadolu Home']
MODELS = ['Linen', 'Orix', 'London', 'Soho', 'Verona', 'Elegans', 'Mira', 'Şile Bezi', 'Güneş', 'Ipek Yolu',
          'Bursa Keten', 'Çağla', 'Nova', 'Ümit', 'Zarif', 'Roma']
COLORS = ['Gold', 'V1', 'V2', 'Krem', 'Bej', 'Gri', 'Antrasit', 'Ekru', 'Lacivert', 'Çağla Yeşili', 'Vizon', 'Pudra']
fabrics = []
for i in range(150):
    fid = f'fab{i}'
    unit = rnd.choices(['mt', 'm2', 'adet'], [0.6, 0.35, 0.05])[0]
    price = round(rnd.uniform(300, 4500) / 10) * 10 if unit != 'm2' else round(rnd.uniform(600, 2500) / 10) * 10
    ins('fabrics', id=fid, brand=BRANDS[i % 8], model=rnd.choice(MODELS), color=rnd.choice(COLORS),
        unit=unit, unit_price=price, created_at=iso(START), price_updated_at=iso(START), last_used_at=None)
    fabrics.append((fid, unit, price))
FAB_MT = [f for f in fabrics if f[1] == 'mt']
FAB_M2 = [f for f in fabrics if f[1] == 'm2']

FIRST = ['Ahmet', 'Mehmet', 'Mustafa', 'Ali', 'Hasan', 'Hüseyin', 'İbrahim', 'Kazım', 'Ayşe', 'Fatma', 'Emine', 'Zeynep',
         'Elif', 'Hatice', 'Merve', 'Şeyma', 'Gülşen', 'Özlem', 'Cem', 'Burak', 'Ömer', 'Yusuf', 'Selin', 'Büşra', 'Dilek']
LAST = ['Yıldırım', 'Demir', 'Kaya', 'Çelik', 'Şahin', 'Yılmaz', 'Öztürk', 'Arslan', 'Doğan', 'Aydın', 'Özkan', 'Güneş',
        'Koç', 'Aksoy', 'Polat', 'Erdoğan', 'Çakır', 'Ünal', 'Işık', 'Türk']
DISTRICTS = ['Osmangazi', 'Nilüfer', 'Yıldırım', 'Mudanya', 'Gemlik', 'İnegöl']
phones = set()
def phone():
    while True:
        p = f'05{rnd.choice([32, 33, 34, 35, 44, 55])} {rnd.randint(100, 999)} {rnd.randint(10, 99)} {rnd.randint(10, 99)}'
        if p not in phones:
            phones.add(p)
            return p

customers = []  # (id, created_dt, name)
names = set()
for i in range(cfg['customers']):
    attempts = 0
    while True:
        attempts += 1
        nm = f'{rnd.choice(FIRST)} {rnd.choice(LAST)}'
        if attempts > 20:  # 25x20 = 500 ikili doldu: ikinci ad ekle
            nm = f'{rnd.choice(FIRST)} {rnd.choice(FIRST)} {rnd.choice(LAST)}'
        if i == 0:
            nm = 'Kazım Yıldırım'
        if nm not in names:
            names.add(nm)
            break
    created = START + timedelta(seconds=rnd.uniform(0, (NOW - START).total_seconds() * 0.9)) if i else START
    customers.append((f'c{i}', created, nm))
    ins('customers', id=f'c{i}', name=nm, phone=phone(), address=f'{rnd.choice(DISTRICTS)} / Bursa',
        created_at=iso(created), archived_at=None)

# Siparis tarihleri: siralanir; numara tarih sirasina gore. base'te 138'den baslar (142 var).
n_orders = cfg['orders']
NUM0 = 138 if level == 'base' else 1
dates = sorted(START + timedelta(seconds=rnd.uniform(0, (NOW - START).total_seconds())) for _ in range(n_orders))

# Musteri agirliklari: c0 agir musteri (>=20 siparis), geri kalani Zipf benzeri
weights = [1.0 / (1 + i) ** 0.6 for i in range(len(customers))]
order_cust = []
heavy_idx = set(rnd.sample(range(n_orders), cfg['heavy']))
for k in range(n_orders):
    if k in heavy_idx:
        order_cust.append('c0')
        continue
    d = dates[k]
    pool = [(c, w) for (c, cr, _), w in zip(customers[1:], weights[1:]) if cr <= d]
    if not pool:
        pool = [(customers[1][0], 1.0)]
    order_cust.append(rnd.choices([p[0] for p in pool], [p[1] for p in pool])[0])

# Buyuk siparis: tarih sirasinin %55'inde; sahibi c0 olmasin
big_idx = int(n_orders * 0.55)
big_cust = order_cust[big_idx]
if big_cust == 'c0':
    order_cust[big_idx] = big_cust = customers[-1][0]

# Arsiv: musterilerin %10'u (c0 ve buyuk siparis sahibi haric), digerlerinde siparislerin ~%1'i
archived_cust = set()
cand = [c for c, _, _ in customers[len(customers) // 2:] if c != big_cust]  # agirlik kuyrugu: az siparisli
for c in rnd.sample(cand, max(1, int(len(customers) * 0.10))):
    archived_cust.add(c)
    next(r for r in rows['customers'] if r['id'] == c)['archived_at'] = iso(NOW - timedelta(days=rnd.randint(1, 90)))

ROOM_NAMES = ['Salon', 'Salon 1', 'Salon 2', 'Mutfak', 'Yatak Odası', 'Çocuk Odası', 'Çalışma Odası', 'Misafir Odası',
              'Balkon', 'Antre', 'Yemek Odası', 'Banyo']
TYPES = ['tul', 'fon', 'stor', 'guneslik', 'jaluzi', 'plise']
TW = [0.35, 0.2, 0.15, 0.1, 0.1, 0.1]
ACCESSORIES = [('Korniş', 'adet', 850), ('Perde Rayı', 'mt', 220), ('Tutucu', 'adet', 95), ('Halka', 'adet', 40),
               ('Montaj', 'adet', 600), ('Püskül', 'adet', 120), ('Ray Tamiri', 'adet', 300)]

def room_tree(oid, n_rooms, win_range, layer_range, priced, fixed_names=None):
    for ri in range(n_rooms):
        rid = nid('r')
        nm = fixed_names[ri] if fixed_names else rnd.choice(ROOM_NAMES)
        ins('rooms', id=rid, order_id=oid, sort_index=ri, name=nm)
        for wi in range(rnd.randint(*win_range)):
            wid = nid('w')
            ins('windows', id=wid, room_id=rid, sort_index=wi, left_height=rnd.choice([240, 250, 260, 270]),
                right_height=rnd.choice([240, 250, 260, 270]), canvas_x=0, canvas_y=wi,
                note='Kenarda tesisat var' if rnd.random() < 0.05 else None)
            segs = []
            kinds = rnd.choice([['wall', 'glass', 'wall'], ['glass'], ['wall', 'glass'], ['wall', 'glass', 'glass', 'wall']])
            for si, kind in enumerate(kinds):
                sid = nid('s')
                ins('width_segments', id=sid, window_id=wid, sort_index=si, kind=kind,
                    width=rnd.randint(40, 200), note=None)
                segs.append((sid, kind))
            glass = [s for s, k in segs if k == 'glass']
            for li in range(rnd.randint(*layer_range)):
                typ = rnd.choices(TYPES, TW)[0]
                if typ in ('stor', 'jaluzi', 'plise') and not glass:
                    typ = 'tul'
                kw = dict(id=nid('l'), window_id=wid, sort_index=li, type=typ, quantity_manual=0)
                if typ == 'fon':
                    kw.update(side=rnd.choice(['left', 'right']), has_rustik=rnd.randint(0, 1),
                              width=rnd.randint(60, 150), height=rnd.randint(220, 270))
                if typ in ('stor', 'jaluzi', 'plise'):
                    kw.update(segment_id=rnd.choice(glass), width=rnd.randint(80, 200), height=rnd.randint(100, 220))
                if priced:
                    if typ in ('stor', 'jaluzi', 'plise'):
                        f = rnd.choice(FAB_M2)
                        kw.update(fabric_id=f[0], quantity=round(rnd.uniform(1, 6), 2), unit_price=f[2])
                    elif typ == 'guneslik':
                        f = rnd.choice(FAB_MT)
                        kw.update(fabric_id=f[0], quantity=round(rnd.uniform(2, 8), 2), unit_price=f[2])
                    else:
                        f = rnd.choice(FAB_MT)
                        kw.update(fabric_id=f[0], pleat_type_id=rnd.choice(['p3', 'p25', 'p2']),
                                  quantity=round(rnd.uniform(3, 20), 2), unit_price=f[2])
                ins('product_layers', **kw)

def accessories(oid, n):
    for i in range(n):
        nm, unit, price = rnd.choice(ACCESSORIES)
        ins('order_items', id=nid('i'), order_id=oid, sort_index=i, name=nm, quantity=rnd.randint(1, 8),
            unit=unit, unit_price=price)

for k in range(n_orders):
    oid = f'o{k}'
    cid = order_cust[k]
    d = dates[k]
    is_big = k == big_idx
    arch = cid in archived_cust or (not is_big and cid != 'c0' and rnd.random() < 0.01)
    locked = True if is_big else rnd.random() < 0.40
    priced = True if is_big else rnd.random() < 0.70
    delivery = iso(d + timedelta(days=rnd.randint(14, 45)))[:10] if rnd.random() < 0.6 else None
    ins('orders', id=oid, customer_id=cid, number=NUM0 + k,
        status='draft' if (not is_big and rnd.random() < 0.15) else 'measuring',
        order_date=iso(d), delivery_date=delivery, model_no=f'M-{rnd.randint(100, 999)}' if rnd.random() < 0.4 else None,
        note='Müşteri akşam saatlerinde evde, önceden arayın.' if rnd.random() < 0.3 else None,
        discount=rnd.choice([None, None, 500, 1000]) if priced else None,
        deposit=rnd.choice([None, 2000, 5000]) if priced else None,
        locked_at=iso(d + timedelta(days=1)) if locked else None,
        archived_at=iso(NOW - timedelta(days=rnd.randint(1, 60))) if arch else None)
    if is_big:
        names12 = [ROOM_NAMES[i % len(ROOM_NAMES)] + (f' {i // len(ROOM_NAMES) + 1}' if i >= len(ROOM_NAMES) else '')
                   for i in range(12)]
        room_tree(oid, 12, (3, 3), (3, 3), True, fixed_names=names12)
        accessories(oid, 6)
    else:
        room_tree(oid, max(1, min(6, int(rnd.gauss(3, 1.3)))), (1, 3), (1, 4), priced)
        if rnd.random() < 0.30:
            accessories(oid, rnd.randint(1, 3))

for table, rs in rows.items():
    cols = list(dict.fromkeys(c for r in rs for c in r))
    for r in rs:
        for c in cols:
            r.setdefault(c, None)
    db.executemany(f'INSERT INTO {table} ({",".join(cols)}) VALUES ({",".join("?" * len(cols))})',
                   [[r[c] for c in cols] for r in rs])
db.commit()
counts = {t: db.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0] for t in
          ['customers', 'orders', 'rooms', 'windows', 'width_segments', 'product_layers', 'order_items', 'fabrics']}
heavy = db.execute("SELECT COUNT(*) FROM orders WHERE customer_id='c0'").fetchone()[0]
arch_c = db.execute('SELECT COUNT(*) FROM customers WHERE archived_at IS NOT NULL').fetchone()[0]
arch_o = db.execute('SELECT COUNT(*) FROM orders WHERE archived_at IS NOT NULL').fetchone()[0]
locked_o = db.execute('SELECT COUNT(*) FROM orders WHERE locked_at IS NOT NULL').fetchone()[0]
big_no = db.execute('SELECT number FROM orders WHERE id=?', (f'o{big_idx}',)).fetchone()[0]
db.execute('VACUUM')
db.close()
print(level, counts)
print(f'agir musteri Kazim Yildirim: {heavy} siparis; arsivli musteri {arch_c}, arsivli siparis {arch_o}, kilitli {locked_o}')
print(f'buyuk siparis: no {big_no}, musteri {big_cust}')
print('dosya', out, os.path.getsize(out), 'bayt')
