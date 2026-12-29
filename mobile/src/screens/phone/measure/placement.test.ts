import { windowWidthUnits } from '@shared/drawing/windowWidth';

import { useMeasurementStore } from '../../../store/measurementStore';
import { clampWidth, LAYOUT, TABLET_PLACEMENT_BOX_DP } from '../../../theme/layout';

beforeEach(() => {
  useMeasurementStore.setState({ orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null, historyByRoom: {} });
});

describe('telefonda eklenen pencereler tablette', () => {
  it('yerleşim referansı tabletin en dar kutu genişliğidir', () => {
    expect(TABLET_PLACEMENT_BOX_DP).toBe(LAYOUT.windowBox.min);
  });

  it.each([600, 960, 1024, 1280, 1366, 2000])('%i dp geniş tablette üst üste binmez', (screenWidth) => {
    const store = useMeasurementStore.getState();
    store.createOrder('c');
    store.addRoom();
    for (let i = 0; i < 3; i += 1) useMeasurementStore.getState().addWindow(TABLET_PLACEMENT_BOX_DP);

    const tabletBox = clampWidth(screenWidth, LAYOUT.windowBox);
    const windows = useMeasurementStore.getState().rooms[0].windows;
    for (let i = 1; i < windows.length; i += 1) {
      const previous = windows[i - 1];
      const previousRight = previous.canvasPosition.x + windowWidthUnits(previous, tabletBox);
      expect(windows[i].canvasPosition.x).toBeGreaterThanOrEqual(previousRight);
    }
  });
});
