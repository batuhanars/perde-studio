import { Keyboard } from 'react-native';

import type { QuickOrder } from '../domain/order';
import { useMeasurementStore } from './measurementStore';

/** Her testten önce depoyu temiz duruma döndürür — Zustand store'u modül tekil (singleton). */
function resetStore() {
  useMeasurementStore.setState({
    orders: [],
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
  useMeasurementStore.getState().createOrder('test-customer', 'detailed');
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

  it('addWindow seçili odaya şablondan bir pencere ekler', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    const id = addRoom()!;
    addWindow('balconyDoor');

    const room = useMeasurementStore.getState().rooms.find((r) => r.id === id)!;
    expect(room.windows).toHaveLength(1);
    expect(room.windows[0].templateType).toBe('balconyDoor');
    expect(room.windows[0].widthSegments).toHaveLength(2);
    for (const segment of room.windows[0].widthSegments) {
      expect(segment.width).toBeNull();
    }
  });

  it('addWindow seçili oda yokken hiçbir şey yapmaz (F0-2, contract §7d)', () => {
    // Hiç oda eklenmedi, selectedRoomId null.
    useMeasurementStore.getState().addWindow('straight');

    expect(useMeasurementStore.getState().rooms).toEqual([]);
  });

  it('addWindow sadece seçili odayı değiştirir, diğer odalara dokunmaz', () => {
    const { addRoom, addWindow, selectRoom } = useMeasurementStore.getState();

    const firstId = addRoom()!;
    const secondId = addRoom()!;
    selectRoom(firstId);

    addWindow('straight');

    const rooms = useMeasurementStore.getState().rooms;
    const first = rooms.find((r) => r.id === firstId)!;
    const second = rooms.find((r) => r.id === secondId)!;
    expect(first.windows).toHaveLength(1);
    expect(second.windows).toHaveLength(0);
  });

  it('setSegmentWidth bir parçanın değerini yazar (F0-7, tuş takımının Tamam tuşu)', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow('balconyDoor');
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
    addWindow('balconyDoor');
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
    addWindow('balconyDoor'); // 2 parça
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
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    setSegmentWidth('olmayan-pencere', 'olmayan-parca', 200);

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('addWindow yeni pencereyi seçili yapar (G5a: sağ panel hemen göstersin)', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');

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
    addWindow('straight');
    addWindow('balconyDoor');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows;

    removeWindow(first.id);

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows).toHaveLength(1);
    expect(windows[0].id).toBe(second.id);
  });

  it('removeWindow silinen pencere sortIndex\'ini 0..n-1 araliginda yeniden numaralar', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    addWindow('straight');
    addWindow('straight');
    const [first, , third] = useMeasurementStore.getState().rooms[0].windows;

    removeWindow(first.id);

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows.map((win) => win.sortIndex)).toEqual([0, 1]);
    expect(windows[1].id).toBe(third.id);
  });

  it('removeWindow silinen pencere seciliyse secim bosalir', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(useMeasurementStore.getState().selectedWindowId).toBe(win.id); // addWindow secili yapar

    removeWindow(win.id);

    expect(useMeasurementStore.getState().selectedWindowId).toBeNull();
  });

  it('removeWindow secili olmayan bir pencereyi silerse secimi degistirmez', () => {
    const { addRoom, addWindow, selectWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    addWindow('straight');
    const [first, second] = useMeasurementStore.getState().rooms[0].windows;
    selectWindow(second.id);

    removeWindow(first.id);

    expect(useMeasurementStore.getState().selectedWindowId).toBe(second.id);
  });

  it('removeWindow eslesmeyen id ile sessizce hicbir sey yapmaz', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    removeWindow('olmayan-pencere');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('removeWindow geri alinabilir (oda ici eylem, G10b)', () => {
    const { addRoom, addWindow, removeWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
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
    addWindow('straight');
    addWindow('straight');

    const windows = useMeasurementStore.getState().rooms[0].windows;
    expect(windows[0].canvasPosition).toEqual({ x: 0, y: 0 });
    expect(windows[1].canvasPosition).toEqual({ x: 1 + 96 / 390, y: 0 });
  });

  it('moveWindow konumu yazar', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];

    moveWindow(win.id, { x: 2.5, y: -1.25 });

    expect(useMeasurementStore.getState().rooms[0].windows[0].canvasPosition).toEqual({ x: 2.5, y: -1.25 });
  });

  it('moveWindow aynı konuma taşımak no-op — geçmişe yazılmaz', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const depth = useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0;

    moveWindow(win.id, win.canvasPosition);

    expect(useMeasurementStore.getState().historyByRoom[roomId]?.past.length ?? 0).toBe(depth);
  });

  it('moveWindow eşleşmeyen id ile sessizce hiçbir şey yapmaz', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    moveWindow('olmayan-pencere', { x: 5, y: 5 });

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });

  it('moveWindow geri alınabilir — geçmişe tek adım', () => {
    const { addRoom, addWindow, moveWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    const original = win.canvasPosition;

    moveWindow(win.id, { x: 4, y: 1 });
    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].canvasPosition).toEqual(original);
  });

  it('addSegment width: null ile yeni bir parça ekler', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank'); // parçasız doğar

    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);

    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    expect(segments).toHaveLength(1);
    expect(segments[0].width).toBeNull();
    expect(segments[0].sortIndex).toBe(0);
  });

  it('removeSegment son parçayı da silebilir — parçasız pencere geçerlidir', () => {
    const { addRoom, addWindow, addSegment, removeSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;

    removeSegment(winId, segmentId);

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments).toEqual([]);
  });

  it('parça silindikten sonra kalan + yeni parçalar 0..n-1 aralığında kesintisiz ve benzersiz sortIndex alır', () => {
    const { addRoom, addWindow, addSegment, removeSegment, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    // Üç parça ekle, kimliklerini width değeriyle etiketle: A=10, B=20, C=30.
    addSegment(winId);
    addSegment(winId);
    addSegment(winId);
    const initial = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentWidth(winId, initial[0].id, 10);
    setSegmentWidth(winId, initial[1].id, 20);
    setSegmentWidth(winId, initial[2].id, 30);

    // Ortadakini (B=20) sil, yeni bir parça ekle (D, width null).
    const middle = useMeasurementStore
      .getState()
      .rooms[0].windows[0].widthSegments.find((s) => s.width === 20)!;
    removeSegment(winId, middle.id);
    addSegment(winId);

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
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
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
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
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
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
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
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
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
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    addSegment('olmayan-pencere');
    removeSegment('olmayan-pencere', 'olmayan-parca');
    moveSegmentUp('olmayan-pencere', 'olmayan-parca');
    moveSegmentDown('olmayan-pencere', 'olmayan-parca');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });
  // --- G5b: yükseklik noktaları (F0-4) ---
  // Değişmez kural: her genişlik parçası için tam olarak bir yükseklik
  // noktası; sırası parçaların sırası; yetim nokta yok. Kural store'un
  // `updateWindowSegments` sınırında uygulanıyor, aşağıdaki testler onu
  // parçalara dokunan HER eylem üzerinden doğruluyor.

  it('addWindow her parça için bir yükseklik noktası doğurur, hepsi null (F0-4, F0-6)', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    addRoom();
    addWindow('balconyDoor'); // iki parçayla doğar

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.heightPoints).toHaveLength(win.widthSegments.length);
    expect(win.heightPoints.map((point) => point.segmentId)).toEqual(
      win.widthSegments.map((segment) => segment.id)
    );
    expect(win.heightPoints.every((point) => point.height === null)).toBe(true);
  });

  it('addSegment eklenen parçaya bir yükseklik noktası açar', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank'); // parçasız doğar
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    expect(useMeasurementStore.getState().rooms[0].windows[0].heightPoints).toEqual([]);

    addSegment(winId);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.heightPoints).toHaveLength(1);
    expect(win.heightPoints[0].segmentId).toBe(win.widthSegments[0].id);
    expect(win.heightPoints[0].height).toBeNull();
  });

  it('removeSegment o parçanın yükseklik noktasını da düşürür — yetim nokta kalmaz', () => {
    const { addRoom, addWindow, addSegment, removeSegment, setSegmentHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentHeight(winId, segments[0].id, 255);
    setSegmentHeight(winId, segments[1].id, 258);

    removeSegment(winId, segments[0].id);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.heightPoints).toHaveLength(1);
    expect(win.heightPoints[0].segmentId).toBe(segments[1].id);
    // Kalan parçanın ölçüsü komşusunun silinmesinden etkilenmez.
    expect(win.heightPoints[0].height).toBe(258);
  });

  it('moveSegmentUp/Down yükseklikleri parçalarıyla birlikte taşır', () => {
    const { addRoom, addWindow, addSegment, moveSegmentDown, setSegmentHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    setSegmentHeight(winId, segments[0].id, 255);
    setSegmentHeight(winId, segments[1].id, 258);

    moveSegmentDown(winId, segments[0].id);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.widthSegments.map((segment) => segment.id)).toEqual([segments[1].id, segments[0].id]);
    // Nokta sırası parça sırasını izler; ölçüler parçalarıyla gitti.
    expect(win.heightPoints.map((point) => point.segmentId)).toEqual([segments[1].id, segments[0].id]);
    expect(win.heightPoints.map((point) => point.height)).toEqual([258, 255]);
  });

  it('setSegmentWidth yükseklikleri bozmaz (parça listesi değişmediği için nokta da değişmez)', () => {
    const { addRoom, addWindow, setSegmentWidth, setSegmentHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    setSegmentHeight(winId, segmentId, 255);

    setSegmentWidth(winId, segmentId, 96);

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.heightPoints).toHaveLength(1);
    expect(win.heightPoints[0].height).toBe(255);
  });

  it('setSegmentHeight null yazarak alanı boşaltır (F0-6 — "Sil" sıfırlamaz, boşaltır)', () => {
    const { addRoom, addWindow, setSegmentHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    setSegmentHeight(winId, segmentId, 255);

    setSegmentHeight(winId, segmentId, null);

    const height = useMeasurementStore.getState().rooms[0].windows[0].heightPoints[0].height;
    expect(height).toBeNull();
    expect(height).not.toBe(0);
  });

  it('setSegmentHeight yalnız hedef noktayı değiştirir, eşleşmeyen id hiçbir şeye dokunmaz', () => {
    const { addRoom, addWindow, addSegment, setSegmentHeight } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;

    setSegmentHeight(winId, segments[0].id, 255);
    const before = useMeasurementStore.getState().rooms;

    setSegmentHeight('olmayan-pencere', segments[0].id, 999);
    setSegmentHeight(winId, 'olmayan-parca', 999);

    expect(useMeasurementStore.getState().rooms).toEqual(before);
    const points = useMeasurementStore.getState().rooms[0].windows[0].heightPoints;
    expect(points.map((point) => point.height)).toEqual([255, null]);
  });
  // --- G6: urun katmanlari (F0-8, F0-9) ---

  it('addProductLayer katmani tip ve konumuyla ekler (F0-8)', () => {
    const { addRoom, addWindow, addProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    addProductLayer(win.id, 'stor', { kind: 'segment', segmentId: win.widthSegments[0].id });

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers).toHaveLength(1);
    expect(layers[0].type).toBe('stor');
    expect(layers[0].position).toEqual({ kind: 'segment', segmentId: win.widthSegments[0].id });
  });

  it('removeProductLayer yalnız hedef katmanı siler', () => {
    const { addRoom, addWindow, addProductLayer, removeProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addProductLayer(winId, 'stor', { kind: 'fullWidth' });
    addProductLayer(winId, 'tul', { kind: 'fullWidth' });
    const first = useMeasurementStore.getState().rooms[0].windows[0].productLayers[0];

    removeProductLayer(winId, first.id);

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers).toHaveLength(1);
    expect(layers[0].type).toBe('tul');
  });

  it('parça silinince o parçadaki katmanın konumu null olur, katman durur (contract §7i)', () => {
    const { addRoom, addWindow, addSegment, removeSegment, addProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    addSegment(winId);
    const segments = useMeasurementStore.getState().rooms[0].windows[0].widthSegments;
    addProductLayer(winId, 'stor', { kind: 'segment', segmentId: segments[0].id });
    addProductLayer(winId, 'fon', { kind: 'segment', segmentId: segments[1].id });

    removeSegment(winId, segments[0].id);

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    // Katman SİLİNMEDİ — ustanın satacağı ürün bir ölçü düzeltmesiyle yok olmaz.
    expect(layers).toHaveLength(2);
    expect(layers[0].position).toBeNull();
    // Konumu "tam genişlik"e ÇEVRİLMEDİ de — o, konumu yanlış söylemek olurdu.
    expect(layers[0].position).not.toEqual({ kind: 'fullWidth' });
    expect(layers[1].position).toEqual({ kind: 'segment', segmentId: segments[1].id });
  });

  it('tam genişlik katmanı parça silinmesinden etkilenmez', () => {
    const { addRoom, addWindow, addSegment, removeSegment, addProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    addProductLayer(winId, 'kornis', { kind: 'fullWidth' });

    removeSegment(winId, segmentId);

    const layers = useMeasurementStore.getState().rooms[0].windows[0].productLayers;
    expect(layers[0].position).toEqual({ kind: 'fullWidth' });
  });

  it("addProductLayer/removeProductLayer eşleşmeyen pencere id'sinde sessizce hiçbir şey yapmaz", () => {
    const { addRoom, addWindow, addProductLayer, removeProductLayer } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    addProductLayer('olmayan-pencere', 'stor', { kind: 'fullWidth' });
    removeProductLayer('olmayan-pencere', 'olmayan-katman');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });
  // --- G7: isaretler (F0-11) ---

  it('toggleMark isareti acar ve kapatir', () => {
    const { addRoom, addWindow, toggleMark } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    toggleMark(winId, 'curve');
    expect(useMeasurementStore.getState().rooms[0].windows[0].marks.map((m) => m.type)).toEqual(['curve']);

    toggleMark(winId, 'curve');
    expect(useMeasurementStore.getState().rooms[0].windows[0].marks).toEqual([]);
  });

  it('isaretler pencereye aittir — parca silinmesi onlara dokunmaz', () => {
    const { addRoom, addWindow, addSegment, removeSegment, toggleMark } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    toggleMark(winId, 'sill');

    removeSegment(winId, segmentId);

    expect(useMeasurementStore.getState().rooms[0].windows[0].marks.map((m) => m.type)).toEqual(['sill']);
  });

  it('toggleMark yalnız hedef pencereyi degistirir', () => {
    const { addRoom, addWindow, toggleMark } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    addWindow('straight');
    const windows = useMeasurementStore.getState().rooms[0].windows;

    toggleMark(windows[0].id, 'notch');

    const after = useMeasurementStore.getState().rooms[0].windows;
    expect(after[0].marks).toHaveLength(1);
    expect(after[1].marks).toEqual([]);
  });

  it('toggleMark eslesmeyen pencere id ile sessizce hicbir sey yapmaz', () => {
    const { addRoom, addWindow, toggleMark } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const before = useMeasurementStore.getState().rooms;

    toggleMark('olmayan-pencere', 'curve');

    expect(useMeasurementStore.getState().rooms).toEqual(before);
  });
  // --- G10b: geri al / ileri al oda basina (sahibi karari 2026-09-14,
  // contract SS7m — SS7k'yi ezer). Gecmis artik ODA BASINA: oda ekleme,
  // silme, yeniden adlandirma HICBIR ZAMAN gecmise girmez; oda ICINDEKI
  // eylemler (pencere, parca, olcu, urun, isaret) girer ve yalniz o odanin
  // yiginini etkiler. ---

  it('undo son degisikligi geri alir (oda ici eylem)', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);

    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].width).toBeNull();
  });

  it('redo geri alinani tekrar uygular', () => {
    const { addRoom, addWindow, setSegmentWidth } = useMeasurementStore.getState();

    addRoom();
    addWindow('straight');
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
    addWindow('straight');
    const win = useMeasurementStore.getState().rooms[0].windows[0];
    setSegmentWidth(win.id, win.widthSegments[0].id, 96);
    expect(useMeasurementStore.getState().historyByRoom[roomId]).toBeDefined();

    removeRoom(roomId);

    expect(useMeasurementStore.getState().historyByRoom[roomId]).toBeUndefined();
  });

  it('gecmis odalar arasinda izole — bir odada geri almak digerini etkilemez', () => {
    const { addRoom, addWindow, setSegmentWidth, selectRoom } = useMeasurementStore.getState();

    const roomA = addRoom()!;
    addWindow('straight');
    const winA = useMeasurementStore.getState().rooms.find((room) => room.id === roomA)!.windows[0];
    setSegmentWidth(winA.id, winA.widthSegments[0].id, 96);

    const roomB = addRoom()!; // otomatik secili olur
    addWindow('straight');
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
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    setSegmentWidth(winId, segmentId, 96);
    setSegmentWidth(winId, segmentId, 180);

    useMeasurementStore.getState().undo();

    expect(useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].width).toBe(96);
  });

  it('parca silmeyi geri almak yuksekligini de geri getirir (esitleme zinciri bozulmaz)', () => {
    const { addRoom, addWindow, addSegment, setSegmentHeight, removeSegment } = useMeasurementStore.getState();

    addRoom();
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
    const segmentId = useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id;
    setSegmentHeight(winId, segmentId, 255);
    removeSegment(winId, segmentId);
    expect(useMeasurementStore.getState().rooms[0].windows[0].heightPoints).toEqual([]);

    useMeasurementStore.getState().undo();

    const win = useMeasurementStore.getState().rooms[0].windows[0];
    expect(win.widthSegments).toHaveLength(1);
    expect(win.heightPoints[0].height).toBe(255);
  });

  it('hicbir sey degistirmeyen eylem gecmise YAZILMAZ', () => {
    const { addRoom, addWindow, addSegment, moveSegmentUp, setSegmentWidth } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    addSegment(winId);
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
    addWindow('straight');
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
    addWindow('straight'); // gecmise giren tek eylem — depth 1 olsun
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
    addWindow('straight'); // gecmise giren tek eylem, future hala bos
    useMeasurementStore.getState().redo();

    expect(useMeasurementStore.getState().rooms[0].windows).toHaveLength(1);
  });

  it('gecmis HISTORY_LIMIT ile sinirli — en eski adim duser (oda basina)', () => {
    const { addRoom, addWindow, addSegment } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow('blank');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;

    for (let index = 0; index < 60; index += 1) addSegment(winId);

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
    const orderId = useMeasurementStore.getState().createOrder('customer-1', 'detailed');

    const state = useMeasurementStore.getState();
    expect(state.selectedOrderId).toBe(orderId);
    expect(state.rooms).toEqual([]);
    expect(state.selectedRoomId).toBeNull();

    const order = state.orders.find((candidate) => candidate.id === orderId)!;
    expect(order.customerId).toBe('customer-1');
    expect(order.mode).toBe('detailed');
    expect(order.status).toBe('draft');
    expect(order.deliveryDate).toBeNull();
    expect(order.modelNo).toBeNull();
    expect(order.note).toBeNull();
    if (order.mode !== 'detailed') throw new Error('beklenen: detailed sipariş');
    expect(order.rooms).toEqual([]);
  });

  it('sipariş numarası mevcut en büyük + 1 — ikinci sipariş #2 alır', () => {
    // resetStore zaten #1'i açtı; ikinci createOrder çağrısı #2 almalı.
    const secondId = useMeasurementStore.getState().createOrder('customer-1', 'detailed');

    const orders = useMeasurementStore.getState().orders;
    expect(orders.find((order) => order.id === secondId)!.number).toBe(2);
  });

  it('bir siparişte eklenen oda, başka siparişe geçilince görünmez (contract §8)', () => {
    const orderAId = useMeasurementStore.getState().selectedOrderId!; // resetStore'un varsayılan siparişi
    const { addRoom, createOrder, selectOrder } = useMeasurementStore.getState();

    const roomAId = addRoom()!;
    expect(useMeasurementStore.getState().rooms.map((room) => room.id)).toEqual([roomAId]);

    const orderBId = createOrder('customer-2', 'detailed');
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
    if (order.mode !== 'detailed') throw new Error('beklenen: detailed sipariş');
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
    addWindow('straight'); // A'nın odasında 1 pencere, geçmişe 1 adım yazıldı

    const orderBId = createOrder('customer-2', 'detailed');
    const roomBId = addRoom()!;
    addWindow('straight');
    addWindow('corner'); // B'nin odasında 2 pencere, geçmişe 2 adım yazıldı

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
    if (order.mode !== 'detailed') throw new Error('beklenen: detailed sipariş');
    expect(order.rooms).toHaveLength(2);
  });

  it('rooms her zaman orders[selectedOrderId].rooms ile birebir aynı referans (ikinci bir yazım yolu yok)', () => {
    const { addRoom, addWindow, setSegmentWidth, renameRoom, undo } = useMeasurementStore.getState();

    const roomId = addRoom()!;
    addWindow('straight');
    const winId = useMeasurementStore.getState().rooms[0].windows[0].id;
    setSegmentWidth(winId, useMeasurementStore.getState().rooms[0].windows[0].widthSegments[0].id, 96);
    renameRoom(roomId, 'Salon');

    function selectedOrderRooms() {
      const state = useMeasurementStore.getState();
      const order = state.orders.find((candidate) => candidate.id === state.selectedOrderId)!;
      if (order.mode !== 'detailed') throw new Error('beklenen: detailed sipariş');
      return { rooms: state.rooms, orderRooms: order.rooms };
    }

    let snapshot = selectedOrderRooms();
    expect(snapshot.rooms).toBe(snapshot.orderRooms);

    undo();
    snapshot = selectedOrderRooms();
    expect(snapshot.rooms).toBe(snapshot.orderRooms);
  });
});

/** Test yardımcısı: bir siparişi id'sine göre bulur ve `QuickOrder`a daraltır. Bulunamazsa ya da detaylıysa fırlatır. */
function getQuickOrder(orderId: string): QuickOrder {
  const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId);
  if (order === undefined || order.mode !== 'quick') throw new Error('beklenen: quick sipariş');
  return order;
}

/**
 * Sipariş Akışı Tur 2a — Hızlı Ölçü'nün store eylemleri (contract §10i).
 * `createOrder`in artık `mode` alması, hızlı siparişin "Grup 1"le doğması,
 * grup/göz eylemlerinin `orderId` alması ve İKİ YÖNLÜ no-op kuralı
 * ("detaylı eylemler seçili sipariş hızlıysa no-op", "hızlı eylemler
 * seçili olmayan/detaylı siparişte no-op") burada test edilir.
 */
describe('measurementStore — Hızlı Ölçü (Sipariş Akışı Tur 2a, contract §10i)', () => {
  beforeEach(resetStore);

  it('createOrder("quick") "Grup 1" ile doğar, selectedOrderId KURULMAZ', () => {
    const before = useMeasurementStore.getState().selectedOrderId; // resetStore'un detaylı siparişi
    const orderId = useMeasurementStore.getState().createOrder('customer-1', 'quick');

    expect(useMeasurementStore.getState().selectedOrderId).toBe(before); // dokunulmadı (contract §10i)

    const order = getQuickOrder(orderId);
    expect(order.status).toBe('draft');
    expect(order.groups).toHaveLength(1);
    expect(order.groups[0].name).toBe('Grup 1');
    expect(order.groups[0].commonHeight).toBeNull();
    expect(order.groups[0].panes).toEqual([]);
  });

  it('addQuickGroup "Grup N" kuralıyla ekler, mevcut grupları etkilemez', () => {
    const { createOrder, addQuickGroup } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');

    addQuickGroup(orderId);

    const order = getQuickOrder(orderId);
    expect(order.groups.map((group) => group.name)).toEqual(['Grup 1', 'Grup 2']);
    expect(order.groups[1].commonHeight).toBeNull();
  });

  it('renameQuickGroup boş/yalnız-boşluk adı reddeder, mevcut adı korur', () => {
    const { createOrder, renameQuickGroup } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    const groupId = getQuickOrder(orderId).groups[0].id;

    renameQuickGroup(orderId, groupId, 'Üst Taraf');
    renameQuickGroup(orderId, groupId, '   ');

    expect(getQuickOrder(orderId).groups[0].name).toBe('Üst Taraf');
  });

  it('removeQuickGroup son grubu da siler, kalanlar yeniden sıralanır (§10f)', () => {
    const { createOrder, addQuickGroup, removeQuickGroup } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    addQuickGroup(orderId);
    const firstGroupId = getQuickOrder(orderId).groups[0].id;

    removeQuickGroup(orderId, firstGroupId);

    const order = getQuickOrder(orderId);
    expect(order.groups).toHaveLength(1);
    expect(order.groups[0].name).toBe('Grup 2');
    expect(order.groups[0].sortIndex).toBe(0); // reindex

    removeQuickGroup(orderId, order.groups[0].id); // son grup da silinebilir
    expect(getQuickOrder(orderId).groups).toEqual([]);
  });

  it('setQuickGroupHeight yazar; grup ekleme/adlandırma/yükseklik durumu DEĞİŞTİRMEZ (contract §10c/7)', () => {
    const { createOrder, addQuickGroup, renameQuickGroup, setQuickGroupHeight } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    const groupId = getQuickOrder(orderId).groups[0].id;

    addQuickGroup(orderId);
    renameQuickGroup(orderId, groupId, 'Üst Taraf');
    setQuickGroupHeight(orderId, groupId, 128);

    const order = getQuickOrder(orderId);
    expect(order.status).toBe('draft'); // hiçbiri measuring'e geçirmedi
    expect(order.groups[0].commonHeight).toBe(128);
  });

  it('addQuickPane ilk göz eklenince "measuring"e geçirir, geri dönmez (§10c/7)', () => {
    const { createOrder, addQuickPane, removeQuickPane } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    const groupId = getQuickOrder(orderId).groups[0].id;
    expect(getQuickOrder(orderId).status).toBe('draft');

    addQuickPane(orderId, groupId, 58.5);

    let order = getQuickOrder(orderId);
    expect(order.status).toBe('measuring');
    expect(order.groups[0].panes).toHaveLength(1);
    expect(order.groups[0].panes[0].width).toBe(58.5);

    // Seri girişte "Sil" → null genişlikli göz eklenir (§10f/3), seri sürer.
    addQuickPane(orderId, groupId, null);
    order = getQuickOrder(orderId);
    expect(order.groups[0].panes).toHaveLength(2);
    expect(order.groups[0].panes[1].width).toBeNull();

    // Bütün gözler silinse de durum geri dönmez (§10c/7, §7c-2/3 ile aynı ilke).
    removeQuickPane(orderId, groupId, order.groups[0].panes[0].id);
    removeQuickPane(orderId, groupId, order.groups[0].panes[1].id);
    order = getQuickOrder(orderId);
    expect(order.status).toBe('measuring');
    expect(order.groups[0].panes).toEqual([]);
  });

  it('addQuickPane bilinmeyen groupId ile göz eklemez, durum "draft" kalır (PM denetimi, contract §10c/7)', () => {
    const { createOrder, addQuickPane } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');

    addQuickPane(orderId, 'olmayan-grup', 58.5);

    const order = getQuickOrder(orderId);
    expect(order.status).toBe('draft'); // göz eklenmedi, durum değişmemeli
    expect(order.groups[0].panes).toEqual([]);
  });

  it('setQuickPaneWidth bir gözün genişliğini yazar', () => {
    const { createOrder, addQuickPane, setQuickPaneWidth } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    const groupId = getQuickOrder(orderId).groups[0].id;
    addQuickPane(orderId, groupId, 58.5);
    const paneId = getQuickOrder(orderId).groups[0].panes[0].id;

    setQuickPaneWidth(orderId, groupId, paneId, 62);

    expect(getQuickOrder(orderId).groups[0].panes[0].width).toBe(62);
  });

  it('removeQuickPane kalan gözleri yeniden sıralar', () => {
    const { createOrder, addQuickPane, removeQuickPane } = useMeasurementStore.getState();
    const orderId = createOrder('customer-1', 'quick');
    const groupId = getQuickOrder(orderId).groups[0].id;
    addQuickPane(orderId, groupId, 58.5);
    addQuickPane(orderId, groupId, 52.5);
    addQuickPane(orderId, groupId, 55.5);
    const firstPaneId = getQuickOrder(orderId).groups[0].panes[0].id;

    removeQuickPane(orderId, groupId, firstPaneId);

    const order = getQuickOrder(orderId);
    expect(order.groups[0].panes.map((pane) => pane.width)).toEqual([52.5, 55.5]);
    expect(order.groups[0].panes.map((pane) => pane.sortIndex)).toEqual([0, 1]);
  });

  it('hızlı eylemler DETAYLI siparişte no-op (§10i, ilk yön)', () => {
    const detailedId = useMeasurementStore.getState().selectedOrderId!; // resetStore'un detaylı siparişi
    const before = useMeasurementStore.getState().orders;
    const {
      addQuickGroup,
      renameQuickGroup,
      removeQuickGroup,
      setQuickGroupHeight,
      addQuickPane,
      setQuickPaneWidth,
      removeQuickPane,
    } = useMeasurementStore.getState();

    addQuickGroup(detailedId);
    renameQuickGroup(detailedId, 'olmayan-grup', 'X');
    removeQuickGroup(detailedId, 'olmayan-grup');
    setQuickGroupHeight(detailedId, 'olmayan-grup', 100);
    addQuickPane(detailedId, 'olmayan-grup', 50);
    setQuickPaneWidth(detailedId, 'olmayan-grup', 'olmayan-goz', 50);
    removeQuickPane(detailedId, 'olmayan-grup', 'olmayan-goz');

    expect(useMeasurementStore.getState().orders).toBe(before); // hiçbir şey değişmedi
  });

  it('detaylı eylemler HIZLI sipariş seçiliyken no-op (§10i, öbür yön)', () => {
    const { createOrder, selectOrder, addRoom, renameRoom, removeRoom, addWindow, removeWindow } =
      useMeasurementStore.getState();
    const quickId = createOrder('customer-1', 'quick');
    selectOrder(quickId); // yalnız test amaçlı — gerçek ekran quick sipariş için selectOrder çağırmaz (§10d)
    expect(useMeasurementStore.getState().selectedRoomId).toBeNull();

    const beforeOrders = useMeasurementStore.getState().orders;

    expect(addRoom()).toBeNull();
    renameRoom('olmayan-oda', 'X');
    removeRoom('olmayan-oda');
    addWindow('straight');
    removeWindow('olmayan-pencere');

    expect(useMeasurementStore.getState().orders).toBe(beforeOrders); // hiçbir şey değişmedi
    expect(useMeasurementStore.getState().rooms).toEqual([]);
  });
});
