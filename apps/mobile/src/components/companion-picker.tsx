import { CHARACTER_COLORS } from '@talewalk/game-art';
import { type Character, CHARACTERS, COLORS, type Color } from '@talewalk/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { Figure } from '@/components/figure';
import { T } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useApp } from '@/state/app';
import { C, S } from '@/theme';

export function CharacterPicker(p: {
  value: Character;
  color: Color;
  onChange: (v: Character) => void;
}) {
  const { t } = useApp();
  return (
    <View style={st.wrap}>
      {CHARACTERS.map((c) => (
        <Pressable
          key={c}
          testID={`character-${c}`}
          accessibilityRole="radio"
          accessibilityLabel={t.characters[c]}
          accessibilityState={{ selected: p.value === c, checked: p.value === c }}
          onPress={() => {
            haptic.selection();
            p.onChange(c);
          }}
          style={[st.tile, p.value === c && st.on]}
        >
          <Figure type={c} color={p.color} pose={p.value === c ? 'cheer' : 'idle'} size={96} />
          <T v="small">{t.characters[c]}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function ColorPicker(p: { value: Color; onChange: (v: Color) => void }) {
  const { t } = useApp();
  return (
    <View style={[st.wrap, { gap: S.m }]}>
      {COLORS.map((c) => (
        <Pressable
          key={c}
          hitSlop={6}
          accessibilityRole="radio"
          accessibilityLabel={t.colors[c]}
          accessibilityState={{ selected: p.value === c, checked: p.value === c }}
          onPress={() => {
            haptic.selection();
            p.onChange(c);
          }}
          style={[st.dot, { backgroundColor: CHARACTER_COLORS[c] }, p.value === c && st.dotOn]}
        />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s, justifyContent: 'center' },
  tile: {
    width: '46%',
    alignItems: 'center',
    padding: S.s,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: C.card,
  },
  on: { borderColor: C.brand },
  dot: { width: 40, height: 40, borderRadius: 20 },
  dotOn: { borderWidth: 4, borderColor: C.text },
});
