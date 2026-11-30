import { type Character, type Color, COLORS, type HabitInput } from '@talewalk/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CharacterPicker, ColorPicker } from '@/components/companion-picker';
import { Figure } from '@/components/figure';
import { Button, Card, Field, Group, Icon, Notice, Row, T } from '@/components/ui';
import { uuid } from '@/lib/export-file';
import { haptic } from '@/lib/haptics';
import { askPermission } from '@/lib/reminders';
import { removeJson, writeJson } from '@/lib/storage';
import { draft, emptyHabit } from '@/state/draft';
import { errorText, useApp } from '@/state/app';
import { C, S } from '@/theme';

const MAX = 3;

/** The prologue comes first: the story is what the app is about. */
export default function Onboarding() {
  const { t, api, saveProfile, profile, refresh } = useApp();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [type, setType] = useState<Character>('fox');
  const [color, setColor] = useState<Color>('amber');
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<HabitInput[]>([]);
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      const idea = draft.take();
      if (idea)
        setChosen((c) =>
          c.length < MAX ? [...c, { ...emptyHabit(), ...idea, icon: 'sparkles' }] : c,
        );
    }, []),
  );

  const go = (n: number) => {
    setStep(n);
    setError('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy(false);
  };
  // The profile is saved here, so the AI consent can be stored; the server then knows the
  // companion, and the habits are created at the end.
  const saveCompanion = () =>
    run(async () => {
      writeJson('onboarding', true);
      await saveProfile({
        characterType: type,
        characterColor: color,
        characterName: name.trim() || t.characterNames[type],
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Copenhagen',
      });
      go(2);
    });
  const toggle = (h: HabitInput) => {
    haptic.selection();
    setChosen((c) =>
      c.some((x) => x.name === h.name)
        ? c.filter((x) => x.name !== h.name)
        : c.length < MAX
          ? [...c, h]
          : c,
    );
  };
  const addOwn = () => {
    const n = own.trim();
    if (!n || chosen.length >= MAX) return;
    setChosen((c) => [
      ...c,
      { ...emptyHabit(), name: n, color: COLORS[c.length % COLORS.length] ?? 'teal' },
    ]);
    setOwn('');
  };
  const ids = useRef(new Map<string, string>());
  const finish = (reminders: boolean) =>
    run(async () => {
      const allowed = reminders && (await askPermission());
      // Tapping again after a lost connection does not create the same habit twice.
      for (const h of chosen) {
        const id = ids.current.get(h.name) ?? uuid();
        ids.current.set(h.name, id);
        await api.createHabit({ ...h, id });
      }
      if (allowed) await saveProfile({ remindersEnabled: true });
      removeJson('onboarding');
      await refresh();
    });

  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        padding: S.xl,
        paddingTop: insets.top + S.l,
        paddingBottom: insets.bottom + S.xl,
        gap: S.l,
      }}
    >
      {error ? <Notice text={error} /> : null}
      {step === 0 ? (
        <>
          <T v="small" muted>
            {t.welcome.tagline}
          </T>
          <T v="title" accessibilityRole="header">
            {t.onboarding.prologueTitle}
          </T>
          <Card style={{ backgroundColor: C.warm }}>
            <T style={{ fontSize: 19, lineHeight: 28, fontFamily: 'Georgia' }}>
              {t.onboarding.prologue}
            </T>
          </Card>
          <Button label={t.common.next} onPress={() => go(1)} testID="next" />
        </>
      ) : null}
      {step === 1 ? (
        <>
          <T v="title" accessibilityRole="header">
            {t.onboarding.chooseTitle}
          </T>
          <CharacterPicker value={type} color={color} onChange={setType} />
          <ColorPicker value={color} onChange={setColor} />
          <Group>
            <Field
              label={t.onboarding.nameLabel}
              value={name}
              placeholder={t.characterNames[type]}
              onChangeText={setName}
              maxLength={20}
              last
            />
          </Group>
          <Button
            label={t.common.next}
            busy={busy}
            onPress={() => void saveCompanion()}
            testID="next"
          />
        </>
      ) : null}
      {step === 2 ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.m }}>
            <Figure type={type} color={color} pose="idle" size={72} />
            <T v="title" accessibilityRole="header" style={{ flex: 1 }}>
              {t.onboarding.habitsTitle}
            </T>
          </View>
          <T muted>{t.onboarding.habitsText}</T>
          {chosen.length ? (
            <Group title={t.onboarding.chosen(chosen.length)}>
              {chosen.map((h, i) => (
                <Row
                  key={h.name}
                  label={h.name}
                  selected
                  onPress={() => toggle(h)}
                  last={i === chosen.length - 1}
                />
              ))}
            </Group>
          ) : null}
          <Button
            label={t.common.next}
            disabled={!chosen.length}
            onPress={() => go(3)}
            testID="next"
          />
          <Button
            label={t.onboarding.ideas}
            kind="tinted"
            icon="sparkles"
            disabled={chosen.length >= MAX}
            onPress={() =>
              router.push(profile?.aiConsent ? '/ideas' : '/consent?kind=ai&then=ideas')
            }
          />
          <Group>
            <Field
              label={t.onboarding.own}
              value={own}
              onChangeText={setOwn}
              placeholder={t.habit.namePlaceholder}
              maxLength={40}
              returnKeyType="done"
              onSubmitEditing={addOwn}
              last
              testID="own"
            />
          </Group>
          {t.templates.map((c) => (
            <Group key={c.category} title={c.category}>
              {c.items.map(([n, cue, icon], i) => {
                const on = chosen.some((x) => x.name === n);
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="checkbox"
                    accessibilityLabel={n}
                    accessibilityHint={cue}
                    accessibilityState={{ checked: on, disabled: !on && chosen.length >= MAX }}
                    testID={`template-${n}`}
                    onPress={() =>
                      toggle({
                        ...emptyHabit(),
                        name: n,
                        cue,
                        icon: icon as HabitInput['icon'],
                        color: COLORS[i % COLORS.length] ?? 'teal',
                      })
                    }
                    style={{
                      flexDirection: 'row',
                      gap: S.m,
                      alignItems: 'center',
                      padding: S.m,
                      opacity: !on && chosen.length >= MAX ? 0.4 : 1,
                    }}
                  >
                    <Icon name={icon} />
                    <View style={{ flex: 1 }}>
                      <T>{n}</T>
                      <T v="small" muted>
                        {cue}
                      </T>
                    </View>
                    <Icon
                      name={on ? 'checkmark.circle.fill' : 'circle'}
                      size={24}
                      color={on ? C.brand : C.muted}
                    />
                  </Pressable>
                );
              })}
            </Group>
          ))}
        </>
      ) : null}
      {step === 3 ? (
        <>
          <View style={{ alignItems: 'center' }}>
            <Figure type={type} color={color} pose="cheer" size={150} />
          </View>
          <T v="title" accessibilityRole="header">
            {t.onboarding.remindersTitle}
          </T>
          <T>{t.onboarding.remindersText}</T>
          <Button label={t.onboarding.remindersYes} busy={busy} onPress={() => void finish(true)} />
          <Button
            label={t.onboarding.remindersNo}
            kind="tinted"
            disabled={busy}
            onPress={() => void finish(false)}
            testID="no-reminders"
          />
        </>
      ) : null}
      {step > 0 ? (
        <Button label={t.common.back} kind="plain" disabled={busy} onPress={() => go(step - 1)} />
      ) : null}
    </ScrollView>
  );
}
