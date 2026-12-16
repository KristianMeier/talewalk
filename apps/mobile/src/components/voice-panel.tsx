import { type GameResponse, rulesFor } from '@talewalk/shared';
import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Card, Group, Icon, Notice, Row, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { deleteRecording, micNotAsked, recordingPart, useRecorder } from '@/lib/recorder';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

export const suggestionKey = (habitId: string, localDate: string) => `${habitId}|${localDate}`;
const extraKey = (i: number) => `extra|${i}`;
type ExtraSuggestion = { label: string; localDate: string };

/** Only as many as the day still gives XP for: the engine counts at most maxExtrasPerDay. */
function roomFor(game: GameResponse | null, found: ExtraSuggestion[]): ExtraSuggestion[] {
  const max = rulesFor(undefined).maxExtrasPerDay;
  const used = new Map<string, number>();
  for (const d of game?.days ?? []) used.set(d.date, d.extras?.length ?? 0);
  return found.filter((x) => {
    const n = used.get(x.localDate) ?? 0;
    if (n >= max) return false;
    used.set(x.localDate, n + 1);
    return true;
  });
}

type Step = 'closed' | 'explain' | 'denied' | 'recording' | 'working' | 'review' | 'error';

const open = (game: GameResponse | null, habitId: string, localDate: string) =>
  !game?.days.find((d) => d.date === localDate)?.checkins.some((c) => c.habitId === habitId);

/** Voice check-in on Today itself, so the habits can be seen while talking. */
export function useVoice() {
  const { api, t, game, checkIn, addExtras } = useApp();
  const [step, setStep] = useState<Step>('closed');
  const [error, setError] = useState('');
  const [heard, setHeard] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [extras, setExtras] = useState<ExtraSuggestion[]>([]);
  // Closing while something is running throws its answer away.
  const run = useRef(0);

  const fail = (text: string) => {
    setError(text);
    setStep('error');
  };
  const done = async (uri: string | null) => {
    const mine = run.current;
    haptic.light();
    if (!uri) return fail(t.voice.failed);
    setStep('working');
    try {
      const r = await api.voice(recordingPart(uri));
      if (mine !== run.current) return;
      const found = r.suggestions.filter((s) => open(game, s.habitId, s.localDate));
      const more = roomFor(game, r.extras ?? []);
      setHeard(r.transcript);
      setExtras(more);
      setPicked(
        new Set([
          ...found.map((s) => suggestionKey(s.habitId, s.localDate)),
          ...more.map((_, i) => extraKey(i)),
        ]),
      );
      setStep('review');
    } catch (err) {
      if (mine !== run.current) return;
      const code = err instanceof ApiError ? err.code : '';
      fail(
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
    }
  };
  const cancelled = useRef(false);
  const rec = useRecorder((uri) => {
    if (cancelled.current) deleteRecording(uri);
    else void done(uri);
  });
  const start = async () => {
    cancelled.current = false;
    run.current += 1;
    setPicked(new Set());
    const r = await rec.start();
    if (r === 'ok') {
      haptic.light();
      setStep('recording');
    } else if (r === 'denied') setStep('denied');
    else fail(t.voice.failed);
  };
  return {
    step,
    error,
    heard,
    picked,
    extras,
    habitCount: [...picked].filter((k) => !k.startsWith('extra|')).length,
    seconds: rec.seconds,
    start,
    stop: rec.stop,
    /** The first time, explain before iOS asks; afterwards one tap starts recording. */
    begin: async () => ((await micNotAsked()) ? setStep('explain') : start()),
    close: () => {
      cancelled.current = true;
      run.current += 1;
      void rec.stop();
      setPicked(new Set());
      setStep('closed');
    },
    toggleExtra: (i: number) => {
      haptic.selection();
      const k = extraKey(i);
      setPicked((x) => {
        const n = new Set(x);
        if (!n.delete(k)) n.add(k);
        return n;
      });
    },
    toggle: (habitId: string, localDate: string) => {
      haptic.selection();
      const k = suggestionKey(habitId, localDate);
      setPicked((x) => {
        const n = new Set(x);
        if (!n.delete(k)) n.add(k);
        return n;
      });
    },
    confirm: async () => {
      const chosen = extras.filter((_, i) => picked.has(extraKey(i)));
      for (const k of picked) {
        if (k.startsWith('extra|')) continue;
        const [habitId = '', localDate = ''] = k.split('|');
        checkIn(habitId, localDate);
      }
      try {
        // Extras need the server; habits above are queued and work offline.
        if (chosen.length) {
          setStep('working');
          await addExtras(chosen);
        }
      } catch (err) {
        setPicked(new Set());
        return fail(
          err instanceof ApiError && err.status === 0 ? t.common.network : t.voice.extraFailed,
        );
      }
      haptic.success();
      setPicked(new Set());
      setStep('closed');
    },
  };
}

export type VoiceState = ReturnType<typeof useVoice>;

export function VoicePanel({ voice }: { voice: VoiceState }) {
  const { t } = useApp();
  const { step, picked } = voice;
  return (
    <Card>
      <View style={{ gap: S.m }} accessibilityLiveRegion="polite">
        {step === 'explain' ? (
          <>
            <T>{t.voice.explain}</T>
            <Button
              label={t.voice.start}
              icon="mic.fill"
              onPress={() => void voice.start()}
              testID="record"
            />
          </>
        ) : null}
        {step === 'recording' ? (
          <>
            <View
              style={{ flexDirection: 'row', gap: S.s, alignItems: 'center', flexWrap: 'wrap' }}
            >
              <Icon name="record.circle" size={26} color={C.red} />
              <T v="strong">{t.voice.recording}</T>
              <T style={{ fontVariant: ['tabular-nums'] }}>{t.voice.seconds(voice.seconds)}</T>
            </View>
            <T muted>{t.voice.hint}</T>
            <Button
              label={t.voice.stop}
              icon="stop.fill"
              onPress={() => void voice.stop()}
              testID="stop"
            />
          </>
        ) : null}
        {step === 'working' ? (
          <Button label={t.voice.working} busy onPress={() => undefined} />
        ) : null}
        {step === 'review' ? (
          <>
            <T v="small" muted>
              {t.voice.heard}
            </T>
            <T v="strong" selectable>{`“${voice.heard}”`}</T>
            <T v="small" muted>
              {voice.habitCount
                ? t.voice.review
                : voice.extras.length
                  ? t.voice.noHabits
                  : t.voice.none}
            </T>
            {voice.extras.length ? (
              <Group title={t.voice.extrasTitle} footer={t.voice.extrasText}>
                {voice.extras.map((x, i) => (
                  <Row
                    key={`${x.label}|${x.localDate}`}
                    label={x.label}
                    value={t.voice.extraXp}
                    selected={picked.has(extraKey(i))}
                    onPress={() => voice.toggleExtra(i)}
                    last={i === voice.extras.length - 1}
                    testID={`extra-${i}`}
                  />
                ))}
              </Group>
            ) : null}
            {picked.size ? (
              <Button
                label={t.voice.confirmCount(picked.size)}
                onPress={() => void voice.confirm()}
                testID="voice-confirm"
              />
            ) : null}
            <Button label={t.voice.again} kind="tinted" onPress={() => void voice.start()} />
          </>
        ) : null}
        {step === 'denied' ? (
          <>
            <Notice text={t.voice.denied} icon="mic.slash" />
            <Button
              label={t.voice.openSettings}
              kind="tinted"
              onPress={() => void Linking.openSettings()}
            />
          </>
        ) : null}
        {step === 'error' ? (
          <>
            <Notice text={voice.error} />
            <Button label={t.voice.again} kind="tinted" onPress={() => void voice.start()} />
          </>
        ) : null}
        <Button
          label={step === 'review' ? t.common.cancel : t.common.close}
          kind="plain"
          onPress={voice.close}
          testID="voice-close"
        />
      </View>
    </Card>
  );
}
