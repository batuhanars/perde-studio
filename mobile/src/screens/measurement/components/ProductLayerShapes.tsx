import { Circle, DashPathEffect, Group, Line, Path, Rect, Skia } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import { boxBase, layerFillOverride, layerDetailOps } from '@shared/drawing/layerDetails';
import {
  BOX_STROKE_DP,
  chainShape,
  CURTAIN_OPACITY,
  DIAGONAL_STRIPE_WIDTH_DP,
  EDGE_STROKE_DP,
  FON_EDGE_STROKE_DP,
  FON_FOLD_OPACITY,
  FON_OPACITY,
  EXCLUDED_DASH_DP,
  EXCLUDED_GAP_DP,
  EXCLUDED_OPACITY,
  fonFoldLines,
  jaluziLines,
  layerDrawList,
  RUSTIK_KNOB_INNER_RATIO,
  RUSTIK_KNOB_RADIUS_DP,
  RUSTIK_ROD_WIDTH_DP,
  panelLineSpacing,
  pliseStripeLines,
  type FonFold,
  type TulGatherPart,
  tulGatherParts,
  verticalPatternLines,
  wingDivider,
} from '@shared/drawing/patternGeometry';
import { type FonOutline, fonOutline, type BodyRect, type LayerPlacement, rustikCenters, rustikLine } from '@shared/drawing/productLayerGeometry';
import { DetailOps } from './DetailOps';

/** Hat kalınlıkları ve desen sabitleri `drawing/patternGeometry.ts`te (PDF çizimiyle ortak). */
const BOX_STROKE = BOX_STROKE_DP;
const EDGE_STROKE = EDGE_STROKE_DP;
const DIAGONAL_STRIPE_WIDTH = DIAGONAL_STRIPE_WIDTH_DP;

/** Rustik uç başlığının yarıçapı (Teslim AZ, `RUSTIK_RADIUS_DP` × 1,5). */
const RUSTIK_RADIUS = RUSTIK_KNOB_RADIUS_DP;


interface ProductLayerShapesProps {
  placements: readonly LayerPlacement[];
  /** Gövde: zincirin altını geçmemesi (C-d) ve katman detaylarının sınırı (Teslim Revize M1). */
  body: BodyRect;
}

/** Dahil olmayan katmanın kesik/boşluk deseni (C-e); dahil olanda çizim hiç değişmez. */
function excludedDash(included: boolean) {
  return included ? null : <DashPathEffect intervals={[EXCLUDED_DASH_DP, EXCLUDED_GAP_DP]} />;
}

/**
 * Ürün katmanlarının Skia geometrisi (F0-8 — contract §7i).
 *
 * **Yalnız şekil çizer** (contract §1 kilitli karar). Katman etiketleri
 * (`STOR`, `FON` …) Skia `Text` ile değil, `<Canvas>`'ın üstündeki RN
 * katmanında yazılır — `ProductLayerLabels`.
 *
 * Tarama desenleri (`repeating-linear-gradient`) Skia'da yok; dikey tarama
 * şerit `Rect`leriyle, 45° tarama bir `Group clip` içine dizilmiş çapraz
 * `Line`larla çiziliyor. Dikey şeritler kutunun içine kırpılarak üretildiği
 * için orada clip'e gerek yok.
 *
 * Çizim sırası `productLayerPlacements`in verdiği sıradır (§3i-E3/1): tül →
 * mekanikler → fon; rustik noktaları bunların üstünde.
 */
export function ProductLayerShapes({ placements, body }: ProductLayerShapesProps) {
  // Sıra `layerDrawList`te (C4-e): güneşlik → tül → mekanik kutular → fon → zincirler → rustik.
  return (
    <Group>
      {layerDrawList(placements, body).map((item) => {
        const { placement } = item;
        if (item.kind === 'chain') return <ChainView key={`${placement.id}-chain`} placement={placement} body={body} />;
        if (item.kind === 'rustik') {
          return (
            <Group key={`${placement.id}-rustik`} opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
              {(() => {
                const line = rustikLine(placement, RUSTIK_RADIUS);
                return line === null ? null : (
                  <Line p1={line.p1} p2={line.p2} color={SKIA_COLORS.rustik} style="stroke" strokeWidth={RUSTIK_ROD_WIDTH_DP} strokeCap="round" />
                );
              })()}
              {rustikCenters(placement, RUSTIK_RADIUS).map((center, index) => (
                <Group key={index}>
                  <Circle cx={center.x} cy={center.y} r={RUSTIK_RADIUS} color={SKIA_COLORS.rustik} />
                  <Circle cx={center.x} cy={center.y} r={RUSTIK_RADIUS * RUSTIK_KNOB_INNER_RATIO} color={SKIA_COLORS.rustikInner} />
                </Group>
              ))}
            </Group>
          );
        }
        return placement.shape === 'box' ? (
          <BoxShape key={placement.id} placement={placement} body={body} />
        ) : (
          <PanelShape key={placement.id} placement={placement} body={body} />
        );
      })}
    </Group>
  );
}

/** Zincir: kutudan ayrı geçişte çizilir (C4-e); dahil olmayanınki soluk. */
function ChainView({ placement, body }: { placement: LayerPlacement; body: Pick<BodyRect, 'bottom'> }) {
  const chain = chainShape(placement, body);
  if (chain === null) return null;
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Line p1={{ x: chain.x, y: chain.y1 }} p2={{ x: chain.x, y: chain.y2 }} color={SKIA_COLORS.frame} strokeWidth={EDGE_STROKE} />
      <Circle cx={chain.dot.x} cy={chain.dot.y} r={chain.radius} color={SKIA_COLORS.frame} />
      {chain.twinX !== undefined && (
        <>
          <Line p1={{ x: chain.twinX, y: chain.y1 }} p2={{ x: chain.twinX, y: chain.y2 }} color={SKIA_COLORS.frame} strokeWidth={EDGE_STROKE} />
          <Circle cx={chain.twinX} cy={chain.dot.y} r={chain.radius} color={SKIA_COLORS.frame} />
        </>
      )}
    </Group>
  );
}

/**
 * Dikey panel: tül dokusuz ve YARI SAYDAM (duvar dolgusu altından görünsün,
 * §3g-2/4); fon taralı ve aşağı doğru incelir (§3g-2/2, `fonOutline`).
 */
function PanelShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  if (placement.type !== 'fon') return <TulShape placement={placement} body={body} />;
  // Orta ve kaydırılmış fon gövdeyi aşabilir (M6/4): aşan kısım kırpılır.
  return (
    <Group clip={{ x: body.left, y: body.top, width: body.right - body.left, height: body.bottom - body.top }}>
      <FonShape placement={placement} body={body} />
    </Group>
  );
}

/** Duvar kağıdı (Teslim Revize L2): düz panel, en altta; renk duvar dolgusu (yeni renk yok), dahil olmayanda kesikli kenar. */
function WallpaperShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={SKIA_COLORS.wallFill} />
      <DetailOps ops={layerDetailOps(placement, body)} />
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={SKIA_COLORS.panelEdge}
        style="stroke"
        strokeWidth={EDGE_STROKE}
      >
        {excludedDash(placement.included)}
      </Rect>
    </Group>
  );
}

function TulShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  if (placement.type === 'duvar_kagidi') return <WallpaperShape placement={placement} body={body} />;
  if (placement.type === 'guneslik') return <GuneslikShape placement={placement} />;
  const spacing = panelLineSpacing(placement.type);
  const lines = spacing === null ? [] : verticalPatternLines(placement, spacing);
  const divider = wingDivider(placement);
  const gatherParts = tulGatherParts(placement);
  if (gatherParts.length > 0) return <GatheredTulShape placement={placement} body={body} parts={gatherParts} />;
  // Dolgu yarı saydam, çizgiler üstünde (kanatta kendi diliminde, kanat ayracı kenar çizgisi); dahil olmayanda tüm şekil ek opaklıkla ve kenarı kesikli.
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Group opacity={CURTAIN_OPACITY}>
        <Rect
          x={placement.x}
          y={placement.y}
          width={placement.width}
          height={placement.height}
          color={layerFillOverride(placement) ?? SKIA_COLORS.plainFill}
        />
        {lines.map((line) => (
          <Line key={line.x} p1={{ x: line.x, y: line.y1 }} p2={{ x: line.x, y: line.y2 }} color={SKIA_COLORS.tulLine} strokeWidth={EDGE_STROKE} />
        ))}
        {divider !== null && (
          <Line p1={{ x: divider.x, y: divider.y1 }} p2={{ x: divider.x, y: divider.y2 }} color={SKIA_COLORS.panelEdge} strokeWidth={EDGE_STROKE} />
        )}
        {!placement.included && (
          <Rect
            x={placement.x}
            y={placement.y}
            width={placement.width}
            height={placement.height}
            color={SKIA_COLORS.panelEdge}
            style="stroke"
            strokeWidth={EDGE_STROKE}
          >
            {excludedDash(false)}
          </Rect>
        )}
      </Group>
      <DetailOps ops={layerDetailOps(placement, body)} />
    </Group>
  );
}

/** Quadratic parçalardan Skia yolu (fon ve toplamalı tül ortak). */
function outlinePath(outline: FonOutline) {
  const path = Skia.Path.Make();
  path.moveTo(outline.topOuter.x, outline.topOuter.y);
  path.lineTo(outline.topInner.x, outline.topInner.y);
  for (const piece of outline.inner) path.quadTo(piece.control.x, piece.control.y, piece.to.x, piece.to.y);
  path.lineTo(outline.bottomOuter.x, outline.bottomOuter.y);
  path.close();
  return path;
}

function foldPathOf(fold: FonFold) {
  const foldPath = Skia.Path.Make();
  foldPath.moveTo(fold[0].from.x, fold[0].from.y);
  for (const piece of fold) foldPath.quadTo(piece.control.x, piece.control.y, piece.to.x, piece.to.y);
  return foldPath;
}

/**
 * Toplamalı tül (Revize AC): her parça için yol dolgusu (tül opaklığında), kıvrımlar ve kenar (tam opak, AF/2). Dahil
 * olmayanda kenar kesikli. Dikdörtgen dolgu ve kanat ayracı yok.
 */
function GatheredTulShape({ placement, body, parts }: { placement: LayerPlacement; body: BodyRect; parts: readonly TulGatherPart[] }) {
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Group opacity={CURTAIN_OPACITY}>
        {parts.map((part, index) => (
          <Path key={index} path={outlinePath(part.outline)} color={layerFillOverride(placement) ?? SKIA_COLORS.plainFill} />
        ))}
      </Group>
      {/* Kenar ve kıvrımlar opaklık grubunun dışında, tam opak (Revize AF/2). */}
      {parts.map((part, index) => (
        <Group key={index}>
          {part.folds.map((fold, foldIndex) => (
            <Path key={foldIndex} path={foldPathOf(fold)} color={SKIA_COLORS.tulGatherFold} style="stroke" strokeWidth={EDGE_STROKE} />
          ))}
          <Path path={outlinePath(part.outline)} color={SKIA_COLORS.tulGatherEdge} style="stroke" strokeWidth={EDGE_STROKE}>
            {excludedDash(placement.included)}
          </Path>
        </Group>
      ))}
      <DetailOps ops={layerDetailOps(placement, body)} />
    </Group>
  );
}

/** Güneşlik (C4-c): desensiz, OPAK düz kumaş, tülden önce (arkada) çizilir; dahil olmayanda ek opaklık + kesikli kenar. */
function GuneslikShape({ placement }: { placement: LayerPlacement }) {
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={layerFillOverride(placement) ?? SKIA_COLORS.guneslikFill} />
      {!placement.included && (
        <Rect
          x={placement.x}
          y={placement.y}
          width={placement.width}
          height={placement.height}
          color={SKIA_COLORS.panelEdge}
          style="stroke"
          strokeWidth={EDGE_STROKE}
        >
          {excludedDash(false)}
        </Rect>
      )}
    </Group>
  );
}

/**
 * Fon: üst kenar tam panel genişliği, dış kenar düz, iç kenar Bézier ile içe
 * (düz iner; toplama açıkken bağa daralıp altta genişler, `fonOutline`). Tarama bu yola KIRPILIR:
 * şeritler panelin dikdörtgeninde üretilir, `Group clip` dışına taşanı keser.
 */
function FonShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  const path = outlinePath(fonOutline(placement));
  const folds = fonFoldLines(placement).map(foldPathOf);

  // Dolgu + tarama + kenar tek grup, tek opaklık (§3i-E3/2); rustik noktaları dışarıda, tam opak.
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Group opacity={FON_OPACITY}>
        <Group clip={path}>
          <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={layerFillOverride(placement) ?? SKIA_COLORS.fonFill} />
        </Group>
        {/* Kıvrım çizgileri (C-c): dış kenar ile iç Bézier kenar arasında, iç kenara uyumlu eğriler. */}
        <Group opacity={FON_FOLD_OPACITY}>
          {folds.map((foldPath, index) => (
            <Path key={index} path={foldPath} color={SKIA_COLORS.fonEdge} style="stroke" strokeWidth={EDGE_STROKE} />
          ))}
        </Group>
        {/* Panelin kenarı (Teslim F1): fon rozetinin koyu rengi, 1,5 kat kalın. */}
        <Path path={path} color={SKIA_COLORS.fonEdge} style="stroke" strokeWidth={FON_EDGE_STROKE_DP}>
          {excludedDash(placement.included)}
        </Path>
      </Group>
      <DetailOps ops={layerDetailOps(placement, body)} />
    </Group>
  );
}

/** Ortadaki kutu — stor düz zeminli, plise 45° taralı, jaluzi stor kutusu + yatay çizgiler. */
function BoxShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  const isPlise = placement.type === 'plise';
  const base = boxBase(placement);
  // 45° şeritler (`pliseStripeLines`): kutunun dışına taşanları `Group clip` kırpıyor.
  const diagonals = isPlise ? pliseStripeLines(placement) : [];
  // Perde rengi (Revize AQ): kutu zemininin yerine geçer; tül storun tül bölmesinde tül saydamlığıyla (cam görünür).
  const override = layerFillOverride(placement);
  const fillColor = override ?? (base.fill === null ? null : SKIA_COLORS[base.fill]);
  const fillOpacity = override !== null && placement.type === 'tul_stor' && placement.pairPart === 'tul' ? CURTAIN_OPACITY : 1;

  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      {fillColor !== null && (
        <Group opacity={fillOpacity}>
          <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={fillColor} />
        </Group>
      )}
      {isPlise && (
        <Group clip={{ x: placement.x, y: placement.y, width: placement.width, height: placement.height }}>
          {diagonals.map((line) => (
            <Line
              key={line.p1.x}
              p1={line.p1}
              p2={line.p2}
              color={SKIA_COLORS.pliseStripe}
              strokeWidth={DIAGONAL_STRIPE_WIDTH}
            />
          ))}
        </Group>
      )}
      {placement.type === 'jaluzi' &&
        jaluziLines(placement).map((line) => (
          <Line key={line.p1.y} p1={line.p1} p2={line.p2} color={SKIA_COLORS.panelEdge} strokeWidth={EDGE_STROKE} />
        ))}
      <DetailOps ops={layerDetailOps(placement, body)} />
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={SKIA_COLORS[base.border]}
        style="stroke"
        strokeWidth={BOX_STROKE}
      >
        {excludedDash(placement.included)}
      </Rect>
    </Group>
  );
}
