import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';


import { AppAlert, type AlertButton } from '../../store/alertStore';
import { writeBackupFile, readLastBackupAt } from '../../persistence/backup';
import * as backupFiles from '../../persistence/backupFiles';
import type { Db } from '@shared/persistence/db';
import { loadAll } from '../../persistence/loadAll';
import { migrate } from '../../persistence/migrations';
import * as persistence from '../../persistence/startPersistence';
import { openNodeDb } from '../../persistence/testing/nodeDb';
import { useBackupStore } from '../../store/backupStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { runRestoreBackup, runTakeBackup } from './useBackupActions';

// Platform modülleri mock'lanır; `backup.ts`, `startPersistence` ve SQL gerçek (`node:sqlite`).
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('../../persistence/expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
  openDbFile: (directory: string, name: string) => jest.requireActual('../../persistence/testing/nodeDb').openNodeDb(`${directory}/${name}`),
}));
jest.mock('../../persistence/backupFiles', () => ({
  shareBackup: jest.fn(),
  pickBackupCandidate: jest.fn(),
  discardCandidate: jest.fn(),
  discardBackupFile: jest.fn(),
}));

const files = jest.mocked(backupFiles);
const NOW = new Date('2026-10-10T12:00:00.000Z');
const T0 = '2026-10-09T10:00:00.000Z';

let tmpDir: string;
let live: Db;
let others: Db[];
/** `AppAlert.alert` çağrıları: [başlık, metin]. */
let alerts: [string, string | undefined][];
/** Sırayla basılacak düğmeler; boşsa hiçbirine basılmaz. */
let presses: string[];

function setupAlert() {
  alerts = [];
  jest.spyOn(AppAlert, 'alert').mockImplementation((title: string, message?: string, buttons?: readonly AlertButton[]) => {
    alerts.push([title, message]);
    const wanted = presses.shift();
    if (wanted !== undefined) buttons?.find((button) => button.text === wanted)?.onPress?.();
  });
}

function candidatePath(name: string) {
  return path.join(tmpDir, name);
}

function pickCandidate(name: string) {
  files.pickBackupCandidate.mockResolvedValue({ directory: tmpDir, name, path: candidatePath(name) });
}

/** Canlı veri: tek müşteri. */
function startLive() {
  live = openNodeDb(path.join(tmpDir, 'live.db'));
  live.exec('PRAGMA journal_mode = WAL;');
  migrate(live);
  expect(persistence.startPersistence({ openDb: () => live, onSaveFailed: jest.fn() })).toEqual({ ok: true });
  useCustomerStore.getState().addCustomer({ name: 'Ayşe', phone: '1', address: 'a' });
}

/** Canlı veriden yedek dosyası üretir (gerçek `writeBackupFile`). */
function makeBackup(name: string, at = T0) {
  writeBackupFile(live, candidatePath(name), at);
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-b2-'));
  others = [];
  presses = [];
  persistence.resetPersistenceForTests();
  useCustomerStore.setState({ customers: [] });
  useBackupStore.setState({ lastBackupAt: null });
  useMeasurementStore.setState({ orders: [], selectedOrderId: null, rooms: [], selectedRoomId: null });
  jest.clearAllMocks();
  files.shareBackup.mockImplementation(async (db, now) => {
    writeBackupFile(db, candidatePath('shared.db'), now.toISOString());
  });
  setupAlert();
});

afterEach(() => {
  jest.restoreAllMocks();
  persistence.resetPersistenceForTests();
  for (const db of [live, ...others]) {
    try {
      db?.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('runTakeBackup (§5a)', () => {
  it('"Hayır" tarih yazmaz', async () => {
    startLive();
    presses = ['Hayır'];
    await runTakeBackup(NOW);

    expect(alerts[0][0]).toBe('Yedek dosyası kaydedildi mi?');
    expect(alerts[0][1]).toBe(
      "Dosyayı Drive'a ya da bilgisayara kaydettiysen Evet'e dokun. Drive'a yüklediysen önce dosyayı Drive'da gör: internet yoksa yükleme bekler, yedek henüz tabletin dışında değildir."
    );
    expect(readLastBackupAt(live)).toBeNull();
    expect(useBackupStore.getState().lastBackupAt).toBeNull();
    expect(files.discardBackupFile).toHaveBeenCalled();
  });

  it('"Evet" veritabanına ve store\'a yazar', async () => {
    startLive();
    presses = ['Evet'];
    await runTakeBackup(NOW);

    expect(readLastBackupAt(live)).toBe(NOW.toISOString());
    expect(useBackupStore.getState().lastBackupAt).toBe(NOW.toISOString());
  });

  it('paylaşım hatası: "Yedek alınamadı." ve tarih yazılmaz', async () => {
    startLive();
    files.shareBackup.mockRejectedValue(new Error('paylaşım yok'));
    await runTakeBackup(NOW);

    expect(alerts).toEqual([['Yedek alınamadı.', 'paylaşım yok']]);
    expect(readLastBackupAt(live)).toBeNull();
    expect(useBackupStore.getState().lastBackupAt).toBeNull();
  });
});

describe('runRestoreBackup (§5c)', () => {
  it('seçici vazgeçilirse hiçbir şey olmaz', async () => {
    startLive();
    files.pickBackupCandidate.mockResolvedValue(null);
    const reload = jest.spyOn(persistence, 'reloadFromDb');
    const onRestored = jest.fn();

    await runRestoreBackup(onRestored);

    expect(alerts).toEqual([]);
    expect(reload).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
    expect(useCustomerStore.getState().customers).toHaveLength(1);
  });

  it('Perde yedeği olmayan dosya: uyarı, canlı veri aynı, aday silinir', async () => {
    startLive();
    const before = loadAll(live);
    fs.writeFileSync(candidatePath('foto.jpg'), Buffer.from('bu bir sqlite dosyasi degil, rastgele metin '.repeat(20)));
    pickCandidate('foto.jpg');
    const reload = jest.spyOn(persistence, 'reloadFromDb');
    const onRestored = jest.fn();

    await runRestoreBackup(onRestored);

    expect(alerts).toEqual([['Bu dosya bir Perde yedeği değil.', undefined]]);
    expect(loadAll(live)).toStrictEqual(before);
    expect(reload).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
    expect(files.discardCandidate).toHaveBeenCalled();
  });

  it('onay metni: yedek tarihi, iki sayı; "Vazgeç" hiçbir şeyi değiştirmez', async () => {
    startLive();
    makeBackup('a.db'); // 1 müşteri
    useCustomerStore.getState().addCustomer({ name: 'Veli', phone: '2', address: 'b' });
    const before = loadAll(live);
    pickCandidate('a.db');
    presses = ['Vazgeç'];
    const reload = jest.spyOn(persistence, 'reloadFromDb');

    await runRestoreBackup(jest.fn());

    expect(alerts).toHaveLength(1);
    expect(alerts[0][0]).toBe('Yedekten geri yüklensin mi?');
    const lines = alerts[0][1]!.split('\n');
    expect(lines[0]).toMatch(/^Yedek tarihi: \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
    expect(lines[1]).toBe('Yedekte: 1 müşteri, 0 iş');
    expect(lines[2]).toBe('Tablette şu an: 2 müşteri, 0 iş');
    expect(lines[4]).toBe('Tabletteki bütün kayıtlar bu yedektekilerle değiştirilir. Yedekten sonra girilen kayıtlar silinir.');
    expect(loadAll(live)).toStrictEqual(before);
    expect(reload).not.toHaveBeenCalled();
    expect(files.discardCandidate).toHaveBeenCalled();
  });

  it('boş tablet: "Tablette şu an: kayıt yok"', async () => {
    startLive();
    makeBackup('a.db');
    useCustomerStore.setState({ customers: [] });
    pickCandidate('a.db');
    presses = ['Vazgeç'];

    await runRestoreBackup(jest.fn());

    expect(alerts[0][1]).toContain('Tablette şu an: kayıt yok');
  });

  it('"Geri Yükle": veri yedektekine döner, store ve last_backup_at güncellenir, onRestored çağrılır', async () => {
    startLive();
    makeBackup('a.db');
    const backedUp = useCustomerStore.getState().customers.map((customer) => customer.id);
    useCustomerStore.getState().addCustomer({ name: 'Veli', phone: '2', address: 'b' });
    pickCandidate('a.db');
    presses = ['Geri Yükle'];
    const onRestored = jest.fn();

    await runRestoreBackup(onRestored);

    expect(useCustomerStore.getState().customers.map((customer) => customer.id)).toEqual(backedUp);
    expect(loadAll(live).customers.map((customer) => customer.id)).toEqual(backedUp);
    expect(readLastBackupAt(live)).toBe(T0);
    expect(useBackupStore.getState().lastBackupAt).toBe(T0);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(alerts[alerts.length - 1]).toEqual(['Yedek geri yüklendi.', undefined]);
  });

  it('geri yükleme hatası: "Geri yüklenemedi.", canlı veri aynı, reloadFromDb çağrılmaz', async () => {
    startLive();
    const before = loadAll(live);
    // Geçerli görünen ama kopyada FK ihlali veren aday.
    const bad = openNodeDb(candidatePath('bad.db'));
    others.push(bad);
    bad.exec('PRAGMA foreign_keys = OFF;');
    migrate(bad);
    bad.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    bad.run("INSERT INTO product_layers (id, window_id, order_id, sort_index, type, updated_at) VALUES ('px', 'yok', 'yok', 0, 'tul', ?)", [T0]);
    bad.close();
    pickCandidate('bad.db');
    presses = ['Geri Yükle'];
    const reload = jest.spyOn(persistence, 'reloadFromDb');
    const onRestored = jest.fn();

    await runRestoreBackup(onRestored);

    const failure = alerts.find(([title]) => title === 'Geri yüklenemedi.');
    expect(failure).toBeDefined();
    expect(failure![1]).toMatch(/^Tabletteki kayıtlar değişmedi\.\n/);
    expect(loadAll(live)).toStrictEqual(before);
    expect(reload).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
    expect(useBackupStore.getState().lastBackupAt).toBeNull();
    expect(files.discardCandidate).toHaveBeenCalled();
  });
});
