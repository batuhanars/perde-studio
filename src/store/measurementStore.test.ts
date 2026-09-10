import { useMeasurementStore } from './measurementStore';

/** Her testten önce depoyu temiz duruma döndürür — Zustand store'u modül tekil (singleton). */
function resetStore() {
  useMeasurementStore.setState({ rooms: [], selectedRoomId: null });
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

    const id = addRoom();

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

    const firstId = addRoom(); // "Oda 1"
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

    const id = addRoom();
    renameRoom(id, '  Mutfak  ');

    expect(useMeasurementStore.getState().rooms[0].name).toBe('Mutfak');
  });

  it('renameRoom boş/yalnız-boşluk adı reddeder, mevcut ad korunur', () => {
    const { addRoom, renameRoom } = useMeasurementStore.getState();

    const id = addRoom(); // "Oda 1"
    renameRoom(id, '   ');

    expect(useMeasurementStore.getState().rooms[0].name).toBe('Oda 1');
  });

  it('silinen oda seçiliyse kalan ilk oda seçilir', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const firstId = addRoom();
    addRoom();

    useMeasurementStore.getState().selectRoom(firstId);
    removeRoom(firstId);

    const remaining = useMeasurementStore.getState().rooms;
    expect(useMeasurementStore.getState().selectedRoomId).toBe(remaining[0].id);
  });

  it('son oda silinince seçim boşalır', () => {
    const { addRoom, removeRoom } = useMeasurementStore.getState();

    const id = addRoom();
    removeRoom(id);

    expect(useMeasurementStore.getState().rooms).toEqual([]);
    expect(useMeasurementStore.getState().selectedRoomId).toBeNull();
  });

  it('addWindow seçili odaya şablondan bir pencere ekler', () => {
    const { addRoom, addWindow } = useMeasurementStore.getState();

    const id = addRoom();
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

    const firstId = addRoom();
    const secondId = addRoom();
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

    const roomId = addRoom();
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

    const roomId = addRoom();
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

    const roomId = addRoom();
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
});
