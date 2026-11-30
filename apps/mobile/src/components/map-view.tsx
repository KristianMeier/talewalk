import {
  Canvas,
  createPicture,
  Group,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
} from '@shopify/react-native-skia';
import {
  BRAND,
  CHARACTER_COLORS,
  CHARACTER_SIZE,
  characterShapes,
  coastShapes,
  fogShapes,
  lighthouse,
  MAP,
  type Pose,
  type Shape,
  stageDots,
  stagePoint,
  trailPath,
} from '@talewalk/game-art';
import { useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  Easing,
  runOnJS,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';

function draw(
  canvas: ReturnType<typeof Skia.PictureRecorder>['beginRecording'] extends (
    ...a: never[]
  ) => infer R
    ? R
    : never,
  shapes: Shape[],
) {
  for (const s of shapes) {
    const path = Skia.Path.MakeFromSVGString(s.d);
    if (!path) continue;
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(s.fill));
    paint.setAlphaf(s.opacity ?? 1);
    canvas.drawPath(path, paint);
  }
}

const FIGURE = 170;

/**
 * The map: one recorded picture, moved and scaled on the UI thread, so panning stays smooth.
 * The figure walks from the stage it was on to the new one.
 */
export function MapView(p: {
  stage: number;
  previousStage: number;
  type: string;
  color: string;
  pose: Pose;
  height: number;
  label: string;
}) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const base = width / MAP.width || 1;
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const at = useSharedValue(p.previousStage);
  const [walking, setWalking] = useState(false);

  const land = useMemo(
    () =>
      createPicture((canvas) => {
        draw(canvas, coastShapes());
        const line = Skia.Paint();
        line.setAntiAlias(true);
        line.setStyle(PaintStyle.Stroke);
        line.setStrokeCap(StrokeCap.Round);
        line.setStrokeWidth(18);
        line.setColor(Skia.Color(BRAND.sandDark));
        const trail = Skia.Path.MakeFromSVGString(trailPath(0, MAP.stages));
        if (trail) canvas.drawPath(trail, line);
        const top = stagePoint(MAP.stages);
        draw(canvas, lighthouse(top.x + 190, top.y - 10));
      }),
    [],
  );
  const overlay = useMemo(
    () =>
      createPicture((canvas) => {
        const dot = Skia.Paint();
        dot.setAntiAlias(true);
        for (const d of stageDots()) {
          dot.setColor(Skia.Color(d.stage <= p.stage ? BRAND.coral : BRAND.chalk));
          canvas.drawCircle(d.x, d.y, d.stage === p.stage ? 18 : 12, dot);
        }
        draw(canvas, fogShapes(p.stage));
      }),
    [p.stage],
  );
  const pose: Pose = walking && !reduce ? 'walk' : p.pose;
  const figure = useMemo(
    () =>
      createPicture((canvas) =>
        draw(
          canvas,
          characterShapes(
            p.type,
            CHARACTER_COLORS[p.color as keyof typeof CHARACTER_COLORS] ?? CHARACTER_COLORS.amber,
            pose,
          ),
        ),
      ),
    [p.type, p.color, pose],
  );
  // Where the figure stands for every tenth of a stage, so the UI thread only looks it up.
  const points = useMemo(
    () => Array.from({ length: MAP.stages * 10 + 1 }, (_, i) => stagePoint(i / 10)),
    [],
  );

  const height = p.height;
  useEffect(() => {
    if (!width) return;
    const target = stagePoint(p.stage).y * base * scale.value - height * 0.58;
    const max = MAP.height * base * scale.value - height;
    const to = -Math.max(0, Math.min(max, target));
    // A new season starts from the beginning instead of walking backwards.
    const from = p.previousStage > p.stage ? 0 : p.previousStage;
    if (reduce || from === p.stage) {
      at.value = p.stage;
      y.value = to;
      return;
    }
    at.value = from;
    setWalking(true);
    at.value = withTiming(
      p.stage,
      { duration: 1400, easing: Easing.inOut(Easing.quad) },
      (done) => {
        if (done) runOnJS(setWalking)(false);
      },
    );
    y.value = withTiming(to, { duration: 1200 });
  }, [p.stage, p.previousStage, width, height, base, reduce, at, y, scale]);

  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .activeOffsetY([-8, 8])
    .onStart(() => {
      cancelAnimation(x);
      cancelAnimation(y);
      startX.value = x.value;
      startY.value = y.value;
    })
    .onUpdate((e) => {
      const w = MAP.width * base * scale.value;
      const h = MAP.height * base * scale.value;
      x.value = Math.min(0, Math.max(width - w, startX.value + e.translationX));
      y.value = Math.min(0, Math.max(height - h, startY.value + e.translationY));
    })
    .onEnd((e) => {
      const h = MAP.height * base * scale.value;
      if (!reduce) y.value = withDecay({ velocity: e.velocityY, clamp: [height - h, 0] });
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = scale.value;
    })
    .onUpdate((e) => {
      const next = Math.min(2.2, Math.max(1, startScale.value * e.scale));
      const k = next / scale.value;
      const w = MAP.width * base * next;
      const h = MAP.height * base * next;
      x.value = Math.min(0, Math.max(width - w, e.focalX - (e.focalX - x.value) * k));
      y.value = Math.min(0, Math.max(height - h, e.focalY - (e.focalY - y.value) * k));
      scale.value = next;
    });

  const transform = useDerivedValue(() => [
    { translateX: x.value },
    { translateY: y.value },
    { scale: base * scale.value },
  ]);
  const figureTransform = useDerivedValue(() => {
    const i = Math.max(0, Math.min(points.length - 1, Math.round(at.value * 10)));
    const pt = points[i] ?? { x: 0, y: 0 };
    const hop = Math.abs(Math.sin(at.value * Math.PI * 4)) * (at.value % 1 === 0 ? 0 : 14);
    return [
      { translateX: pt.x - FIGURE / 2 },
      { translateY: pt.y - FIGURE * 0.93 - hop },
      { scale: FIGURE / CHARACTER_SIZE },
    ];
  });

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={p.label}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: 18, overflow: 'hidden', backgroundColor: BRAND.sea }}
    >
      <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
        <Canvas style={{ flex: 1 }}>
          <Group transform={transform}>
            <Picture picture={land} />
            <Picture picture={overlay} />
            <Group transform={figureTransform}>
              <Picture picture={figure} />
            </Group>
          </Group>
        </Canvas>
      </GestureDetector>
    </View>
  );
}
