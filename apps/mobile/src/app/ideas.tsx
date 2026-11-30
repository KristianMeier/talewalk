import type { HabitIdea, IdeasResponse } from '@talewalk/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Button, Card, Field, Group, Icon, Notice, T } from '@/components/ui';
import { draft } from '@/state/draft';
import { useApp } from '@/state/app';
import { S } from '@/theme';

export default function Ideas() {
  const { api, t, profile } = useApp();
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<IdeasResponse | null>(null);
  const ask = async () => {
    if (!profile?.aiConsent) return router.replace('/consent?kind=ai');
    setBusy(true);
    setAnswer(null);
    try {
      setAnswer(await api.ideas(goal.trim()));
    } catch {
      setAnswer({ kind: 'unavailable', ideas: [] });
    }
    setBusy(false);
  };
  const use = (idea: HabitIdea) => {
    draft.set(idea);
    router.back();
  };
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: S.l, gap: S.l }}
    >
      <Group>
        <Field
          label={t.ideas.goal}
          placeholder={t.ideas.placeholder}
          value={goal}
          onChangeText={setGoal}
          maxLength={200}
          last
        />
      </Group>
      <Button
        label={busy ? t.ideas.working : t.ideas.get}
        icon="sparkles"
        busy={busy}
        disabled={!goal.trim()}
        onPress={() => void ask()}
      />
      {answer && answer.kind !== 'ideas' ? <Notice text={t.ideas[answer.kind]} /> : null}
      {answer?.ideas.length ? (
        <T v="small" muted>
          <Icon name="sparkles" size={14} /> {t.ideas.byAi}
        </T>
      ) : null}
      {answer?.ideas.map((i) => (
        <Card key={i.name}>
          <T v="strong">{i.name}</T>
          <T>{i.cue}</T>
          <T v="small" muted>
            {i.size} ·{' '}
            {i.schedule.type === 'daily'
              ? t.habit.daily
              : i.schedule.type === 'perWeek'
                ? t.habit.times(i.schedule.times)
                : i.schedule.days.map((d) => t.habit.weekdayLong[d - 1]).join(', ')}
          </T>
          <Button label={t.ideas.use} kind="tinted" onPress={() => use(i)} />
        </Card>
      ))}
    </ScrollView>
  );
}
