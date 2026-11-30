import DateTimePicker from '@react-native-community/datetimepicker';
import { SegmentedControl } from '@/components/segmented';
import { COLORS, HABIT_ICONS, type HabitInput } from '@talewalk/shared';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ColorPicker } from '@/components/companion-picker';
import { Button, Field, Group, Icon, Notice, Row, SwitchRow, T } from '@/components/ui';
import { uuid } from '@/lib/export-file';
import { haptic } from '@/lib/haptics';
import { askPermission } from '@/lib/reminders';
import { draft, emptyHabit } from '@/state/draft';
import { errorText, useApp } from '@/state/app';
import { C, S } from '@/theme';

const KINDS = ['daily', 'weekdays', 'perWeek'] as const;

export default function HabitSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { game, t, saveHabit, deleteHabit, profile, saveProfile } = useApp();
  const existing = game?.habits.find((h) => h.id === id);
  const [h, setH] = useState<HabitInput>(() => existing ?? emptyHabit());
  const newId = useRef(uuid());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<HabitInput>) => setH((x) => ({ ...x, ...patch }));

  useFocusEffect(
    useCallback(() => {
      const idea = draft.take();
      if (idea) setH((x) => ({ ...x, ...idea }));
    }, []),
  );

  const save = async () => {
    setError('');
    if (!h.name.trim()) return setError(t.habit.nameNeeded);
    if (h.schedule.type === 'weekdays' && !h.schedule.days.length)
      return setError(t.habit.dayNeeded);
    setBusy(true);
    try {
      const { name, cue, size, schedule, reminderTime, icon, color, excludeFromAi } = h;
      await saveHabit(
        existing?.id ?? null,
        {
          name: name.trim(),
          cue,
          size,
          schedule,
          reminderTime,
          icon,
          color,
          excludeFromAi,
        },
        newId.current,
      );
      haptic.success();
      router.back();
    } catch (err) {
      setError(errorText(err, t));
      setBusy(false);
    }
  };
  const remove = () =>
    Alert.alert(t.habit.delete, t.habit.deleteText, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          haptic.warning();
          setBusy(true);
          deleteHabit(existing?.id ?? '').then(
            () => router.back(),
            (err: unknown) => {
              setError(errorText(err, t));
              setBusy(false);
            },
          );
        },
      },
    ]);
  const setReminder = async (on: boolean) => {
    if (!on) return set({ reminderTime: null });
    set({ reminderTime: '20:00' });
    if (await askPermission()) {
      if (!profile?.remindersEnabled)
        saveProfile({ remindersEnabled: true }).catch(() => undefined);
    } else setError(t.settings.remindersDenied);
  };
  const days = h.schedule.type === 'weekdays' ? h.schedule.days : [];
  const [hh = 20, mm = 0] = (h.reminderTime ?? '20:00').split(':').map(Number);

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: S.l, gap: S.l, paddingBottom: 60 }}
    >
      <Stack.Screen options={{ title: existing ? t.habit.editTitle : t.habit.newTitle }} />
      {error ? <Notice text={error} /> : null}
      <Group>
        <Field
          label={t.habit.name}
          placeholder={t.habit.namePlaceholder}
          value={h.name}
          onChangeText={(name) => set({ name })}
          maxLength={40}
          testID="habit-name"
        />
        <Field
          label={t.habit.cue}
          placeholder={t.habit.cuePlaceholder}
          value={h.cue}
          onChangeText={(cue) => set({ cue })}
          maxLength={140}
        />
        <Field
          label={t.habit.size}
          placeholder={t.habit.sizePlaceholder}
          value={h.size}
          onChangeText={(size) => set({ size })}
          maxLength={40}
          last
        />
      </Group>
      <Button label={t.common.save} busy={busy} onPress={() => void save()} testID="save" />
      {existing ? null : (
        <Button
          label={t.habit.ideas}
          kind="tinted"
          icon="sparkles"
          onPress={() => router.push(profile?.aiConsent ? '/ideas' : '/consent?kind=ai')}
        />
      )}
      <View style={{ gap: S.m }}>
        <T v="small" muted>
          {t.habit.frequency}
        </T>
        <SegmentedControl
          values={[t.habit.daily, t.habit.weekdays, t.habit.perWeek]}
          selectedIndex={KINDS.indexOf(h.schedule.type)}
          onChange={(e) => {
            const kind = KINDS[e.nativeEvent.selectedSegmentIndex];
            set({
              schedule:
                kind === 'weekdays'
                  ? { type: kind, days: [1, 2, 3, 4, 5] }
                  : kind === 'perWeek'
                    ? { type: kind, times: 3 }
                    : { type: 'daily' },
            });
          }}
        />
        {h.schedule.type === 'weekdays' ? (
          <View style={st.days}>
            {t.habit.weekdayLong.map((label, i) => {
              const on = days.includes(i + 1);
              return (
                <Pressable
                  key={label}
                  accessibilityRole="checkbox"
                  accessibilityLabel={label}
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    haptic.selection();
                    set({
                      schedule: {
                        type: 'weekdays',
                        days: on ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort(),
                      },
                    });
                  }}
                  style={[st.day, on && { backgroundColor: C.brand }]}
                >
                  <T v="strong" maxFontSizeMultiplier={1.4} style={on && { color: C.onBrand }}>
                    {t.habit.weekdayShort[i]}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {h.schedule.type === 'perWeek' ? (
          <Group>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Row
                key={n}
                label={t.habit.times(n)}
                selected={h.schedule.type === 'perWeek' && h.schedule.times === n}
                onPress={() => set({ schedule: { type: 'perWeek', times: n } })}
                last={n === 6}
              />
            ))}
          </Group>
        ) : null}
      </View>
      <Group>
        <SwitchRow
          label={t.habit.reminder}
          value={h.reminderTime !== null}
          onChange={(v) => void setReminder(v)}
          last={h.reminderTime === null}
        />
        {h.reminderTime === null ? null : (
          <View style={st.time}>
            <T style={{ flex: 1 }}>{t.habit.time}</T>
            <DateTimePicker
              mode="time"
              display="compact"
              value={new Date(2026, 0, 1, hh, mm)}
              onChange={(_e, d) =>
                d &&
                set({
                  reminderTime: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
                })
              }
            />
          </View>
        )}
      </Group>
      <Group footer={t.habit.privateText}>
        <SwitchRow
          label={t.habit.private}
          value={h.excludeFromAi}
          onChange={(excludeFromAi) => set({ excludeFromAi })}
          last
        />
      </Group>
      <View style={st.icons}>
        {HABIT_ICONS.map((icon, i) => (
          <Pressable
            key={icon}
            accessibilityRole="radio"
            accessibilityLabel={`${t.habit.icon}: ${t.habit.icons[i]}`}
            accessibilityState={{ selected: h.icon === icon, checked: h.icon === icon }}
            onPress={() => {
              haptic.selection();
              set({ icon });
            }}
            style={[st.icon, h.icon === icon && { backgroundColor: C.brand }]}
          >
            <Icon name={icon} color={h.icon === icon ? C.onBrand : C.brand} />
          </Pressable>
        ))}
      </View>
      <ColorPicker value={h.color} onChange={(color) => set({ color })} />
      {existing
        ? null
        : t.templates.map((c) => (
            <Group key={c.category} title={c.category}>
              {c.items.map(([name, cue, icon], i) => (
                <Row
                  key={name}
                  label={name}
                  icon={icon}
                  onPress={() => {
                    haptic.selection();
                    set({
                      name,
                      cue,
                      icon: icon as HabitInput['icon'],
                      color: COLORS[i % COLORS.length] ?? 'teal',
                    });
                  }}
                  last={i === c.items.length - 1}
                />
              ))}
            </Group>
          ))}
      {existing ? (
        <Button
          label={t.habit.delete}
          kind="danger"
          disabled={busy}
          onPress={remove}
          testID="delete"
        />
      ) : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.fill,
  },
  time: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: S.l,
    paddingVertical: S.s,
  },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s, justifyContent: 'center' },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
  },
});
