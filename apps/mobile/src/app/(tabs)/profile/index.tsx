import { BRAND } from '@talewalk/game-art';
import { BADGES } from '@talewalk/shared';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Figure } from '@/components/figure';
import { Button, Card, Group, Icon, Row, Skeleton, T } from '@/components/ui';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

const ICONS: Record<string, string> = {
  first_step: 'figure.walk',
  week_1: 'calendar',
  fortnight: 'calendar.badge.clock',
  month: 'moon.stars.fill',
  comeback: 'arrow.uturn.up',
  halfway: 'flag.fill',
  season_done: 'light.beacon.max.fill',
  early_bird: 'sunrise.fill',
  perfect_day: 'checkmark.seal.fill',
  perfect_7: 'rosette',
  hundred: 'star.circle.fill',
  level_5: 'shield.fill',
};

export default function Profile() {
  const { game, profile, user, t, locale } = useApp();
  if (!game) return <Skeleton label={t.common.loading} />;
  const { state } = game;
  const earned = new Map(game.badges.map((b) => [b.key, b.earnedOn]));
  const date = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(locale === 'da' ? 'da-DK' : 'en-GB', {
      day: 'numeric',
      month: 'long',
    });
  const counts = [0, 1, 2].map((l) => game.heatmap.filter((h) => h.level === l).length);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.l, gap: S.l, paddingBottom: 100 }}
    >
      <View style={{ alignItems: 'center', gap: S.xs }}>
        <Figure
          type={profile?.characterType ?? 'fox'}
          color={profile?.characterColor ?? 'amber'}
          size={120}
        />
        <T v="heading">{profile?.characterName}</T>
        <T muted>{t.today.level(state.level)}</T>
      </View>
      {user?.isGuest ? (
        <Card style={{ backgroundColor: C.warm }}>
          <T v="strong">{t.profile.saveTitle}</T>
          <T v="small">{t.profile.saveText}</T>
          <Button
            label={t.profile.saveTitle}
            onPress={() => router.push('/upgrade')}
            testID="upgrade"
          />
        </Card>
      ) : null}
      <Group footer={t.profile.freezeText}>
        <Row label={t.profile.xp} value={String(state.xp)} icon="sparkle" />
        <Row label={t.profile.best} value={t.profile.days(state.bestStreak)} icon="flame" />
        <Row label={t.profile.freezes} value={String(state.freezes)} icon="snowflake" last />
      </Group>
      <T v="heading" accessibilityRole="header">
        {t.profile.badges}
      </T>
      <View style={st.grid}>
        {BADGES.map((key) => {
          const [title = '', text = ''] = t.badges[key] ?? [];
          const on = earned.get(key);
          const status = on ? t.profile.earned(date(on)) : t.profile.notEarned;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${text}. ${status}`}
              onPress={() => Alert.alert(title, `${text}\n${status}`)}
              style={[st.badge, !on && { opacity: 0.4 }]}
            >
              <Icon name={ICONS[key] ?? 'star'} size={30} color={on ? BRAND.coral : C.muted} />
              <T v="small" maxFontSizeMultiplier={1.5} style={{ textAlign: 'center' }}>
                {title}
              </T>
            </Pressable>
          );
        })}
      </View>
      <T v="heading" accessibilityRole="header">
        {t.profile.season}
      </T>
      <Card>
        <View
          accessible
          accessibilityLabel={t.profile.heat
            .map((l, i) => `${l}: ${t.profile.days(counts[i] ?? 0)}`)
            .join('. ')}
          style={st.heat}
        >
          {game.heatmap.map((h) => (
            <View
              key={h.date}
              style={[
                st.cell,
                {
                  backgroundColor:
                    h.level === 2 ? C.brand : h.level === 1 ? BRAND.seaLight : C.fill,
                  opacity: h.level === 1 ? 0.55 : 1,
                },
              ]}
            />
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s },
  badge: {
    width: '31%',
    minHeight: 96,
    padding: S.s,
    gap: 6,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
  },
  heat: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cell: { width: 18, height: 18, borderRadius: 5 },
});
