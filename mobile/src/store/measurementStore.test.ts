import { Keyboard } from 'react-native';

import { totalWidth } from '@shared/domain/measurement';
import { productLayerLabels } from '@shared/domain/product';
import { windowWidthUnits } from '@shared/drawing/windowWidth';
import { useMeasurementStore } from './measurementStore';

/** Testte kullanılan taban kutu genişliği (dp) — ekran değeri store'a parametre olarak girer. */
const BASE_BOX_DP = 412;

/** Her testten önce depoyu temiz duruma döndürür — Zustand store'u modül tekil (singleton). */
function resetStore() {
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
  // Sipariş Akışı Tur 1c (contract §6, §8): oda mutasyonları artık seçili
  // sipariş gerektiriyor (`addRoom` sipariş seçili değilken no-op döner).
  // Bu dosyanın geri kalanı oda/pencere davranışını sınıyor, sipariş
  // izolasyonundan bağımsız — bu yüzden burada TEK bir varsayılan sipariş
  // oluşturup seçiyoruz, testlerin gövdesi değişmeden çalışmaya devam ediyor
  // (geçiş "davranış değiştirmez" şartı). Çoklu sipariş senaryoları
  // (izolasyon, geçmiş karışmaması) kendi `describe` bloğunda kendi
  // siparişlerini açıyor, aşağıda.
  useMeasurementStore.getState().createOrder('test-customer');
}

/** Seçili odaya parçasız bir pencere ekler — parça eylemlerini sıfırdan sınamak için. */
function addBlankWindow(): void {
  const store = useMeasurementStore.getState();
  store.addWindow(BASE_BOX_DP);
  const room = useMeasurementStore.getState().rooms.find((r) => r.id === useMeasurementStore.getState().selectedRoomId)!;
  const win = room.windows[room.windows.length - 1];
  for (const segment of win.widthSegments) store.removeSegment(win.id, segment.id);
}

describe('measurementStore', () => {
  beforeEach(resetStore);

  it('odalar benzersiz id ile eklenir (expo-crypto test taklidi regresyonuna karşı bekçi)', () => {
    const { addRoom } = useMeasurementStore.getState();

    addRoom();
    addRoom();
    addRoom();

    const ids = useMeasurementStore.getState().rooms.map((room) => room.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('addRoom hiçbir şey sormadan "Oda N" adıyla ekler ve seçili yapar', () => {
    const { addRoom } = useMeasurementStore.getState();

    const id = addRoom()!;

    const createdRoom = useMeasurementStore.getState().rooms[0];
    expect(createdRoom.name).toBe('Oda 1');
    expect(createdRoom.id).toBe(id);
    expect(useMeasurementStore.getState().selectedRoomId).toBe(id);
  });

  it('oda silindikten sonra kalan + yeni odalar 0..n-1 aralığında kesintisiz ve benzersiz numaralanır', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    // G1 denetiminde bulunan senaryo: A(0) B(1) C(2) → removeRoom(B) → addRoom(D)
    // Düzeltmeden önce: A:0 C:2 D:2 — C ve D aynı sırada.
    addRoom();
    addRoom();
    addRoom();

    const second = useMeasurementStore.getState().rooms.find((room) => room.name === 'Oda 2')!;
    removeRoom(second.id);

    addRoom();

    const finalRooms = useMeasurementStore.getState().rooms;
    const sortIndexes = finalRooms.map((room) => room.sortIndex);

    // Benzersiz: hiçbir iki odanın sortIndex'i çakışmıyor.
    expect(new Set(sortIndexes).size).toBe(sortIndexes.length);

    // Kesintisiz: küçükten büyüğe sıralanınca tam olarak {0, 1, ..., n-1}.
    const expectedSortIndexes = Array.from({ length: sortIndexes.length }, (_, i) => i);
    expect([...sortIndexes].sort((a, z) => a - z)).toEqual(expectedSortIndexes);

    // Gösterim sırasıyla aynı: dizideki konum === sortIndex.
    finalRooms.forEach((room, index) => {
      expect(room.sortIndex).toBe(index);
    });
  });

  it('"Oda N" numarası oda sayısından değil mevcut adların en büyüğünden türetilir — G1b senaryosu', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    // Oda 1, Oda 2, Oda 3 → sil Oda 2 → ekle → Oda 4 gelmeli (Oda 3 değil).
    // Sayıya göre türetilseydi (2 oda kaldı → +1) "Oda 3" üretilir, mevcut
    // "Oda 3" ile çakışırdı — sortIndex'teki hatanın aynısı.
    addRoom();
    addRoom();
    addRoom();

    const second = useMeasurementStore.getState().rooms.find((room) => room.name === 'Oda 2')!;
    removeRoom(second.id);

    addRoom();

    const names = useMeasurementStore.getState().rooms.map((room) => room.name);
    expect(names).toEqual(['Oda 1', 'Oda 3', 'Oda 4']);
  });

  it('elle adlandırılmış oda ("Salon") numaralandırmayı etkilemez', () => {
    const { addRoom, renameRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!; // "Oda 1"
    renameRoom(firstId, 'Salon');

    // Listede artık "Oda N" kalıbına uyan tek bir ad yok ("Salon" uymuyor).
    // Sayıya göre türetilseydi ("1 oda var" → +1) "Oda 2" beklenirdi; doğrusu
    // "Oda 1" — çünkü hiçbir mevcut ad kalıba uymuyor.
    addRoom();

    const names = useMeasurementStore.getState().rooms.map((room) => room.name);
    expect(names).toEqual(['Salon', 'Oda 1']);
  });

  it('renameRoom geçerli adı uygular', () => {
    const { addRoom, renameRoom } = useMeasurementStore.getState();

    const id = addRoom()!;
    renameRoom(id, '  Mutfak  ');

    expect(useMeasurementStore.getState().rooms[0].name).toBe('Mutfak');
  });

  it('renameRoom boş/yalnız-boşluk adı reddeder, mevcut ad korunur', () => {
    const { addRoom, renameRoom } = useMeasurementStore.getState();

    const id = addRoom()!; // "Oda 1"
    renameRoom(id, '   ');

    expect(useMeasurementStore.getState().rooms[0].name).toBe('Oda 1');
  });

  it('düzenleme açıkken selectRoom çağrılırsa editingRoomId null olur ve ad commit edilir (G10l-2)', () => {
    const { addRoom, beginEditingRoomName, setEditingRoomDraft, selectRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!; // "Oda 1"
    const secondId = addRoom()!; // "Oda 2"

    // Oda 1 satır içi düzenlemeye alınır (⋮ → "Adı Değiştir" senaryosu) ve
    // taslağa yazılır — ama HENÜZ commit edilmedi (Tamam'a/blur'a basılmadı).
    beginEditingRoomName(firstId, false);
    setEditingRoomDraft('Salon');
    expect(useMeasurementStore.getState().editingRoomId).toBe(firstId);

    // Cihazda doğrulanan kusurun senaryosu: düzenleme açıkken BAŞKA bir
    // odanın satırına dokunulur (`selectRoom`, `RoomRow`un Pressable'ı çağırır).
    selectRoom(secondId);

    const state = useMeasurementStore.getState();
    expect(state.editingRoomId).toBeNull();
    expect(state.editingRoomDraft).toBe('');
    expect(state.rooms.find((room) => room.id === firstId)?.name).toBe('Salon');
    expect(state.selectedRoomId).toBe(secondId);
  });

  it('commitEditingRoomName boş taslakta §7b aynen uygular: "Oda N" korunur, düzenleme yine kapanır', () => {
    const { addRoom, beginEditingRoomName, setEditingRoomDraft, commitEditingRoomName } =
      useMeasurementStore.getState();

    const id = addRoom()!; // "Oda 1"
    beginEditingRoomName(id, false);
    setEditingRoomDraft('   ');
    commitEditingRoomName();

    const state = useMeasurementStore.getState();
    expect(state.rooms.find((room) => room.id === id)?.name).toBe('Oda 1');
    expect(state.editingRoomId).toBeNull();
  });

  it('commitEditingRoomName düzenleme kapalıyken no-op', () => {
    const { addRoom, renameRoom, commitEditingRoomName } = useMeasurementStore.getState();

    const id = addRoom()!;
    renameRoom(id, 'Mutfak');
    commitEditingRoomName();

    expect(useMeasurementStore.getState().rooms.find((room) => room.id === id)?.name).toBe('Mutfak');
    expect(useMeasurementStore.getState().editingRoomId).toBeNull();
  });

  it('commitEditingRoomName gerçekten commit ederken yumuşak klavyeyi kapatır (G10m-2)', () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
    const { addRoom, beginEditingRoomName, commitEditingRoomName } = useMeasurementStore.getState();

    const id = addRoom()!;
    beginEditingRoomName(id, false);
    commitEditingRoomName();

    expect(dismissSpy).toHaveBeenCalledTimes(1);
    dismissSpy.mockRestore();
  });

  it('commitEditingRoomName düzenleme zaten kapalıyken klavyeyi kapatmaya çalışmaz (no-op tam no-op)', () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
    const { commitEditingRoomName } = useMeasurementStore.getState();

    commitEditingRoomName();

    expect(dismissSpy).not.toHaveBeenCalled();
    dismissSpy.mockRestore();
  });

  it('selectRoom başka odayı seçerken açık düzenlemeyi commit edip klavyeyi de kapatır (G10m-1/2 senaryosu)', () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
    const { addRoom, beginEditingRoomName, setEditingRoomDraft, selectRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!;
    const secondId = addRoom()!;
    beginEditingRoomName(firstId, false);
    setEditingRoomDraft('Salon');

    // G10m-1: `keyboardShouldPersistTaps="handled"` sayesinde bu tek çağrı
    // artık hem commit'i hem seçimi aynı dokunuşta yapıyor (`RoomList`,
    // `RoomRow`un `Pressable`ı) — burada doğrudan store eylemini çağırıp
    // AYNI garantiyi store seviyesinde doğruluyoruz.
    selectRoom(secondId);

    const state = useMeasurementStore.getState();
    expect(state.selectedRoomId).toBe(secondId);
    expect(state.editingRoomId).toBeNull();
    expect(state.rooms.find((room) => room.id === firstId)?.name).toBe('Salon');
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    dismissSpy.mockRestore();
  });

  it('removeRoom düzenlenmekte olan odayı silerse editingRoomId de temizlenir (sınır durumu)', () => {
    const { addRoom, beginEditingRoomName, setEditingRoomDraft, removeRoom } = useMeasurementStore.getState();

    const id = addRoom()!;
    beginEditingRoomName(id, false);
    setEditingRoomDraft('Yarım kalan');

    removeRoom(id);

    const state = useMeasurementStore.getState();
    expect(state.editingRoomId).toBeNull();
    expect(state.editingRoomDraft).toBe('');
    expect(state.rooms).toEqual([]);
  });

  it('addRoom başka bir odanın açık düzenlemesini commit eder (başka odayı seçmenin bir biçimi)', () => {
    const { addRoom, beginEditingRoomName, setEditingRoomDraft } = useMeasurementStore.getState();

    const firstId = addRoom()!; // "Oda 1"
    beginEditingRoomName(firstId, false);
    setEditingRoomDraft('Antre');

    useMeasurementStore.getState().addRoom(); // "Oda 2" — Oda 1 hâlâ düzenlemede

    const state = useMeasurementStore.getState();
    expect(state.editingRoomId).toBeNull();
    expect(state.rooms.find((room) => room.id === firstId)?.name).toBe('Antre');
  });

  it('silinen oda seçiliyse kalan ilk oda seçilir', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!;
    addRoom();

    useMeasurementStore.getState().selectRoom(firstId);
    removeRoom(firstId);

    const remaining = useMeasurementStore.getState().rooms;
    expect(useMeasurementStore.getState().selectedRoomId).toBe(remaining[0].id);
  });

  it('son oda silinince seçim boşalır', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const id = addRoom()!;
    removeRoom(id);

    expect(useMeasurementStore.getState().rooms).toEqual([]);
    expect(useMeasurementStore.getState().selectedRoomId).toBeNull();
  });

  it('addWindow seçili odaya Duvar · Cam · Duvar bir pencere ekler, hepsi null', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    const id = addRoom()!;
    addWindow(BASE_BOX_DP);

    const room = useMeasurementStore.getState().rooms.find((r) => r.id === id)!;
    expect(room.windows).toHaveLength(1);
    const win = room.windows[0];
    expect(win.widthSegments.map((segment) => segment.kind)).toEqual(['wall', 'glass', 'wall']);
    for (const segment of win.widthSegments) {
      expect(segment.width).toBeNull();
    }
    expect(win.leftHeight).toBeNull();
    expect(win.rightHeight).toBeNull();
  });

  it('addWindow seçili oda yokken hiçbir şey yapmaz (F0-2, contract §7d)', () => {
    // Hiç oda eklenmedi, selectedRoomId null.
    useMeasurementStore.getState().addWindow(BASE_BOX_DP);

    expect(useMeasurementStore.getState().rooms).toEqual([]);
  });

  it('addWindow sadece seçili odayı değiştirir, diğer odalara dokunmaz', () => {
    const { addRoom, addWindow, selectRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!;
    const secondId = addRoom()!;
    selectRoom(firstId);

    addWindow(BASE_BOX_DP);

    const rooms = useMeasurementStore.getState().rooms;
    const first = rooms.find((r) => r.id === firstId)!;
    const second = rooms.find((r) => r.id === secondId)!;
    expect(first.windows).toHaveLength(1);
    expect(second.windows).toHaveLength(0);
  });

  it('setSegmentWidth bir parçanın değerini yazar (F0-7, tuş takımının Tamam tuşu)', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms.find((r) => r.id === roomId)!.windows[0];
    const segmentId = win.widthSegments[0].id;

    setSegmentWidth(win.id, segmentId, 96);

    const updatedSegment = useMeasurementStore
      .getState()
      .rooms.find((r) => r.id === roomId)!
      .windows[0].widthSegments.find((s) => s.id === segmentId)!;
    expect(updatedSegment.width).toBe(96);
  });

  it('setSegmentWidth null yazarak alanı boşaltır (F0-6 — "Sil" sıfırlamaz, boşaltır)', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms.find((r) => r.id === roomId)!.windows[0];
    const segmentId = win.widthSegments[0].id;

    setSegmentWidth(win.id, segmentId, 96);
    setSegmentWidth(win.id, segmentId, null);

    const updatedSegment = useMeasurementStore
      .getState()
      .rooms.find((r) => r.id === roomId)!
      .windows[0].widthSegments.find((s) => s.id === segmentId)!;
    expect(updatedSegment.width).toBeNull();
  });

  it('setSegmentWidth yalnız hedef parçayı değiştirir, aynı pencerenin diğer parçalarına dokunmaz', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP); // 2 parça
    const win = useMeasurementStore.getState().rooms.find((r) => r.id === roomId)!.windows[0];
    const [firstSegment, secondSegment] = win.widthSegments;

    setSegmentWidth(win.id, firstSegment.id, 96);

    const updatedWindow = useMeasurementStore.getState().rooms.find((r) => r.id === roomId)!.windows[0];
    expect(updatedWindow.widthSegments.find((s) => s.id === firstSegment.id)!.width).toBe(96);
    expect(updatedWindow.widthSegments.find((s) => s.id === secondSegment.id)!.width).toBeNull();
  });

  it('setSegmentWidth eşleşmeyen id ile hiçbir şeyi değiştirmez', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const before = useMeasurementStore.getState().rooms;

    setSegmentWidth('olmayan-pencere', 'olmayan-parca', 200);

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('addWindow yeni pencereyi seçili yapar (G5a: sağ panel hemen göstersin)', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(useMeasurementStore.getState().selectedWindowId).toBe(win.id);
  });

  it('selectWindow seçili pencereyi ayarlar', () => {
    useMeasurementStore.getState().selectWindow('bir-pencere-id');
    expect(useMeasurementStore.getState().selectedWindowId).toBe('bir-pencere-id');

    useMeasurementStore.getState().selectWindow(null);
    expect(useMeasurementStore.getState().selectedWindowId).toBeNull();
  });
  // --- G10c: pencere silme (F0'da daha once hic yoktu, contract SS7m) ---

  it('removeWindow pencereyi siler, digerlerine dokunmaz', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);
    const [first, second] = useMeasurementStore.getState().rooms[0].windows;

    removeWindow(first.id);

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows).toHaveLength(1);
    expect(windows[0].id).toBe(second.id);
  });

  it('removeWindow silinen pencere sortIndex\'ini 0..n-1 araliginda yeniden numaralar', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);
    const [first, , third] = useMeasurementStore.getState().rooms[0].windows;

    removeWindow(first.id);

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows.map((win) => win.sortIndex)).toEqual([0, 1]);
    expect(windows[1].id).toBe(third.id);
  });

  it('removeWindow silinen pencere seciliyse secim bosalir', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(useMeasurementStore.getState().selectedWindowId).toBe(win.id); // addWindow secili yapar

    removeWindow(win.id);

    expect(useMeasurementStore.getState().selectedWindowId).toBeNull();
  });

  it('removeWindow secili olmayan bir pencereyi silerse secimi degistirmez', () => {
    const { addRoom, addWindow, selectWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);
    const [first, second] = useMeasurementStore.getState().rooms[0].windows;
    selectWindow(second.id);

    removeWindow(first.id);

    expect(useMeasurementStore.getState().selectedWindowId).toBe(second.id);
  });

  it('removeWindow eslesmeyen id ile sessizce hicbir sey yapmaz', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const before = useMeasurementStore.getState().rooms;

    removeWindow('olmayan-pencere');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('removeWindow geri alinabilir (oda ici eylem, G10b)', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];

    removeWindow(win.id);
    expect(useMeasurementStore.getState().rooms[0].windows).toEqual([]);

    useMeasurementStore.getState().undo();

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows).toHaveLength(1);
    expect(windows[0].id).toBe(win.id);
    // Secim de geri geliyor — mutate() snapshot'ta selectedWindowId'yi de tutuyor.
    expect(useMeasurementStore.getState().selectedWindowId).toBe(win.id);
  });
  // --- G10f: pencere surukleme, konum ---

  it('addWindow yeni pencereyi en sagdaki pencerenin sagina yerlestirir (nextWindowPosition)', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows[0].canvasPosition).toEqual({ x: 0, y: 0 });
    // 3 parçalı pencere taban kutudan geniş (§3e-2): komşu onun KENDİ genişliğinin sağına düşer.
    expect(windows[1].canvasPosition).toEqual({ x: windowWidthUnits({ widthSegments: windows[0].widthSegments, productLayers: [] }, BASE_BOX_DP) + 96 / 390, y: 0 });
  });

  it('moveWindow konumu yazar', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];

    moveWindow(win.id, { x: 2.5, y: -1.25 });

    expect(useMeasurementStore.getState().rooms[0].windows[0].canvasPosition).toEqual({ x: 2.5, y: -1.25 });
  });

  it('moveWindow aynı konuma taşımak no-op — geçmişe yazılmaz', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const depth = useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0;

    moveWindow(win.id, win.canvasPosition);

    expect(useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0).toBe(depth);
  });

  it('moveWindow eşleşmeyen id ile sessizce hiçbir şey yapmaz', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const before = useMeasurementStore.getState().rooms;

    moveWindow('olmayan-pencere', { x: 5, y: 5 });

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('moveWindow geri alınabilir — geçmişe tek adım', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const original = win.canvasPosition;

    moveWindow(win.id, { x: 4, y: 1 });
    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].canvasPosition).toEqual(original);
  });

  it('addSegment width: null ile yeni bir parça ekler', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow(); // parçasız doğar

    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments).toHaveLength(1);
    expect(segments[0].width).toBeNull();
    expect(segments[0].sortIndex).toBe(0);
  });

  it('removeSegment son parçayı da silebilir — parçasız pencere geçerlidir', () => {
    const { addRoom, addWindow, addSegment, removeSegment } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;

    removeSegment(winId, segmentId);

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments).toEqual([]);
  });

  it('parça silindikten sonra kalan + yeni parçalar 0..n-1 aralığında kesintisiz ve benzersiz sortIndex alır', () => {
    const { addRoom, addWindow, addSegment, removeSegment, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    // Üç parça ekle, kimliklerini width değeriyle etiketle: A=10, B=20, C=30.
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    const initial = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, initial[0].id, 10);
    setSegmentWidth(winId, initial[1].id, 20);
    setSegmentWidth(winId, initial[2].id, 30);

    // Ortadakini (B=20) sil, yeni bir parça ekle (D, width null).
    const middle = useMeasurementStore
      .getState()
      .rooms[0].windows[0].widthSegments.find((s) => s.width === 20)!;
    removeSegment(winId, middle.id);
    addSegment(winId, 'glass');

    const finalSegments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    const sortIndexes = finalSegments.map((s) => s.sortIndex);

    // Benzersiz ve kesintisiz: {0, 1, ..., n-1}.
    expect(new Set(sortIndexes).size).toBe(sortIndexes.length);
    expect([...sortIndexes].sort((a, z) => a - z)).toEqual(
      Array.from({ length: sortIndexes.length }, (_, i) => i)
    );
    // Gösterim sırasıyla aynı: dizideki konum === sortIndex.
    finalSegments.forEach((segment, index) => expect(segment.sortIndex).toBe(index));
    // A ve C hayatta kaldı, B gitti, D (null) eklendi.
    expect(finalSegments.map((s) => s.width)).toEqual([10, 30, null]);
  });

  it('moveSegmentUp komşusuyla yer değiştirir ve sortIndex\'i yeniden numaralar', () => {
    const { addRoom, addWindow, addSegment, setSegmentWidth, moveSegmentUp } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, first.id, 10);
    setSegmentWidth(winId, second.id, 20);

    moveSegmentUp(winId, second.id);

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments.map((s) => s.width)).toEqual([20, 10]);
    expect(segments.map((s) => s.sortIndex)).toEqual([0, 1]);
  });

  it('moveSegmentUp ilk parçada hiçbir şey yapmaz', () => {
    const { addRoom, addWindow, addSegment, setSegmentWidth, moveSegmentUp } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, first.id, 10);
    setSegmentWidth(winId, second.id, 20);

    moveSegmentUp(winId, first.id);

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments.map((s) => s.width)).toEqual([10, 20]);
  });

  it('moveSegmentDown komşusuyla yer değiştirir', () => {
    const { addRoom, addWindow, addSegment, setSegmentWidth, moveSegmentDown } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, first.id, 10);
    setSegmentWidth(winId, second.id, 20);

    moveSegmentDown(winId, first.id);

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments.map((s) => s.width)).toEqual([20, 10]);
  });

  it('moveSegmentDown son parçada hiçbir şey yapmaz', () => {
    const { addRoom, addWindow, addSegment, setSegmentWidth, moveSegmentDown } = useMeasurementStore.getState();

    addRoom();
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    addSegment(winId, 'glass');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, first.id, 10);
    setSegmentWidth(winId, second.id, 20);

    moveSegmentDown(winId, second.id);

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments.map((s) => s.width)).toEqual([10, 20]);
  });

  it('addSegment/removeSegment/moveSegmentUp/Down eşleşmeyen pencere id\'sinde sessizce hiçbir şey yapmaz', () => {
    const { addRoom, addWindow, addSegment, removeSegment, moveSegmentUp, moveSegmentDown } =
      useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const before = useMeasurementStore.getState().rooms;

    addSegment('olmayan-pencere', 'glass');
    removeSegment('olmayan-pencere', 'olmayan-parca');
    moveSegmentUp('olmayan-pencere', 'olmayan-parca');
    moveSegmentDown('olmayan-pencere', 'olmayan-parca');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });
  // --- Ölçü Modeli v2 Tur B: sol/sağ yükseklik (F0-4, §3d) ---

  it('setWindowHeight sol ve sağ yüksekliği ayrı ayrı yazar', () => {
    const { addRoom, addWindow, setWindowHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    setWindowHeight(winId, 'left', 260);
    setWindowHeight(winId, 'right', 263);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.leftHeight).toBe(260);
    expect(win.rightHeight).toBe(263);
  });

  it('setWindowHeight null yazarak alanı boşaltır (F0-6 — "Sil" sıfırlamaz, boşaltır)', () => {
    const { addRoom, addWindow, setWindowHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    setWindowHeight(winId, 'left', 255);
    setWindowHeight(winId, 'left', null);

    expect(useMeasurementStore.getState().rooms[0].windows[0].leftHeight).toBeNull();
  });

  it('setWindowHeight yalnız hedef pencereyi ve kenarı değiştirir, eşleşmeyen id hiçbir şeye dokunmaz', () => {
    const { addRoom, addWindow, setWindowHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP);
    const [first, second] = useMeasurementStore.getState().rooms[0].windows;

    setWindowHeight(first.id, 'right', 240);
    const afterWrite = useMeasurementStore.getState().rooms;
    setWindowHeight('olmayan-pencere', 'left', 999);

    expect(useMeasurementStore.getState().rooms).toBe(afterWrite);
    const [a, b] = afterWrite[0].windows;
    expect(a.id).toBe(first.id);
    expect(a.rightHeight).toBe(240);
    expect(a.leftHeight).toBeNull();
    expect(b.id).toBe(second.id);
    expect(b.rightHeight).toBeNull();
  });

  it('setWindowHeight geri alınır; aynı değeri tekrar yazmak geçmişe girmez', () => {
    const { addRoom, addWindow, setWindowHeight, undo, redo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    setWindowHeight(winId, 'left', 255);
    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;
    setWindowHeight(winId, 'left', 255);
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth);

    undo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].leftHeight).toBeNull();
    redo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].leftHeight).toBe(255);
  });

  it('parça eklemek, silmek ve taşımak yükseklikleri etkilemez', () => {
    const { addRoom, addWindow, addSegment, removeSegment, moveSegmentDown, setWindowHeight } =
      useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    setWindowHeight(winId, 'left', 255);
    setWindowHeight(winId, 'right', 258);

    addSegment(winId, 'wall');
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    moveSegmentDown(winId, segments[0].id);
    removeSegment(winId, segments[1].id);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.leftHeight).toBe(255);
    expect(win.rightHeight).toBe(258);
  });

  // --- Ölçü Modeli v2 Tur B: parça tipi (§3c) ---

  it('addSegment verilen tipte, sona ve width null ile ekler', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    addSegment(winId, 'glass');

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments.map((segment) => segment.kind)).toEqual(['wall', 'glass', 'wall', 'glass']);
    expect(segments[3].width).toBeNull();
    expect(segments.map((segment) => segment.sortIndex)).toEqual([0, 1, 2, 3]);
  });

  it('setSegmentKind tipi çevirir, genişliği korur', () => {
    const { addRoom, addWindow, setSegmentWidth, setSegmentKind } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const glass = win.widthSegments[1];
    setSegmentWidth(win.id, glass.id, 100);

    setSegmentKind(win.id, glass.id, 'wall');

    const flipped = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[1];
    expect(flipped.id).toBe(glass.id);
    expect(flipped.kind).toBe('wall');
    expect(flipped.width).toBe(100);
  });

  it('setSegmentKind geri alınır; aynı tip ve eşleşmeyen id geçmişe girmez', () => {
    const { addRoom, addWindow, setSegmentKind, undo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;

    setSegmentKind(win.id, win.widthSegments[1].id, 'glass'); // zaten cam
    setSegmentKind('olmayan-pencere', win.widthSegments[1].id, 'wall');
    setSegmentKind(win.id, 'olmayan-parca', 'wall');
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth);

    setSegmentKind(win.id, win.widthSegments[1].id, 'wall');
    undo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[1].kind).toBe('glass');
  });

  it('toplam genişlik 40 · 100 · 40 girilince 180', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    [40, 100, 40].forEach((width, index) => setSegmentWidth(win.id, win.widthSegments[index].id, width));

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(totalWidth(segments)).toBe(180);
  });

  // --- G6: urun katmanlari (F0-8, F0-9) ---

  it('yeni pencere ürünsüz doğar (Tur E0)', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers).toEqual([]);
  });

  it('addTul: pencere başına sınır yok, ikinci tül eklenir (B-b); etiketler Tül 1 / Tül 2, silince kalan Tül', () => {
    const { addRoom, addWindow, addTul, removeProductLayer } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    addTul(win.id);
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers.map((layer) => layer.type)).toEqual(['tul']);
    const tulId = useMeasurementStore.getState().rooms[0].windows[0].productLayers[0].id;
    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;

    addTul(win.id);
    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.type)).toEqual(['tul', 'tul']);
    expect(productLayerLabels(layers)).toEqual(['Tül 1', 'Tül 2']);
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth + 1);

    removeProductLayer(win.id, tulId);
    const rest = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(productLayerLabels(rest)).toEqual(['Tül']);
  });

  it('addFon (M6): fon hep eklenebilir, aynı tarafa ikinci fon da; kenara yaslı (segmentId null), her biri ayrı geri alma adımı', () => {
    const { addRoom, addWindow, addFon } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    addFon(winId, 'left');
    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;
    addFon(winId, 'left'); // aynı tarafa ikinci fon
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth + 1);

    addFon(winId, 'right');
    const fons = useMeasurementStore.getState().rooms[0].windows[0].productLayers.filter((layer) => layer.type === 'fon');
    expect(fons).toHaveLength(3);
    expect(fons[0]).toMatchObject({ side: 'left', segmentId: null, width: null, height: null });
  });

  it('addFonPair (G2, M6): Sol + Sağ tek geri alma adımıyla eklenir; fon varken de her zaman iki yeni fon', () => {
    const { addRoom, addWindow, addFonPair, addFon, undo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const layers = () => useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    const depth = () => useMeasurementStore.getState().historyByRoom[roomId].past.length;

    const before = depth();
    addFonPair(winId);
    expect(layers().map((layer) => (layer.type === 'fon' ? layer.side : layer.type))).toEqual(['left', 'right']);
    expect(depth()).toBe(before + 1);

    addFonPair(winId); // ikisi dolu olsa da eklenir
    expect(depth()).toBe(before + 2);
    expect(layers()).toHaveLength(4);

    undo();
    undo();
    expect(layers()).toHaveLength(0);

    addFon(winId, 'left');
    addFonPair(winId);
    expect(layers().map((layer) => (layer.type === 'fon' ? layer.side : layer.type))).toEqual(['left', 'left', 'right']);
  });

  it('addMechanical sona eklenir, eklenme sırası korunur', () => {
    const { addTul, addRoom, addWindow, addMechanical } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addTul(winId);

    addMechanical(winId, 'stor');
    addMechanical(winId, 'jaluzi');
    addMechanical(winId, 'stor');

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.type)).toEqual(['tul', 'stor', 'jaluzi', 'stor']);
  });

  it('setProductSize fon/mekanik/tüle yazar, null boşaltır; aynı değer geçmişe girmez', () => {
    const { addTul, addRoom, addWindow, addFon, setProductSize } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addTul(winId);
    addFon(winId, 'left');
    const [tul, fon] = useMeasurementStore.getState().rooms[0].windows[0].productLayers;

    setProductSize(winId, fon.id, 'width', 60);
    setProductSize(winId, fon.id, 'height', 240);
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers[1]).toMatchObject({ width: 60, height: 240 });

    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;
    setProductSize(winId, fon.id, 'width', 60); // aynı değer
    setProductSize(winId, 'olmayan-katman', 'width', 1);
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth);
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers[0]).toEqual(tul);

    setProductSize(winId, tul.id, 'width', 250); // tülün ölçüsü isteğe bağlı ama yazılabilir
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers[0]).toMatchObject({ width: 250, height: null });

    setProductSize(winId, fon.id, 'width', null);
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers[1]).toMatchObject({ width: null, height: 240 });
  });

  describe('rustik ataması (Teslim Revize H2)', () => {
    function setup() {
      const store = useMeasurementStore.getState();
      const roomId = store.addRoom()!;
      store.addWindow(BASE_BOX_DP);
      const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
      store.addTul(winId);
      store.addFonPair(winId);
      const layersOf = () => useMeasurementStore.getState().rooms[0].windows[0].productLayers;
      const [tul, left, right] = layersOf();
      const labelsOf = () => productLayerLabels(layersOf());
      return { roomId, winId, layersOf, labelsOf, tul, left, right };
    }

    it('çoklu seçim tek adımda eklenir, etiket atandığı perdeleri taşır, geri alınır', () => {
      const { roomId, winId, layersOf, labelsOf, left, right } = setup();
      const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;

      useMeasurementStore.getState().addRustik(winId, [right.id, left.id]);

      expect(layersOf().map((layer) => layer.type)).toEqual(['tul', 'fon', 'fon', 'rustik']);
      expect(layersOf()[3]).toMatchObject({ width: null, included: true, attachedLayerIds: [left.id, right.id] });
      expect(labelsOf()[3]).toBe('Rustik · Sol Fon + Sağ Fon');
      expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth + 1);

      useMeasurementStore.getState().undo();
      expect(layersOf().map((layer) => layer.type)).toEqual(['tul', 'fon', 'fon']);
    });

    it('perdesiz pencereye de, perdelerin hepsi atanmışken de rustik eklenir (Teslim J3)', () => {
      const { winId, layersOf, left, right, tul } = setup();
      const { addRustik } = useMeasurementStore.getState();

      addRustik(winId, [tul.id, left.id, right.id]); // hepsi atandı
      addRustik(winId, []); // atanabilir perde kalmadı
      const rustiks = layersOf().filter((layer) => layer.type === 'rustik');
      expect(rustiks).toHaveLength(2);
      expect(rustiks[1]).toMatchObject({ attachedLayerIds: [] });

      // Hiç perdesi olmayan pencere
      useMeasurementStore.getState().addWindow(BASE_BOX_DP);
      const bareWin = useMeasurementStore.getState().rooms[0].windows[1];
      addRustik(bareWin.id, []);
      expect(useMeasurementStore.getState().rooms[0].windows[1].productLayers.map((layer) => layer.type)).toEqual(['rustik']);
    });

    it('pencerede birden çok rustik olabilir; bir perde en çok bir rustikte (başka rustikteki sessizce düşer)', () => {
      const { winId, layersOf, labelsOf, tul, left, right } = setup();
      const { addRustik } = useMeasurementStore.getState();

      addRustik(winId, [left.id, right.id]);
      addRustik(winId, [tul.id, left.id]); // left zaten ilk rustikte

      const rustiks = layersOf().filter((layer) => layer.type === 'rustik');
      expect(rustiks).toHaveLength(2);
      expect(rustiks[1]).toMatchObject({ attachedLayerIds: [tul.id] });
      expect(labelsOf().slice(3)).toEqual(['Rustik · Sol Fon + Sağ Fon', 'Rustik · Tül']);
    });

    it('güneşlik asılabilir; mekanik ve uydurma id yok sayılır', () => {
      const { winId, layersOf, tul } = setup();
      const { addGuneslik, addMechanical, addRustik } = useMeasurementStore.getState();
      addGuneslik(winId);
      addMechanical(winId, 'stor');
      const guneslik = layersOf()[3];
      const stor = layersOf()[4];

      addRustik(winId, [guneslik.id, stor.id, 'uydurma', tul.id]);

      expect(layersOf()[5]).toMatchObject({ type: 'rustik', attachedLayerIds: [tul.id, guneslik.id] });
      expect(productLayerLabels(layersOf())[5]).toBe('Rustik · Tül + Güneşlik');
    });

    it('setRustikAttachments: değiştirir, başka rustikteki perdeyi almaz, aynı küme geçmişe girmez', () => {
      const { roomId, winId, layersOf, tul, left, right } = setup();
      const { addRustik, setRustikAttachments } = useMeasurementStore.getState();
      addRustik(winId, [left.id]);
      addRustik(winId, [tul.id]);
      const [first, second] = layersOf().filter((layer) => layer.type === 'rustik');

      setRustikAttachments(winId, first.id, [left.id, right.id, tul.id]); // tul ikincide
      expect(layersOf().find((layer) => layer.id === first.id)).toMatchObject({ attachedLayerIds: [left.id, right.id] });

      const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;
      setRustikAttachments(winId, first.id, [right.id, left.id]);
      expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth);

      setRustikAttachments(winId, second.id, []);
      expect(layersOf().find((layer) => layer.id === second.id)).toMatchObject({ attachedLayerIds: [] });
      setRustikAttachments(winId, tul.id, [left.id]); // rustik olmayan katman: etkisiz
      expect(layersOf().find((layer) => layer.id === tul.id)).not.toHaveProperty('attachedLayerIds');
    });

    it('perde silinince atamadan düşer, rustik kalır; geri al ikisini birden geri getirir', () => {
      const { roomId, winId, layersOf, labelsOf, left, right } = setup();
      const { addRustik, removeProductLayer, undo } = useMeasurementStore.getState();
      addRustik(winId, [left.id, right.id]);
      const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;

      removeProductLayer(winId, right.id);
      expect(layersOf().map((layer) => layer.type)).toEqual(['tul', 'fon', 'rustik']);
      expect(labelsOf()[2]).toBe('Rustik · Sol Fon');
      expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth + 1);

      removeProductLayer(winId, left.id);
      expect(layersOf()[1]).toMatchObject({ type: 'rustik', attachedLayerIds: [] });
      expect(labelsOf()[1]).toBe('Rustik · perde seçilmemiş');

      undo();
      expect(labelsOf()[2]).toBe('Rustik · Sol Fon');
      undo();
      expect(layersOf().map((layer) => layer.type)).toEqual(['tul', 'fon', 'fon', 'rustik']);
      expect(labelsOf()[3]).toBe('Rustik · Sol Fon + Sağ Fon');
    });
  });

  it('ürün eylemleri geri alınır / ileri alınır', () => {
    const { addTul, addRoom, addWindow, addMechanical, undo, redo } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addTul(winId);
    addMechanical(winId, 'plise');

    undo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers.map((layer) => layer.type)).toEqual(['tul']);
    redo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers.map((layer) => layer.type)).toEqual(['tul', 'plise']);
  });

  it('removeProductLayer yalnız hedef katmanı siler', () => {
    const { addTul, addRoom, addWindow, addMechanical, removeProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addTul(winId);
    addMechanical(winId, 'stor');
    const [tul, stor] = useMeasurementStore.getState().rooms[0].windows[0].productLayers;

    removeProductLayer(winId, stor.id);

    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers).toEqual([tul]);
  });

  it('parça silmek, eklemek, taşımak ürünleri etkilemez (§2a/8)', () => {
    const { addRoom, addWindow, addFon, addSegment, removeSegment, moveSegmentDown } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addFon(winId, 'left');
    const before = useMeasurementStore.getState().rooms[0].windows[0].productLayers;

    addSegment(winId, 'glass');
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    moveSegmentDown(winId, segments[0].id);
    removeSegment(winId, segments[1].id);

    expect(useMeasurementStore.getState().rooms[0].windows[0].productLayers).toBe(before);
  });

  it("ürün eylemleri eşleşmeyen pencere id'sinde sessizce hiçbir şey yapmaz", () => {
    const { addRoom, addWindow, addTul, addFon, addMechanical, addRustik, removeProductLayer } =
      useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const before = useMeasurementStore.getState().rooms;

    addTul('olmayan-pencere');
    addFon('olmayan-pencere', 'left');
    addMechanical('olmayan-pencere', 'stor');
    addRustik('olmayan-pencere');
    removeProductLayer('olmayan-pencere', 'olmayan-katman');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  // --- Ölçü Modeli v2 Tur D: not (§3h) ---

  it('setNote pencereye, parçaya ve ürüne not yazar (normalize edilir: boş → null)', () => {
    const { addTul, addRoom, addWindow, addMechanical, setNote } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addTul(winId);
    addMechanical(winId, 'stor');
    const win = useMeasurementStore.getState().rooms[0].windows[0];

    setNote(winId, { kind: 'window' }, '  burası kavisli  ');
    setNote(winId, { kind: 'segment', segmentId: win.widthSegments[1].id }, 'çift cam');
    setNote(winId, { kind: 'product', layerId: win.productLayers[1].id }, 'yere değsin');

    const after = useMeasurementStore.getState().rooms[0].windows[0];
    expect(after.note).toBe('burası kavisli');
    expect(after.widthSegments[1].note).toBe('çift cam');
    expect(after.widthSegments[0].note).toBeNull();
    expect(after.productLayers[1].note).toBe('yere değsin');
    expect(after.productLayers[0].note).toBeNull();

    setNote(winId, { kind: 'window' }, '   ');
    expect(useMeasurementStore.getState().rooms[0].windows[0].note).toBeNull();
  });

  it('setNote: değişmeyen metin, bulunamayan hedef ve pencere geçmişe girmez; ekleme/değiştirme/silme girer', () => {
    const { addRoom, addWindow, setNote, undo, redo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const depth = () => useMeasurementStore.getState().historyByRoom[roomId].past.length;
    const base = depth();

    setNote(winId, { kind: 'window' }, ''); // zaten null
    setNote(winId, { kind: 'segment', segmentId: 'yok' }, 'x');
    setNote('olmayan-pencere', { kind: 'window' }, 'x');
    expect(depth()).toBe(base);

    setNote(winId, { kind: 'window' }, 'ilk');
    expect(depth()).toBe(base + 1);
    setNote(winId, { kind: 'window' }, 'ilk'); // aynı metin
    setNote(winId, { kind: 'window' }, '  ilk  '); // normalize sonrası aynı
    expect(depth()).toBe(base + 1);

    setNote(winId, { kind: 'window' }, 'ikinci'); // değiştirme
    setNote(winId, { kind: 'window' }, ''); // silme
    expect(depth()).toBe(base + 3);

    undo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].note).toBe('ikinci');
    undo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].note).toBe('ilk');
    redo();
    expect(useMeasurementStore.getState().rooms[0].windows[0].note).toBe('ikinci');
  });

  it('notlu parça silinince notu da gider; başka hedefte işaret kalmaz', () => {
    const { addRoom, addWindow, setNote, removeSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setNote(win.id, { kind: 'segment', segmentId: win.widthSegments[1].id }, 'sil beni');

    removeSegment(win.id, win.widthSegments[1].id);

    const after = useMeasurementStore.getState().rooms[0].windows[0];
    expect(after.widthSegments.map((segment) => segment.note)).toEqual([null, null]);
    expect(after.note).toBeNull();
    expect(after.productLayers.every((layer) => layer.note === null)).toBe(true);
  });

  it('openNote / closeNote yalnız arayüz durumu: geçmişe girmez', () => {
    const { addRoom, addWindow, openNote, closeNote } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const depth = useMeasurementStore.getState().historyByRoom[roomId].past.length;

    openNote(winId, { kind: 'window' });
    expect(useMeasurementStore.getState().editingNote).toEqual({ windowId: winId, target: { kind: 'window' } });
    closeNote();
    expect(useMeasurementStore.getState().editingNote).toBeNull();
    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBe(depth);
  });

  // --- G10b: geri al / ileri al oda basina (sahibi karari 2026-09-14,
  // contract SS7m — SS7k'yi ezer). Gecmis artik ODA BASINA: oda ekleme,
  // silme, yeniden adlandirma HICBIR ZAMAN gecmise girmez; oda ICINDEKI
  // eylemler (pencere, parca, olcu, urun, isaret) girer ve yalniz o odanin
  // yiginini etkiler. ---

  it('undo son degisikligi geri alir (oda ici eylem)', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);

    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].width).toBeNull();
  });

  it('redo geri alinani tekrar uygular', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);
    useMeasurementStore.getState().undo();

    useMeasurementStore.getState().redo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].width).toBe(96);
  });

  it('oda ekleme/silme/yeniden adlandirma gecmise YAZILMAZ — undo bunlari geri almaz', () => {
    const { addRoom, removeRoom, renameRoom } = useMeasurementStore.getState();

    const first = addRoom()!;
    addRoom();
    renameRoom(first, 'Salon');
    const second = useMeasurementStore.getState().rooms[1].id;
    removeRoom(second);

    expect(useMeasurementStore.getState().historyByRoom).toEqual({});

    useMeasurementStore.getState().undo();

    // Hicbir sey degismedi: gecmis bos oldugu icin undo'nun geri alacagi yok.
    expect(useMeasurementStore.getState().rooms).toHaveLength(1);
    expect(useMeasurementStore.getState().rooms[0].name).toBe('Salon');
  });

  it('oda silme artik GERI ALINAMAZ — G1c\'nin iki adimli onayi bu yuzden korunuyor', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const first = addRoom()!;
    addRoom();
    removeRoom(first);

    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms.map((room) => room.id)).not.toContain(first);
  });

  it('oda silinince o odanin gecmisi de gidiyor', () => {
    const { addRoom, addWindow, setSegmentWidth, removeRoom } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);
    expect(useMeasurementStore.getState().historyByRoom[roomId]).toBeDefined();

    removeRoom(roomId);

    expect(useMeasurementStore.getState().historyByRoom[roomId]).toBeUndefined();
  });

  it('gecmis odalar arasinda izole — bir odada geri almak digerini etkilemez', () => {
    const { addRoom, addWindow, setSegmentWidth, selectRoom } = useMeasurementStore.getState();

    const roomA = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winA = useMeasurementStore.getState().rooms.find((room) => room.id === roomA)!.windows[0];
    setSegmentWidth(winA.id, winA.widthSegments[0].id, 96);

    const roomB = addRoom()!; // otomatik secili olur
    addWindow(BASE_BOX_DP);
    const winB = useMeasurementStore.getState().rooms.find((room) => room.id === roomB)!.windows[0];
    setSegmentWidth(winB.id, winB.widthSegments[0].id, 200);

    // roomB secili — undo yalniz roomB'nin son degisikligini geri alir.
    useMeasurementStore.getState().undo();
    const winBAfter = useMeasurementStore.getState().rooms.find((room) => room.id === roomB)!.windows[0];
    expect(winBAfter.widthSegments[0].width).toBeNull();

    // roomA'nin degisikligi etkilenmedi.
    const winAUnaffected = useMeasurementStore.getState().rooms.find((room) => room.id === roomA)!.windows[0];
    expect(winAUnaffected.widthSegments[0].width).toBe(96);

    // roomA'ya donup geri alinca roomA'nin KENDI gecmisi hala yerinde.
    selectRoom(roomA);
    useMeasurementStore.getState().undo();
    const winAAfterUndo = useMeasurementStore.getState().rooms.find((room) => room.id === roomA)!.windows[0];
    expect(winAAfterUndo.widthSegments[0].width).toBeNull();
  });

  it('olcu yazmayi geri almak alani onceki degerine dondurur', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    setSegmentWidth(winId, segmentId, 96);
    setSegmentWidth(winId, segmentId, 180);

    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].width).toBe(96);
  });

  it('hicbir sey degistirmeyen eylem gecmise YAZILMAZ', () => {
    const { addRoom, addWindow, addSegment, moveSegmentUp, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId, 'glass');
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    const depth = useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0;

    // Ilk parcayi yukari tasima denemesi, eslesmeyen id, ayni degeri tekrar yazma.
    moveSegmentUp(winId, segmentId);
    setSegmentWidth('olmayan-pencere', segmentId, 5);
    setSegmentWidth(winId, segmentId, null);

    expect(useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0).toBe(depth);
  });

  it('yeni bir degisiklik ileri yiginini bosaltir', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);
    useMeasurementStore.getState().undo();
    expect(useMeasurementStore.getState().historyByRoom[roomId].future).toHaveLength(1);

    setSegmentWidth(win.id, win.widthSegments[0].id, 200);

    expect(useMeasurementStore.getState().historyByRoom[roomId].future).toHaveLength(0);
  });

  it('secim degisikligi gecmise yazilmaz — geri alinacak bir sey degil', () => {
    const { addRoom, addWindow, setSegmentWidth, selectRoom, selectWindow } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP); // gecmise giren tek eylem — depth 1 olsun
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);
    const depth = useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0;

    selectRoom(roomId);
    selectWindow(win.id);
    selectWindow(null);

    expect(useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0).toBe(depth);
  });

  it('gecmis bosken undo, ileri yigini bosken redo hicbir sey yapmaz', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    // Hic oda yokken (selectedRoomId null) undo/redo sessizce hicbir sey yapmaz.
    useMeasurementStore.getState().undo();
    useMeasurementStore.getState().redo();
    expect(useMeasurementStore.getState().rooms).toEqual([]);

    addRoom(); // gecmise girmez
    addWindow(BASE_BOX_DP); // gecmise giren tek eylem, future hala bos
    useMeasurementStore.getState().redo();

    expect(useMeasurementStore.getState().rooms[0].windows).toHaveLength(1);
  });

  it('gecmis HISTORY_LIMIT ile sinirli — en eski adim duser (oda basina)', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addBlankWindow();
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    for (let index = 0; index < 60; index += 1) addSegment(winId, 'glass');

    expect(useMeasurementStore.getState().historyByRoom[roomId].past.length).toBeLessThanOrEqual(50);
  });
});

/**
 * Sipariş Akışı Tur 1c — odalar artık siparişin altında (contract §6, §8).
 * Bu blok yukarıdaki 74 testten AYRI: onlar tek siparişlik oda/pencere
 * davranışını sınıyor (resetStore'un kurduğu varsayılan siparişle), burada
 * yalnız SİPARİŞLER ARASI izolasyon ve geçiş kuralları test ediliyor.
 */
describe('measurementStore — sipariş bağlamı (Sipariş Akışı Tur 1c)', () => {
  beforeEach(resetStore);

  it('seçili sipariş yokken addRoom no-op — null döner, oda oluşmaz (contract §8)', () => {
    useMeasurementStore.setState({ selectedOrderId: null, rooms: [] });

    const id = useMeasurementStore.getState().addRoom();

    expect(id).toBeNull();
    expect(useMeasurementStore.getState().rooms).toEqual([]);
  });

  it('createOrder yeni siparişi seçili yapar, boş rooms aynasıyla başlar', () => {
    const orderId = useMeasurementStore.getState().createOrder('customer-1');

    const state = useMeasurementStore.getState();
    expect(state.selectedOrderId).toBe(orderId);
    expect(state.rooms).toEqual([]);
    expect(state.selectedRoomId).toBeNull();

    const order = state.orders.find((candidate) => candidate.id === orderId)!;
    expect(order.customerId).toBe('customer-1');
    expect(order.status).toBe('draft');
    expect(order.deliveryDate).toBeNull();
    expect(order.modelNo).toBeNull();
    expect(order.note).toBeNull();
    expect(order.rooms).toEqual([]);
  });

  it('sipariş numarası mevcut en büyük + 1 — ikinci sipariş #2 alır', () => {
    // resetStore zaten #1'i açtı; ikinci createOrder çağrısı #2 almalı.
    const secondId = useMeasurementStore.getState().createOrder('customer-1');

    const orders = useMeasurementStore.getState().orders;
    expect(orders.find((order) => order.id === secondId)!.number).toBe(2);
  });

  it('bir siparişte eklenen oda, başka siparişe geçilince görünmez (contract §8)', () => {
    const orderAId = useMeasurementStore.getState().selectedOrderId!; // resetStore'un varsayılan siparişi
    const { addRoom, createOrder, selectOrder } = useMeasurementStore.getState();

    const roomAId = addRoom()!;
    expect(useMeasurementStore.getState().rooms.map((room) => room.id)).toEqual([roomAId]);

    const orderBId = createOrder('customer-2');
    expect(useMeasurementStore.getState().rooms).toEqual([]); // B'nin odası yok — A'nınki sızmadı

    addRoom(); // B'ye ait yeni oda
    expect(useMeasurementStore.getState().rooms).toHaveLength(1);
    expect(useMeasurementStore.getState().rooms[0].id).not.toBe(roomAId);

    selectOrder(orderAId);
    expect(useMeasurementStore.getState().rooms.map((room) => room.id)).toEqual([roomAId]); // A'nın odası geri geldi

    selectOrder(orderBId);
    expect(useMeasurementStore.getState().rooms).toHaveLength(1);
    expect(useMeasurementStore.getState().rooms[0].id).not.toBe(roomAId);
  });

  it('orders dizisindeki rooms alanı her mutasyonda güncel kalır (ayna gerçekten senkron)', () => {
    const orderId = useMeasurementStore.getState().selectedOrderId!;
    const { addRoom, renameRoom } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    renameRoom(roomId, 'Salon');

    const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId)!;
    expect(order.rooms).toHaveLength(1);
    expect(order.rooms[0].name).toBe('Salon');
  });

  it('selectOrder eşleşmeyen id ile sessizce hiçbir şey yapmaz', () => {
    const before = useMeasurementStore.getState();

    useMeasurementStore.getState().selectOrder('olmayan-siparis');

    const after = useMeasurementStore.getState();
    expect(after.selectedOrderId).toBe(before.selectedOrderId);
    expect(after.rooms).toEqual(before.rooms);
  });

  it('geri al / ileri al yığını sipariş değişince karışmaz (FAZ0 §7m G10b, oda başına kural bozulmadan)', () => {
    const { addRoom, addWindow, createOrder, selectOrder, undo } = useMeasurementStore.getState();

    const orderAId = useMeasurementStore.getState().selectedOrderId!;
    const roomAId = addRoom()!;
    addWindow(BASE_BOX_DP); // A'nın odasında 1 pencere, geçmişe 1 adım yazıldı

    const orderBId = createOrder('customer-2');
    const roomBId = addRoom()!;
    addWindow(BASE_BOX_DP);
    addWindow(BASE_BOX_DP); // B'nin odasında 2 pencere, geçmişe 2 adım yazıldı

    // B'de bir geri al: yalnız B'nin son eylemini etkiler.
    undo();
    expect(useMeasurementStore.getState().rooms.find((room) => room.id === roomBId)?.windows).toHaveLength(1);

    // A'ya dönünce A'nın penceresi hâlâ duruyor — B'deki undo A'yı etkilemedi.
    selectOrder(orderAId);
    expect(useMeasurementStore.getState().rooms.find((room) => room.id === roomAId)?.windows).toHaveLength(1);

    // A'da geri al: A'nın kendi (tek) adımı geri alınır, pencere gider.
    undo();
    expect(useMeasurementStore.getState().rooms.find((room) => room.id === roomAId)?.windows).toHaveLength(0);

    // B'ye dönünce B'nin geçmişi hâlâ kendi hâlinde (A'daki undo B'yi etkilemedi):
    // ileri al (redo) B'de hâlâ 2. pencereyi geri getirebilmeli.
    selectOrder(orderBId);
    useMeasurementStore.getState().redo();
    expect(useMeasurementStore.getState().rooms.find((room) => room.id === roomBId)?.windows).toHaveLength(2);
  });
});

/**
 * Sipariş Akışı Tur 1c-3 — ayna kaldırıldı (contract §6b borç ödemesi):
 * `rooms` artık `orders`tan TÜRETİLİR, ayrı bir yazım yolu yok. Yukarıdaki
 * bütün testler bu davranış değişmeden geçiyor (81 test); burada yalnız
 * 1c-3'e özgü YENİ kurallar — durum geçişi ve türetmenin kendisi.
 */
describe('measurementStore — Tur 1c-3 (contract §6b, §7c-2/3)', () => {
  beforeEach(resetStore);

  it('yeni sipariş "draft" doğar, addRoom ilk odayı ekleyince "measuring"e geçer (contract §7c)', () => {
    const orderId = useMeasurementStore.getState().selectedOrderId!;
    expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)!.status).toBe('draft');

    useMeasurementStore.getState().addRoom();

    expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)!.status).toBe('measuring');
  });

  it('bütün odalar silinse bile durum "draft"a DÖNMEZ (contract §7c-2/3: geri dönmez)', () => {
    const orderId = useMeasurementStore.getState().selectedOrderId!;
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)!.status).toBe('measuring');

    removeRoom(roomId);

    expect(useMeasurementStore.getState().rooms).toEqual([]);
    expect(useMeasurementStore.getState().orders.find((order) => order.id === orderId)!.status).toBe('measuring');
  });

  it('ikinci addRoom zaten "measuring" olan siparişe dokunmaz (yalnız ilk oda geçişi tetikler)', () => {
    const orderId = useMeasurementStore.getState().selectedOrderId!;
    const { addRoom } = useMeasurementStore.getState();

    addRoom();
    addRoom();

    const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId)!;
    expect(order.status).toBe('measuring');
    expect(order.rooms).toHaveLength(2);
  });

  it('rooms her zaman orders[selectedOrderId].rooms ile birebir aynı referans (ikinci bir yazım yolu yok)', () => {
    const { addRoom, addWindow, setSegmentWidth, renameRoom, undo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    setSegmentWidth(winId, useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id, 96);
    renameRoom(roomId, 'Salon');

    function selectedOrderRooms() {
      const state = useMeasurementStore.getState();
      const order = state.orders.find((candidate) => candidate.id === state.selectedOrderId)!;
      return { rooms: state.rooms, orderRooms: order.rooms };
    }

    let snapshot = selectedOrderRooms();
    expect(snapshot.rooms).toBe(snapshot.orderRooms);

    undo();
    snapshot = selectedOrderRooms();
    expect(snapshot.rooms).toBe(snapshot.orderRooms);
  });
});

describe('measurementStore — mekanik bir cama bağlanır (Tur E2, contract §3i-E2)', () => {
  beforeEach(resetStore);

  /** D·C·D·C pencere (varsayılan D·C·D'ye bir cam eklenir): cam id'leri `glasses`. */
  function setupDcdc() {
    const roomId = useMeasurementStore.getState().addRoom()!;
    useMeasurementStore.getState().addWindow(BASE_BOX_DP);
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    useMeasurementStore.getState().addSegment(winId, 'glass');
    const win = () => useMeasurementStore.getState().rooms[0].windows[0];
    const depth = () => useMeasurementStore.getState().historyByRoom[roomId].past.length;
    const glasses = win().widthSegments.filter((segment) => segment.kind === 'glass').map((segment) => segment.id);
    return { winId, win, depth, glasses };
  }
  const store = () => useMeasurementStore.getState();
  const bound = (layers: Array<{ segmentId?: string | null }>) => layers.map((layer) => layer.segmentId);

  it('addMechanical camı otomatik seçer: Stor→Cam 1, Stor→Cam 2, Jaluzi→Cam 1', () => {
    const { winId, win, glasses } = setupDcdc();
    store().addMechanical(winId, 'stor');
    store().addMechanical(winId, 'stor');
    store().addMechanical(winId, 'jaluzi');
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[1], glasses[0]]);
  });

  it('cam yoksa addMechanical camsız (null) ekler', () => {
    store().addRoom();
    addBlankWindow();
    const winId = store().rooms[0].windows[0].id;
    store().addMechanical(winId, 'stor');
    expect(store().rooms[0].windows[0].productLayers[0]).toMatchObject({ segmentId: null });
  });

  it('setMechanicalSegment: cam seçer, cam varken null kabul etmez, geri alınır', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor');
    const layerId = win().productLayers[0].id;
    const base = depth();

    store().setMechanicalSegment(winId, layerId, glasses[1]);
    expect(bound(win().productLayers as never)).toEqual([glasses[1]]);
    store().setMechanicalSegment(winId, layerId, null); // cam varken sessizce yok sayılır (§3j/4)
    expect(bound(win().productLayers as never)).toEqual([glasses[1]]);
    expect(depth()).toBe(base + 1);

    store().undo();
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);
  });

  it('setMechanicalSegment: geçersiz (yok, duvar, mekanik olmayan katman) ve değişmeyen değer geçmişe girmez', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addTul(winId);
    store().addMechanical(winId, 'stor');
    const [tul, mech] = win().productLayers;
    const wallId = win().widthSegments.find((segment) => segment.kind === 'wall')!.id;
    const base = depth();

    store().setMechanicalSegment(winId, mech.id, glasses[0]); // zaten Cam 1
    store().setMechanicalSegment(winId, mech.id, 'yok');
    store().setMechanicalSegment(winId, mech.id, wallId);
    store().setMechanicalSegment(winId, tul.id, glasses[1]);
    store().setMechanicalSegment(winId, 'olmayan-katman', glasses[1]);
    store().setMechanicalSegment('olmayan-pencere', mech.id, glasses[1]);
    expect(depth()).toBe(base);
    expect(win().productLayers[1]).toMatchObject({ segmentId: glasses[0] });
  });

  it('removeSegment: hedefte aynı tür varsa bağlı mekanik silinir, geri al tek adımda cam ve mekaniği getirir', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    store().addMechanical(winId, 'stor'); // Cam 2
    const segmentCount = win().widthSegments.length;
    const base = depth();

    store().removeSegment(winId, glasses[1]);
    expect(win().widthSegments).toHaveLength(segmentCount - 1);
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);
    expect(depth()).toBe(base + 1);

    store().undo();
    expect(win().widthSegments).toHaveLength(segmentCount);
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[1]]);
  });

  it('removeSegment: farklı tür sol komşu cama taşınır (Cam 1: stor, Cam 2: jaluzi)', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    store().addMechanical(winId, 'jaluzi'); // Cam 1 (jaluzi sayımı ayrı)
    const jaluziId = win().productLayers[1].id;
    store().setMechanicalSegment(winId, jaluziId, glasses[1]);
    const base = depth();

    store().removeSegment(winId, glasses[1]);
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[0]]);
    expect(depth()).toBe(base + 1);
    store().undo();
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[1]]);
  });

  it('removeSegment: solda cam yoksa sağdaki cama taşınır; son cam silinince null olur, ilk cam gelince geri bağlanır', () => {
    const { winId, win, glasses } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    store().removeSegment(winId, glasses[0]);
    expect(bound(win().productLayers as never)).toEqual([glasses[1]]);

    store().removeSegment(winId, glasses[1]);
    expect(bound(win().productLayers as never)).toEqual([null]);
    expect(win().productLayers).toHaveLength(1);

    store().addSegment(winId, 'glass');
    const newGlass = win().widthSegments.find((segment) => segment.kind === 'glass')!.id;
    expect(bound(win().productLayers as never)).toEqual([newGlass]);
  });

  it('addSegment(glass) cam yokken: null mekanikler aynı geçmiş adımında bağlanır; undo ikisini geri alır', () => {
    store().addRoom();
    addBlankWindow();
    const winId = store().rooms[0].windows[0].id;
    store().addMechanical(winId, 'stor');
    const roomId = store().selectedRoomId!;
    const depth = () => store().historyByRoom[roomId].past.length;
    const base = depth();

    store().addSegment(winId, 'glass');
    const glassId = store().rooms[0].windows[0].widthSegments[0].id;
    expect(bound(store().rooms[0].windows[0].productLayers as never)).toEqual([glassId]);
    expect(depth()).toBe(base + 1);

    store().undo();
    expect(store().rooms[0].windows[0].widthSegments).toHaveLength(0);
    expect(bound(store().rooms[0].windows[0].productLayers as never)).toEqual([null]);
  });

  it('setSegmentKind duvar→cam, cam yokken: null mekanikler bağlanır', () => {
    store().addRoom();
    addBlankWindow();
    const winId = store().rooms[0].windows[0].id;
    store().addSegment(winId, 'wall');
    store().addMechanical(winId, 'jaluzi');
    const wallId = store().rooms[0].windows[0].widthSegments[0].id;

    store().setSegmentKind(winId, wallId, 'glass');
    expect(bound(store().rooms[0].windows[0].productLayers as never)).toEqual([wallId]);
  });

  it('removeSegment: olmayan parça geçmişe girmez; bağsız cam silinince mekanikler yerinde kalır', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    const base = depth();
    store().removeSegment(winId, 'yok');
    expect(depth()).toBe(base);
    store().removeSegment(winId, glasses[1]);
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);
    expect(depth()).toBe(base + 1);
  });

  it('setSegmentKind cam→duvar: bağlı mekanikler tek adımda sağ komşu cama taşınır (solda cam yok); değişmeyen çağrı geçmişe girmez', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    const base = depth();

    store().setSegmentKind(winId, glasses[0], 'wall');
    expect(win().widthSegments.find((segment) => segment.id === glasses[0])!.kind).toBe('wall');
    expect(bound(win().productLayers as never)).toEqual([glasses[1]]);
    expect(depth()).toBe(base + 1);

    store().undo();
    expect(win().widthSegments.find((segment) => segment.id === glasses[0])!.kind).toBe('glass');
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);

    store().setSegmentKind(winId, glasses[0], 'glass'); // zaten cam
    expect(depth()).toBe(base);
  });

  it('setSegmentKind: son cam duvara dönünce mekanikler null olur', () => {
    const { winId, win, glasses } = setupDcdc();
    store().removeSegment(winId, glasses[1]);
    store().addMechanical(winId, 'stor');
    store().setSegmentKind(winId, glasses[0], 'wall');
    expect(bound(win().productLayers as never)).toEqual([null]);
  });

  it('addMechanicalToEmptyGlasses: boş her cama soldan sağa birer mekanik, tek geçmiş adımı, tek geri al', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanical(winId, 'stor'); // Cam 1
    const base = depth();

    store().addMechanicalToEmptyGlasses(winId, 'stor');
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[1]]);
    expect(depth()).toBe(base + 1);

    store().undo();
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);
  });

  it('addMechanicalToEmptyGlasses: boş cam yoksa geçmişe girmez; başka tür sayılmaz', () => {
    const { winId, win, glasses, depth } = setupDcdc();
    store().addMechanicalToEmptyGlasses(winId, 'stor');
    const base = depth();
    store().addMechanicalToEmptyGlasses(winId, 'stor');
    expect(depth()).toBe(base);
    expect(win().productLayers).toHaveLength(2);

    store().addMechanicalToEmptyGlasses(winId, 'jaluzi');
    expect(bound(win().productLayers as never)).toEqual([glasses[0], glasses[1], glasses[0], glasses[1]]);
    expect(depth()).toBe(base + 1);
  });

  it('addMechanicalToEmptyGlasses: cam yokken yok sayılır', () => {
    store().addRoom();
    addBlankWindow();
    const winId = store().rooms[0].windows[0].id;
    store().addMechanicalToEmptyGlasses(winId, 'stor');
    expect(store().rooms[0].windows[0].productLayers).toHaveLength(0);
  });

  it('23 camda tek dokunuş 23 stor, tek geri al', () => {
    const roomId = store().addRoom()!;
    store().addWindow(BASE_BOX_DP);
    const winId = store().rooms[0].windows[0].id;
    for (let i = 0; i < 22; i += 1) store().addSegment(winId, 'glass');
    const glassCount = store().rooms[0].windows[0].widthSegments.filter((segment) => segment.kind === 'glass').length;
    const base = store().historyByRoom[roomId].past.length;

    store().addMechanicalToEmptyGlasses(winId, 'stor');
    expect(store().rooms[0].windows[0].productLayers).toHaveLength(glassCount);
    expect(store().historyByRoom[roomId].past.length).toBe(base + 1);
    store().undo();
    expect(store().rooms[0].windows[0].productLayers).toHaveLength(0);
  });

  it("moveSegmentDown segmentId'ye dokunmaz", () => {
    const { winId, win, glasses } = setupDcdc();
    store().addMechanical(winId, 'stor');
    store().moveSegmentDown(winId, glasses[0]);
    expect(bound(win().productLayers as never)).toEqual([glasses[0]]);
  });
});
