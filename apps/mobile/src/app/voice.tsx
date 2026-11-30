import type { VoiceResponse } from '@talewalk/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { Button, Group, Icon, Notice, SwitchRow, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { deleteRecording, micNotAsked, recordingPart, useRecorder } from '@/lib/recorder';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

const key = (s: { habitId: string; localDate: string }) => `${s.habitId}|${s.localDate}`;

/** Say it, see what was understood, confirm. Nothing is checked off before "Check off". */
export default function Voice() {
  const { api, t, game, checkIn, today } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [explain, setExplain] = useState(false);
  const [answer, setAnswer] = useState<VoiceResponse | null>(null);
  const [on, setOn] = useState<Set<string>>(new Set());
  useEffect(() => void micNotAsked().then(setExplain), []);

  const done = async (uri: string | null) => {
    haptic.light();
    if (!uri) return setError(t.voice.failed);
    setBusy(true);
    try {
      const r = await api.voice(recordingPart(uri));
      const open = r.suggestions.filter(
        (s) =>
          !game?.days
            .find((d) => d.date === s.localDate)
            ?.checkins.some((c) => c.habitId === s.habitId),
      );
      setAnswer({ ...r, suggestions: open });
      setOn(new Set(open.map(key)));
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      setError(
        code === 'EMPTY_TRANSCRIPT'
          ? t.voice.empty
          : code === 'RATE_LIMITED'
            ? t.voice.limit
            : code === 'NETWORK'
              ? t.common.network
              : t.voice.failed,
      );
    } finally {
      deleteRecording(uri);
      setBusy(false);
    }
  };
  const rec = useRecorder((uri) => void done(uri));
  const start = async () => {
    setError('');
    setAnswer(null);
    const r = await rec.start();
    setExplain(false);
    if (r === 'ok') haptic.light();
    else if (r === 'denied') setDenied(true);
    else setError(t.voice.failed);
  };
  const confirm = () => {
    for (const s of answer?.suggestions ?? []) if (on.has(key(s))) checkIn(s.habitId, s.localDate);
    haptic.success();
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: S.xl, gap: S.l }}>
      {denied ? (
        <>
          <Notice text={t.voice.denied} icon="mic.slash" />
          <Button
            label={t.voice.openSettings}
            kind="tinted"
            onPress={() => void Linking.openSettings()}
          />
        </>
      ) : null}
      {error ? <Notice text={error} /> : null}
      {answer ? (
        <>
          <T v="small" muted>
            {t.voice.heard}
          </T>
          <T v="strong" selectable>{`“${answer.transcript}”`}</T>
          {answer.suggestions.length ? (
            <>
              <Group title={t.voice.suggests}>
                {answer.suggestions.map((s, i) => (
                  <SwitchRow
                    key={key(s)}
                    label={`${game?.habits.find((h) => h.id === s.habitId)?.name ?? ''}${s.localDate === today ? '' : ` (${t.voice.yesterday})`}`}
                    value={on.has(key(s))}
                    onChange={(v) =>
                      setOn((x) => {
                        const n = new Set(x);
                        if (v) n.add(key(s));
                        else n.delete(key(s));
                        return n;
                      })
                    }
                    last={i === answer.suggestions.length - 1}
                  />
                ))}
              </Group>
              <Button
                label={t.voice.confirm}
                disabled={!on.size}
                onPress={confirm}
                testID="voice-confirm"
              />
            </>
          ) : (
            <Notice text={t.voice.none} />
          )}
          <Button label={t.voice.again} kind="tinted" onPress={() => void start()} />
        </>
      ) : (
        <>
          <T muted>{t.voice.hint}</T>
          {explain ? <Notice text={t.voice.explain} icon="mic" /> : null}
          <View
            style={{ alignItems: 'center', gap: S.s, minHeight: 80, justifyContent: 'center' }}
            accessibilityLiveRegion="polite"
          >
            {rec.recording ? (
              <>
                <View style={{ flexDirection: 'row', gap: S.s, alignItems: 'center' }}>
                  <Icon name="record.circle" size={30} color={C.red} />
                  <T v="heading">{t.voice.recording}</T>
                </View>
                <T style={{ fontVariant: ['tabular-nums'] }}>{t.voice.seconds(rec.seconds)}</T>
              </>
            ) : null}
          </View>
          {rec.recording ? (
            <Button label={t.voice.stop} icon="stop.fill" onPress={() => void rec.stop()} />
          ) : (
            <Button
              label={busy ? t.voice.working : t.voice.start}
              icon="mic.fill"
              busy={busy}
              onPress={() => void start()}
              testID="record"
            />
          )}
        </>
      )}
    </ScrollView>
  );
}
