import { Canvas, Circle } from '@shopify/react-native-skia';
import { BRAND } from '@talewalk/game-art';
import { useEffect } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Figure } from '@/components/figure';
import { Button, T } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

const COLORS = [BRAND.sun, BRAND.coral, BRAND.foam, BRAND.glow, BRAND.heather];

function Spark({ i, at, w, h }: { i: number; at: SharedValue<number>; w: number; h: number }) {
  const angle = (i / 28) * Math.PI * 2;
  const reach = 90 + ((i * 53) % 90);
  const cx = useDerivedValue(() => w / 2 + Math.cos(angle) * reach * at.value);
  const cy = useDerivedValue(
    () => h / 2 - 60 + Math.sin(angle) * reach * at.value + 60 * at.value * at.value,
  );
  const opacity = useDerivedValue(() => 1 - at.value * 0.8);
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={4 + (i % 4)}
      color={COLORS[i % COLORS.length] ?? BRAND.sun}
      opacity={opacity}
    />
  );
}

/** Level up and new badges. A still picture with Reduce Motion. */
export function Celebrations() {
  const { celebrations, dismissCelebration, t, profile } = useApp();
  const { width: w, height: h } = useWindowDimensions();
  const reduce = useReducedMotion();
  const at = useSharedValue(0);
  const c = celebrations[0];
  useEffect(() => {
    if (!c) return;
    haptic.success();
    at.value = 0;
    if (!reduce) at.value = withTiming(1, { duration: 1300 });
  }, [c, reduce, at]);
  if (!c) return null;
  const badge = c.kind === 'badge' ? t.badges[c.key] : null;
  return (
    <Modal transparent animationType="fade" onRequestClose={dismissCelebration}>
      <View style={st.back}>
        {reduce ? null : (
          <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            {Array.from({ length: 28 }, (_, i) => (
              <Spark key={i} i={i} at={at} w={w} h={h} />
            ))}
          </Canvas>
        )}
        <View style={st.card} accessibilityViewIsModal>
          <Figure
            type={profile?.characterType ?? 'fox'}
            color={profile?.characterColor ?? 'amber'}
            pose="cheer"
            size={130}
          />
          <T v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {c.kind === 'level' ? t.celebrate.level(c.level) : (badge?.[0] ?? t.celebrate.badge)}
          </T>
          {badge ? (
            <T muted style={{ textAlign: 'center' }}>
              {badge[1]}
            </T>
          ) : null}
          <View style={{ alignSelf: 'stretch' }}>
            <Button label={t.celebrate.tap} onPress={dismissCelebration} testID="celebrate-done" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  back: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: S.xl,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: S.m,
    padding: S.xl,
    borderRadius: 28,
    backgroundColor: C.card,
  },
});
