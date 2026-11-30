import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { ChapterText, SourceLabel } from '@/components/chapter-card';
import { MapView } from '@/components/map-view';
import { Button, Group, Notice, Row, Skeleton, T } from '@/components/ui';
import { readJson, writeJson } from '@/lib/storage';
import { useApp } from '@/state/app';
import { S } from '@/theme';

/** The newest chapter first, then the map as its scenery, then the rest of the book. */
export default function Journey() {
  const { game, chapters, writing, profile, t } = useApp();
  const { height } = useWindowDimensions();
  const [seen, setSeen] = useState(() => readJson<number>('seen-stage') ?? 0);
  const [visit, setVisit] = useState(0);
  const stage = game?.state.mapStage ?? 0;
  const latest = useRef(stage);
  latest.current = stage;
  // The figure walks from where it stood at the last visit.
  useFocusEffect(
    useCallback(() => {
      setSeen(readJson<number>('seen-stage') ?? 0);
      setVisit((v) => v + 1);
      return () => writeJson('seen-stage', latest.current);
    }, []),
  );
  if (!game) return <Skeleton label={t.common.loading} />;
  const [newest, ...older] = chapters;
  const hungry = game.state.comebackPending;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.l, gap: S.l, paddingBottom: 100 }}
    >
      {writing && !newest ? <Notice text={t.journey.writing} icon="sparkles" /> : null}
      {newest ? (
        <Pressable
          accessibilityRole="button"
          testID="newest"
          onPress={() => router.push(`/journey/chapter?id=${newest.id}`)}
          style={{ gap: S.s }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <T v="small" muted>
              {t.journey.week(newest.seasonNumber, newest.weekNumber)}
            </T>
            <SourceLabel source={newest.source} />
          </View>
          <ChapterText {...newest} />
        </Pressable>
      ) : (
        <>
          <ChapterText title={t.onboarding.prologueTitle} body={t.onboarding.prologue} />
          <Notice text={`${t.journey.nextTitle}: ${t.journey.nextText}`} icon="calendar" />
        </>
      )}
      {stage >= 66 ? <Notice text={t.journey.finished} icon="star.fill" /> : null}
      <MapView
        key={visit}
        stage={stage}
        previousStage={seen}
        type={profile?.characterType ?? 'fox'}
        color={profile?.characterColor ?? 'amber'}
        pose={hungry ? 'rest' : stage >= 66 ? 'cheer' : 'idle'}
        height={Math.min(440, height * 0.45)}
        label={`${t.journey.map(stage, 66)} ${t.journey.fog}`}
      />
      <Button
        label={t.journey.recenter}
        kind="plain"
        icon="location"
        onPress={() => setVisit((v) => v + 1)}
      />
      {newest ? (
        <Group title={t.journey.chapters}>
          {older.map((c) => (
            <Row
              key={c.id}
              label={c.title}
              value={t.journey.week(c.seasonNumber, c.weekNumber)}
              chevron
              onPress={() => router.push(`/journey/chapter?id=${c.id}`)}
            />
          ))}
          <Row
            label={t.journey.prologue}
            icon="book"
            chevron
            last
            onPress={() => router.push('/journey/chapter?id=prologue')}
          />
        </Group>
      ) : null}
    </ScrollView>
  );
}
