import type { Habit } from '@talewalk/shared';
import { CHARACTER_COLORS } from '@talewalk/game-art';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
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

/** One habit on Today: tap to check off, swipe for Undo and Edit (also as VoiceOver actions). */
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
  const swipe = useRef<SwipeableMethods>(null);
  useEffect(() => {
    if (p.done && !was.current && !reduce) {
      scale.value = withSequence(withTiming(1.3, { duration: 120 }), withSpring(1));
    }
    was.current = p.done;
  }, [p.done, reduce, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = CHARACTER_COLORS[p.habit.color];
  const action = (label: string, icon: string, run: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        swipe.current?.close();
        run();
      }}
      style={st.action}
    >
      <Icon name={icon} />
      <T v="small">{label}</T>
    </Pressable>
  );
  return (
    <Swipeable
      ref={swipe}
      friction={2}
      overshootRight={false}
      containerStyle={st.container}
      renderRightActions={() => (
        <View style={{ flexDirection: 'row' }}>
          {p.done ? action(t.today.undo, 'arrow.uturn.backward', p.onUndo) : null}
          {action(t.today.edit, 'pencil', p.onEdit)}
        </View>
      )}
    >
      <Pressable
        testID={`habit-${p.habit.name}`}
        accessibilityRole="checkbox"
        accessibilityLabel={p.habit.name}
        accessibilityHint={p.review?.on ? t.voice.suggested : p.habit.cue || undefined}
        accessibilityState={{ checked: p.review ? p.review.on : p.done }}
        accessibilityActions={[
          { name: 'edit', label: t.today.edit },
          ...(p.done ? [{ name: 'undo', label: t.today.undo }] : []),
        ]}
        onAccessibilityAction={(e) =>
          e.nativeEvent.actionName === 'undo' ? p.onUndo() : p.onEdit()
        }
        onLongPress={p.onEdit}
        onPress={p.review ? p.review.toggle : p.done ? p.onUndo : p.onCheck}
        style={[st.row, p.review?.on && { backgroundColor: C.warm }]}
      >
        <View style={[st.icon, { backgroundColor: color }]}>
          <Icon name={p.habit.icon} size={20} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <T v="strong">{p.habit.name}</T>
          <T v="small" muted numberOfLines={2}>
            {p.habit.schedule.type === 'perWeek'
              ? t.today.flexible(p.habit.schedule.times)
              : p.habit.cue || p.habit.size}
          </T>
        </View>
        <Animated.View style={pop}>
          <Icon
            name={p.done ? 'checkmark.circle.fill' : p.review?.on ? 'checkmark.circle' : 'circle'}
            size={30}
            color={p.done || p.review?.on ? C.brand : C.muted}
          />
        </Animated.View>
      </Pressable>
    </Swipeable>
  );
}

const st = StyleSheet.create({
  container: { borderRadius: 18, overflow: 'hidden', backgroundColor: C.card },
  row: {
    minHeight: 68,
    padding: S.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.m,
    backgroundColor: C.card,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  action: {
    minWidth: 76,
    padding: S.s,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.fill,
  },
});
