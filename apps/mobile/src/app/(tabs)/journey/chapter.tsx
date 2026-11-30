import { REPORT_REASONS } from '@talewalk/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActionSheetIOS, Alert, Linking, Pressable, ScrollView } from 'react-native';
import { ChapterText, SourceLabel } from '@/components/chapter-card';
import { Button, Icon, T } from '@/components/ui';
import { errorText, useApp } from '@/state/app';
import { S } from '@/theme';

export default function ChapterScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { chapters, t, removeChapter } = useApp();
  const c = chapters.find((x) => x.id === id);
  if (!c) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: S.l, gap: S.l }}
      >
        <ChapterText title={t.onboarding.prologueTitle} body={t.onboarding.prologue} />
        <SourceLabel source="template" />
      </ScrollView>
    );
  }
  const remove = async (reason?: string) => {
    try {
      await removeChapter(c.id, reason);
      router.back();
      if (reason) Alert.alert(t.journey.reported, t.common.contact);
    } catch (err) {
      Alert.alert(errorText(err, t));
    }
  };
  const hide = () =>
    Alert.alert(t.journey.hide, t.journey.hideConfirm, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.journey.hide, style: 'destructive', onPress: () => void remove() },
    ]);
  const report = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: t.journey.reportTitle,
        options: [...REPORT_REASONS.map((r) => t.journey.reasons[r]), t.common.cancel],
        cancelButtonIndex: REPORT_REASONS.length,
      },
      (i) => {
        const reason = REPORT_REASONS[i];
        if (reason) void remove(reason);
      },
    );
  const menu = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [t.journey.report, t.journey.hide, t.common.cancel],
        cancelButtonIndex: 2,
        destructiveButtonIndex: 1,
      },
      (i) => (i === 0 ? report() : i === 1 ? hide() : undefined),
    );
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.l, gap: S.l, paddingBottom: 100 }}
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.journey.more}
              hitSlop={12}
              onPress={menu}
              testID="more"
            >
              <Icon name="ellipsis.circle" size={24} />
            </Pressable>
          ),
        }}
      />
      <T v="small" muted>
        {t.journey.week(c.seasonNumber, c.weekNumber)}
      </T>
      <ChapterText {...c} />
      <SourceLabel source={c.source} />
      <Button label={t.journey.report} kind="plain" icon="flag" onPress={report} testID="report" />
      <Button
        label={t.common.contact}
        kind="plain"
        icon="envelope"
        onPress={() => void Linking.openURL(`mailto:${t.common.contact}`).catch(() => undefined)}
      />
    </ScrollView>
  );
}
