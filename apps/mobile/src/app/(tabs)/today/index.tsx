import { BRAND } from '@talewalk/game-art';
import { levelProgress, MAX_ACTIVE_HABITS } from '@talewalk/shared';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { Figure } from '@/components/figure';
import { HabitRow } from '@/components/habit-row';
import { Ring } from '@/components/ring';
import { Button, Card, Group, Icon, Notice, Row, Skeleton, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { suggestionKey, useVoice, VoicePanel } from '@/components/voice-panel';
import { haptic } from '@/lib/haptics';
import { errorText, useApp } from '@/state/app';
import { C, S } from '@/theme';

export default function Today() {
  const {
    game,
    profile,
    t,
    locale,
    offline,
    rejected,
    dismissRejected,
    checkIn,
    undo,
    removeExtra,
    refresh,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [showYesterday, setShowYesterday] = useState(false);
  const voice = useVoice();
  const scroll = useRef<ScrollViewInstance>(null);
  if (!game) return <Skeleton label={t.common.loading} />;

  const day = game.days.find((d) => d.date === game.today);
  const yesterday = game.days.find((d) => d.date < game.today);
  const done = new Set((day?.checkins ?? []).map((c) => c.habitId));
  const doneYesterday = new Set((yesterday?.checkins ?? []).map((c) => c.habitId));
  const fixed = (day?.plan ?? []).filter((p) => p.perWeek === undefined);
  const count = fixed.filter((p) => done.has(p.id)).length;
  const planned = new Set((day?.plan ?? []).map((p) => p.id));
  const list = game.habits.filter((h) => planned.has(h.id));
  const others = game.habits.filter((h) => !planned.has(h.id));
  const { state } = game;
  const level = levelProgress(state.xp);
  const title = new Date(`${game.today}T12:00:00`).toLocaleDateString(
    locale === 'da' ? 'da-DK' : 'en-GB',
    { weekday: 'long', day: 'numeric', month: 'long' },
  );

  const check = (id: string, date: string) => {
    haptic.light();
    checkIn(id, date);
  };
  const extrasToday = day?.extras ?? [];
  const takeBackExtra = (id: string, label: string) =>
    Alert.alert(label, t.today.extraUndoText, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.today.undo,
        style: 'destructive',
        onPress: () => {
          haptic.selection();
          removeExtra(id).catch((err: unknown) => Alert.alert(errorText(err, t)));
        },
      },
    ]);
  const takeBack = (id: string, date: string) => {
    haptic.selection();
    undo(id, date).catch((err: unknown) =>
      Alert.alert(
        err instanceof ApiError && err.status === 0 ? t.today.offlineUndo : errorText(err, t),
      ),
    );
  };

  const talking = voice.step !== 'closed';
  const reviewing = voice.step === 'review';
  /** Not for what is checked off already. */
  const review = (id: string, date: string, isDone: boolean) =>
    reviewing && !isDone
      ? { on: voice.picked.has(suggestionKey(id, date)), toggle: () => voice.toggle(id, date) }
      : undefined;
  const yesterdayShown =
    showYesterday || (!!yesterday && [...voice.picked].some((k) => k.endsWith(yesterday.date)));
  const startVoice = () => {
    if (!profile?.voiceConsent) return router.push('/consent?kind=voice');
    scroll.current?.scrollTo({ y: 0, animated: false });
    void voice.begin();
  };

  return (
    <ScrollView
      ref={scroll}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.l, gap: S.m, paddingBottom: 100 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            refresh().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Stack.Screen options={{ title: title.charAt(0).toUpperCase() + title.slice(1) }} />
      {offline ? <Notice text={t.common.offline} icon="wifi.slash" /> : null}
      {rejected ? (
        <>
          <Notice text={t.today.failed} />
          <Button label={t.common.ok} kind="plain" onPress={dismissRejected} />
        </>
      ) : null}
      {talking ? (
        <VoicePanel voice={voice} />
      ) : (
        <View style={st.hero}>
          <Ring
            value={fixed.length ? count / fixed.length : 0}
            label={t.today.ring(count, fixed.length)}
          >
            <T
              v="title"
              maxFontSizeMultiplier={1.3}
              style={{ color: BRAND.chalk }}
            >{`${count}/${fixed.length}`}</T>
          </Ring>
          <View style={{ flex: 1, gap: S.s }}>
            <View style={{ flexDirection: 'row', gap: S.s, alignItems: 'center' }}>
              <Icon name="flame.fill" size={20} color={BRAND.sun} />
              <T v="strong" style={{ flex: 1, color: BRAND.chalk }}>
                {state.streak === 0 && state.bestStreak > 0
                  ? t.today.restart(state.bestStreak)
                  : t.today.streak(state.streak)}
              </T>
            </View>
            <T style={{ color: BRAND.foam }}>{t.today.stage(state.mapStage)}</T>
            <View
              accessible
              accessibilityLabel={`${t.today.level(level.level)}. ${t.today.xp(level.into, level.needed)}`}
              style={{ gap: 4 }}
            >
              <T v="small" style={{ color: BRAND.chalk }}>
                {t.today.level(level.level)}
              </T>
              <View style={st.bar}>
                <View
                  style={[
                    st.barFill,
                    { width: `${Math.round((100 * level.into) / level.needed)}%` },
                  ]}
                />
              </View>
              <T v="small" style={{ color: BRAND.foam }}>
                {t.today.xp(level.into, level.needed)}
              </T>
            </View>
          </View>
        </View>
      )}
      {state.comebackPending && done.size === 0 && !talking ? (
        <Card style={{ backgroundColor: C.warm, flexDirection: 'row', alignItems: 'center' }}>
          <Figure
            type={profile?.characterType ?? 'fox'}
            color={profile?.characterColor ?? 'amber'}
            pose="rest"
            size={64}
          />
          <View style={{ flex: 1 }}>
            <T v="strong">{t.today.comebackTitle}</T>
            <T v="small">{t.today.comebackText}</T>
          </View>
        </Card>
      ) : null}
      {list.map((h) => (
        <HabitRow
          key={h.id}
          habit={h}
          done={done.has(h.id)}
          onCheck={() => check(h.id, game.today)}
          onUndo={() => takeBack(h.id, game.today)}
          onEdit={() => router.push(`/habit?id=${h.id}`)}
          review={review(h.id, game.today, done.has(h.id))}
        />
      ))}
      {list.length === 0 ? (
        <Card style={{ alignItems: 'center' }}>
          <Figure
            type={profile?.characterType ?? 'fox'}
            color={profile?.characterColor ?? 'amber'}
            pose="rest"
          />
          <T v="heading">{game.habits.length ? t.today.nothing : t.today.empty}</T>
          <T muted style={{ textAlign: 'center' }}>
            {game.habits.length ? t.today.nothingText : t.today.emptyText}
          </T>
        </Card>
      ) : null}
      {extrasToday.length && !talking ? (
        <Group title={t.today.extras}>
          {extrasToday.map((x, n) => (
            <Row
              key={x.id}
              label={x.label}
              icon="sparkles"
              value={t.voice.extraXp}
              onPress={() => takeBackExtra(x.id, x.label)}
              last={n === extrasToday.length - 1}
            />
          ))}
        </Group>
      ) : null}
      {list.length && !talking ? (
        <View style={{ gap: S.xs }}>
          <Button label={t.today.voice} icon="mic.fill" onPress={startVoice} testID="voice" />
          <T v="small" muted style={{ textAlign: 'center' }}>
            {t.today.voiceText}
          </T>
        </View>
      ) : null}
      {talking ? null : game.habits.length < MAX_ACTIVE_HABITS ? (
        <Button
          label={t.today.newHabit}
          icon="plus"
          kind="tinted"
          onPress={() => router.push('/habit')}
          testID="new-habit"
        />
      ) : (
        <T v="small" muted style={{ textAlign: 'center' }}>
          {t.today.full}
        </T>
      )}
      {others.length ? (
        <Group title={t.today.others}>
          {others.map((h, n) => (
            <Row
              key={h.id}
              label={h.name}
              icon={h.icon}
              chevron
              last={n === others.length - 1}
              onPress={() => router.push(`/habit?id=${h.id}`)}
            />
          ))}
        </Group>
      ) : null}
      {yesterday?.plan.length && !yesterdayShown ? (
        <Button label={t.today.forgot} kind="plain" onPress={() => setShowYesterday(true)} />
      ) : null}
      {yesterdayShown && yesterday ? (
        <>
          <T v="heading" accessibilityRole="header">
            {t.today.yesterday}
          </T>
          {game.habits
            .filter((h) => yesterday.plan.some((p) => p.id === h.id))
            .map((h) => (
              <HabitRow
                key={`y-${h.id}`}
                habit={h}
                done={doneYesterday.has(h.id)}
                onCheck={() => check(h.id, yesterday.date)}
                onUndo={() => takeBack(h.id, yesterday.date)}
                onEdit={() => router.push(`/habit?id=${h.id}`)}
                review={review(h.id, yesterday.date, doneYesterday.has(h.id))}
              />
            ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: S.l,
    alignItems: 'center',
    padding: S.l,
    borderRadius: 24,
    backgroundColor: BRAND.night,
  },
  bar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  barFill: { height: 8, borderRadius: 4, backgroundColor: BRAND.sun },
});
