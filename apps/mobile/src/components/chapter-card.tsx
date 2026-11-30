import type { Chapter } from '@talewalk/shared';
import { View } from 'react-native';
import { Card, Icon, T } from '@/components/ui';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

export function SourceLabel({ source }: { source: Chapter['source'] }) {
  const { t } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <Icon name={source === 'ai' ? 'sparkles' : 'book'} size={16} />
      <T v="small" muted>
        {source === 'ai' ? t.journey.byAi : t.journey.template}
      </T>
    </View>
  );
}

export function ChapterText(p: { title: string; body: string; cliffhanger?: string }) {
  return (
    <Card style={{ backgroundColor: C.warm, gap: S.m }}>
      <T v="title" accessibilityRole="header" style={{ fontFamily: 'Georgia' }}>
        {p.title}
      </T>
      {p.body
        .split(/\n+/)
        .filter(Boolean)
        .map((x, i) => (
          <T key={i} style={{ fontSize: 18, lineHeight: 27, fontFamily: 'Georgia' }}>
            {x}
          </T>
        ))}
      {p.cliffhanger ? (
        <T style={{ fontSize: 18, lineHeight: 27, fontFamily: 'Georgia-Italic' }}>
          {p.cliffhanger}
        </T>
      ) : null}
    </Card>
  );
}
