import { useRef, useState } from 'react';
import { Alert, type LayoutChangeEvent, Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { formatMeasurement } from '../../../domain/measurement';
import type { Measurement } from '../../../domain/types';
import type { QuickGroup } from '../../../domain/order';
import { groupTotalWidth } from '../../../domain/quickMeasurement';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useInlineTextEdit } from '../../measurement/hooks/useInlineTextEdit';
import { AddPaneCell } from './AddPaneCell';
import { computePaneCellWidth, computePaneGridColumns } from './quickPaneGridLayout';
import { QUICK_MEASUREMENT_TOP_BAR_HEIGHT } from './QuickMeasurementTopBar';
import { QuickPaneCell } from './QuickPaneCell';
import { computeSeriesFieldRect } from './seriesKeypadPosition';

/** ⋮ düğmesinin dokunma hedefi (contract §10f: "48x48 dokunma alanı, oda satırındaki ⋮ ile aynı"). */
const MORE_BUTTON_SIZE = 48;
/** Ortak yükseklik kutusunun yüksekliği (contract §10f). */
const HEIGHT_BOX_HEIGHT = 48;
/** `eksik.text` (tailwind.config.js) — `QuickPaneCell`teki aynı sabitin kopyası (bkz. o dosyanın JSDoc'u). */
const MISSING_TONE = '#C97708';
/** `primary.dark` (tailwind.config.js) — ortak yükseklik kutusunun dolu-değer rengi. */
const FILLED_TONE = '#0B5D56';
/**
 * Seri girişin tuş takımı ekran kenarından bırakılan payı (contract §10l/5:
 * "keypadPosition ile aynı 16") — `NumericKeypad`in kendi `EDGE_MARGIN`i
 * PRİVATE olduğu için (dosya dışa aktarmıyor), `ActionMenu`nün aynı sabiti
 * NASIL yeniden tanımladığıysa (bkz. o dosyanın JSDoc'u) burada da aynı
 * kalıp: değer kopyalanıyor, referans yorumla belgeleniyor.
 */
const SERIES_EDGE_MARGIN = 16;

interface QuickGroupCardProps {
  orderId: string;
  group: QuickGroup;
}

/**
 * Bir Hızlı Ölçü grubu kartı (Sipariş Akışı Tur 2d, contract §10f). Tuş
 * takımı, grup ⋮ menüsü ve göz uzun-basma menüsü tamamen bu kart içinde
 * yaşar — `RoomRow`/`CanvasContent`in aksine burada iki AYRI component ağacı
 * yarışmıyor (tuval yok), bu yüzden `MeasurementScreen`deki gibi merkezî bir
 * "overlay kapatma sinyali"ne gerek yok: bir kartın kendi menüsü/tuş
 * takımı yalnız KENDİ local state'ini yönetir.
 *
 * **Seri giriş (contract §10f/3)** — Hızlı Ölçü'nün var olma sebebi. Mevcut
 * `NumericKeypad`e HİÇBİR değişiklik yapılmadan (davranışı ve testleri
 * birebir aynı kalır) çözüldü: `NumericKeypad`in kendi `pressKey` mantığı
 * şöyle çalışıyor —
 * - **"Sil"**: `onSubmit(null)` çağrılır, `onClose` ÇAĞRILMAZ (kutu zaten
 *   kendi içinde sıfırlanmış açık kalır).
 * - **Boş "Tamam"**: `onSubmit` hiç ÇAĞRILMAZ, yalnız `onClose` çağrılır.
 * - **Değerli "Tamam"**: `onSubmit(value)` çağrılır, HEMEN ARDINDAN `onClose`
 *   çağrılır (koşulsuz).
 *
 * Yani `onSubmit` çağrılıp çağrılmadığı, "gerçekten kapanmalı mı" sorusunun
 * cevabı: `onClose` bir `onSubmit`in HEMEN ardından (aynı senkron JS tick'i
 * içinde) geliyorsa bu "değerli Tamam"ın kapanışıdır — seri onu bir
 * REMOUNT'a çevirmeli, gerçek bir kapanışa değil. `justSubmittedRef`
 * bunun için: `onSubmit` bayrağı `true` yapar, iş biter bitmez
 * (`Promise.resolve().then`) bir SONRAKİ mikro-görevde `false`ya döner —
 * yani yalnız AYNI tick'te hemen ardından gelen `onClose` çağrısını
 * yakalar, sonraki bağımsız bir kapanışı (arka perde, geri tuşu, boş
 * Tamam) ASLA yanlış yorumlamaz.
 *
 * Kutunun kendi iç durumunu (yazılan rakamlar) sıfırlamak için `key`
 * `group.panes.length`e bağlı — contract'ın izin verdiği yol ("key
 * değiştirerek yeniden kurmak kabul"). `fieldRect` seri girişte HİÇ
 * ÖLÇÜLMEZ (Tur 2d-d, contract §10l/5 — kural değişti): `seriesKeypadPosition.ts`
 * `computeSeriesFieldRect`iyle hesaplanan sabit bir dikdörtgendir — "+ Genişlik"
 * hücresinin ekranda nerede olduğundan bağımsız, ekranın sağ kenarına yaslı,
 * üst barın hemen altında. Bu yüzden her göz eklenişinde yeniden ölçülmesine
 * de gerek yok; `onPress` yalnız seri BAŞLARKEN bir kez çağrılır, sonraki
 * remount'lar `keypadTarget`teki aynı sabit `rect`i kullanır (contract: "seri
 * boyunca tuş takımı yer değiştirmez").
 */
export function QuickGroupCard({ orderId, group }: QuickGroupCardProps) {
  const screenSize = useWindowDimensions();
  const renameQuickGroup = useMeasurementStore((state) => state.renameQuickGroup);
  const removeQuickGroup = useMeasurementStore((state) => state.removeQuickGroup);
  const setQuickGroupHeight = useMeasurementStore((state) => state.setQuickGroupHeight);
  const addQuickPane = useMeasurementStore((state) => state.addQuickPane);
  const setQuickPaneWidth = useMeasurementStore((state) => state.setQuickPaneWidth);
  const removeQuickPane = useMeasurementStore((state) => state.removeQuickPane);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(group.name);
  const { inputRef: nameInputRef, handleInputLayout } = useInlineTextEdit({ editing: editingName });

  const [groupMenuAnchor, setGroupMenuAnchor] = useState<Rect | null>(null);
  const [paneMenu, setPaneMenu] = useState<{ paneId: string; anchor: Rect } | null>(null);

  type KeypadTarget =
    | { kind: 'height'; rect: Rect }
    | { kind: 'pane'; paneId: string; rect: Rect }
    | { kind: 'series'; rect: Rect };
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
  const justSubmittedRef = useRef(false);

  const [gridWidth, setGridWidth] = useState(0);
  const columns = computePaneGridColumns(gridWidth);
  const cellWidth = computePaneCellWidth(gridWidth, columns);

  const moreButtonRef = useRef<View>(null);
  const heightBoxRef = useRef<View>(null);

  function measureAnd(ref: React.RefObject<View | null>, handler: (rect: Rect) => void) {
    ref.current?.measureInWindow((x, y, width, height) => handler({ x, y, width, height }));
  }

  function handleGridLayout(event: LayoutChangeEvent) {
    setGridWidth(event.nativeEvent.layout.width);
  }

  function commitNameEdit() {
    if (!editingName) return;
    renameQuickGroup(orderId, group.id, nameDraft);
    setEditingName(false);
  }

  function handleRenameFromMenu() {
    // Menü bir `Modal` (G10l-1'in aynı Android IME yarışı) — menünün
    // kapanmasına (pencere odağını geri bırakmasına) bir çerçeve payı
    // bırakılır, `RoomRow`daki çözümün AYNISI (kopya yazılmadı, aynı iki
    // aşamalı gecikme: bu RAF + `useInlineTextEdit`in kendi `onLayout` RAF'ı).
    setGroupMenuAnchor(null);
    requestAnimationFrame(() => {
      setNameDraft(group.name);
      setEditingName(true);
    });
  }

  function handleDeleteGroupFromMenu() {
    setGroupMenuAnchor(null);
    // İki adımlı onay, oda silmenin AYNISI (G10k, contract §10f/6) — geri
    // alma yok (§10a), onay bu yüzden zorunlu.
    Alert.alert(
      'Grup silinsin mi?',
      `${group.name} ve içindeki ${group.panes.length} göz silinir. Geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Grubu Sil', style: 'destructive', onPress: () => removeQuickGroup(orderId, group.id) },
      ]
    );
  }

  function handleDeletePaneFromMenu() {
    if (paneMenu === null) return;
    removeQuickPane(orderId, group.id, paneMenu.paneId);
    setPaneMenu(null);
  }

  function handleSeriesSubmit(value: Measurement) {
    justSubmittedRef.current = true;
    addQuickPane(orderId, group.id, value);
    // Bir SONRAKİ mikro-görevde sıfırlanır — bkz. dosyanın JSDoc'u: yalnız
    // AYNI tick'te hemen ardından gelen `onClose` çağrısını "değerli Tamam"
    // olarak yakalamak için, sonraki bağımsız kapanışları etkilememeli.
    Promise.resolve().then(() => {
      justSubmittedRef.current = false;
    });
  }

  function handleSeriesClose() {
    if (justSubmittedRef.current) {
      justSubmittedRef.current = false;
      return; // "değerli Tamam" — seri sürüyor, `key` değişimi kutuyu zaten tazeledi
    }
    setKeypadTarget(null);
  }

  const total = groupTotalWidth(group.panes);

  return (
    <View className="gap-2.5 rounded-[14px] border border-line-softer bg-white px-[18px] pb-4 pt-3.5">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center gap-2.5">
          {editingName ? (
            <TextInput
              ref={nameInputRef}
              value={nameDraft}
              onChangeText={setNameDraft}
              onBlur={commitNameEdit}
              onSubmitEditing={commitNameEdit}
              onLayout={handleInputLayout}
              returnKeyType="done"
              style={{ minWidth: 100 }}
              className="font-sans-bold text-[19px] text-text"
            />
          ) : (
            <AppText variant="body" className="font-sans-bold text-[19px] text-text" numberOfLines={1}>
              {group.name}
            </AppText>
          )}

          {!editingName && (
            <>
              <View className="rounded-md bg-primary-light px-[9px] py-[3px]">
                <AppText variant="body" className="font-sans-bold text-[13px] text-primary-dark">
                  {`${group.panes.length} göz`}
                </AppText>
              </View>

              <Pressable
                ref={moreButtonRef}
                onPress={() => measureAnd(moreButtonRef, setGroupMenuAnchor)}
                accessibilityLabel="Grup seçenekleri"
                className="items-center justify-center rounded-full"
                style={{ width: MORE_BUTTON_SIZE, height: MORE_BUTTON_SIZE }}
              >
                <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
              </Pressable>
            </>
          )}
        </View>

        <View className="flex-row items-center gap-3">
          <AppText variant="body" className="font-sans-semibold text-[20px] text-text-muted">
            {`Σ ${formatMeasurement(total)} cm`}
          </AppText>

          <Pressable
            ref={heightBoxRef}
            onPress={() => measureAnd(heightBoxRef, (rect) => setKeypadTarget({ kind: 'height', rect }))}
            className="flex-row items-center gap-2.5 rounded-[10px] border-[2px] border-primary bg-primary-light px-3.5"
            style={{ height: HEIGHT_BOX_HEIGHT }}
          >
            <AppText variant="body" className="font-sans-bold text-[13.5px] text-primary-dark">
              Ortak yükseklik
            </AppText>
            <View className="flex-row items-baseline gap-1">
              <AppText
                variant="measurement"
                className="font-num-bold text-[26px]"
                style={{ color: group.commonHeight === null ? MISSING_TONE : FILLED_TONE }}
              >
                {formatMeasurement(group.commonHeight)}
              </AppText>
              <AppText variant="body" className="font-sans-bold text-[13.5px] text-primary-dark">
                cm
              </AppText>
            </View>
          </Pressable>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2" onLayout={handleGridLayout}>
        {gridWidth > 0 &&
          group.panes.map((pane) => (
            <QuickPaneCell
              key={pane.id}
              pane={pane}
              width={cellWidth}
              onPress={(rect) => setKeypadTarget({ kind: 'pane', paneId: pane.id, rect })}
              onLongPress={(rect) => setPaneMenu({ paneId: pane.id, anchor: rect })}
            />
          ))}
        {gridWidth > 0 && (
          <AddPaneCell
            width={cellWidth}
            active={keypadTarget?.kind === 'series'}
            onPress={() =>
              setKeypadTarget({
                kind: 'series',
                rect: computeSeriesFieldRect(screenSize, QUICK_MEASUREMENT_TOP_BAR_HEIGHT, SERIES_EDGE_MARGIN),
              })
            }
          />
        )}
      </View>

      {groupMenuAnchor && (
        <ActionMenu
          anchorRect={groupMenuAnchor}
          rows={[
            { label: 'Adını Değiştir', icon: 'edit', onPress: handleRenameFromMenu },
            { label: 'Grubu Sil', icon: 'delete', onPress: handleDeleteGroupFromMenu, danger: true },
          ]}
          onClose={() => setGroupMenuAnchor(null)}
        />
      )}

      {paneMenu && (
        <ActionMenu
          anchorRect={paneMenu.anchor}
          rows={[{ label: 'Gözü Sil', icon: 'delete', onPress: handleDeletePaneFromMenu, danger: true }]}
          onClose={() => setPaneMenu(null)}
        />
      )}

      {keypadTarget?.kind === 'height' && (
        <NumericKeypad
          key={`height-${group.id}`}
          fieldLabel={`${group.name} · Ortak Yükseklik`}
          currentValue={group.commonHeight}
          fieldRect={keypadTarget.rect}
          onSubmit={(value) => setQuickGroupHeight(orderId, group.id, value)}
          onClose={() => setKeypadTarget(null)}
        />
      )}

      {keypadTarget?.kind === 'pane' &&
        (() => {
          const pane = group.panes.find((candidate) => candidate.id === keypadTarget.paneId);
          if (pane === undefined) return null;
          return (
            <NumericKeypad
              key={`pane-${pane.id}`}
              fieldLabel={`${group.name} · Göz ${pane.sortIndex + 1}`}
              currentValue={pane.width}
              fieldRect={keypadTarget.rect}
              onSubmit={(value) => setQuickPaneWidth(orderId, group.id, pane.id, value)}
              onClose={() => setKeypadTarget(null)}
            />
          );
        })()}

      {keypadTarget?.kind === 'series' && (
        <NumericKeypad
          key={`series-${group.id}-${group.panes.length}`}
          fieldLabel={`${group.name} · Göz ${group.panes.length + 1}`}
          currentValue={null}
          fieldRect={keypadTarget.rect}
          onSubmit={handleSeriesSubmit}
          onClose={handleSeriesClose}
        />
      )}
    </View>
  );
}
