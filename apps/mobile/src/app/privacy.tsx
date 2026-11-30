import { ScrollView } from 'react-native';
import { T } from '@/components/ui';
import { useApp } from '@/state/app';
import { S } from '@/theme';

export default function Privacy() {
  const { t } = useApp();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: S.xl, gap: S.m }}
    >
      <T v="small" muted>
        {t.privacy.updated}
      </T>
      {t.privacy.sections.flatMap(([title, text]) => [
        <T key={title} v="heading" accessibilityRole="header">
          {title}
        </T>,
        <T key={`${title}-text`} selectable>
          {text}
        </T>,
      ])}
    </ScrollView>
  );
}
