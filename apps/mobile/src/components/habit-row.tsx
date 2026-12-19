import type { Habit } from '@talewalk/shared';
import { CHARACTER_COLORS } from '@talewalk/game-art';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Icon, T } from '@/components/ui';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

/**
 * One habit on Today: the circle checks off (and takes back), the rest of the row opens Edit.
 * Two separate targets, so editing can never check off (docs/decisions/habit-row.md).
 */
export function HabitRow(p: {
  habit: Habit;
  done: boolean;
  onCheck: () => void;
  onUndo: () => void;
  onEdit: () => void;
  /** While a voice answer is being reviewed: ticked or not, and what a tap does. */
  review?: { on: boolean; toggle: () => void } | undefined;
}) {
  const { t } = useApp();
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(p.done);
  useEffect(() => {
    if (p.done && !was.current && !reduce) {
      scale.value = withSequence(withTiming(1.3, { duration: 120 }), withSpring(1));
    }
    was.current = p.done;
  }, [p.done, reduce, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = CHARACTER_COLORS[p.habit.color];
  return (
    <View style={[st.row, p.review?.on && { backgroundColor: C.warm }]}>
      <Pressable
        testID={`edit-${p.habit.name}`}
        accessibilityRole="button"
        accessibilityLabel={p.review ? p.habit.name : `${t.today.edit}: ${p.habit.name}`}
        onPress={p.review ? p.review.toggle : p.onEdit}
        style={({ pressed }) => [st.main, pressed && { opacity: 0.6 }]}
      >
        <View style={[st.icon, { backgroundColor: color }]}>
          <Icon name={p.habit.icon} size={20} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <T v="strong">{p.habit.name}</T>
          {p.habit.schedule.type === 'perWeek' ? (
            <T v="small" muted numberOfLines={2}>
              {t.today.flexible(p.habit.schedule.times)}
            </T>
          ) : null}
        </View>
        {p.review ? null : <Icon name="pencil" size={16} color={C.muted} />}
      </Pressable>
      <Pressable
        testID={`habit-${p.habit.name}`}
        accessibilityRole="checkbox"
        accessibilityLabel={p.habit.name}
        accessibilityHint={p.review?.on ? t.voice.suggested : undefined}
        accessibilityState={{ checked: p.review ? p.review.on : p.done }}
        onPress={p.review ? p.review.toggle : p.done ? p.onUndo : p.onCheck}
        style={st.check}
      >
        <Animated.View style={pop}>
          <Icon
            name={p.done ? 'checkmark.circle.fill' : p.review?.on ? 'checkmark.circle' : 'circle'}
            size={34}
            color={p.done || p.review?.on ? C.brand : C.muted}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: C.card,
  },
  main: {
    flex: 1,
    padding: S.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.m,
  },
  check: { width: 72, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
