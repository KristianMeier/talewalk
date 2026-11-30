import { type SFSymbol, SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import { C, S } from '@/theme';

type Variant = 'title' | 'heading' | 'body' | 'strong' | 'small';

/** Big headings grow less, so a word never breaks in two; body text has no limit. */
const MAX_SCALE: Record<Variant, number | undefined> = {
  title: 1.5,
  heading: 1.8,
  body: undefined,
  strong: undefined,
  small: undefined,
};

/** System font with Dynamic Type. */
export function T({
  v = 'body',
  muted,
  style,
  ...p
}: TextProps & { v?: Variant; muted?: boolean }) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE[v]}
      {...p}
      style={[type[v], { color: muted ? C.muted : C.text }, style]}
    />
  );
}

export function Icon({
  name,
  size = 22,
  color = C.brand,
}: {
  name: string;
  size?: number;
  color?: unknown;
}) {
  return <SymbolView name={name as SFSymbol} size={size} tintColor={color as string} />;
}

export function Button(p: {
  label: string;
  onPress: () => void;
  kind?: 'filled' | 'tinted' | 'plain' | 'danger';
  icon?: string;
  busy?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const kind = p.kind ?? 'filled';
  const off = p.disabled || p.busy;
  const color = kind === 'filled' ? C.onBrand : kind === 'danger' ? C.red : C.brand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      accessibilityState={{ disabled: !!off, busy: !!p.busy }}
      disabled={off}
      onPress={p.onPress}
      testID={p.testID}
      style={({ pressed }) => [
        st.button,
        kind === 'filled' && { backgroundColor: C.brand },
        kind === 'tinted' && { backgroundColor: C.fill },
        (pressed || off) && { opacity: 0.5 },
      ]}
    >
      {p.busy ? <ActivityIndicator color={color as unknown as string} /> : null}
      {p.icon && !p.busy ? <Icon name={p.icon} size={20} color={color} /> : null}
      <Text style={[type.strong, { color, textAlign: 'center', flexShrink: 1 }]}>{p.label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.card, style]}>{children}</View>;
}

/** An inset group with a header and footer, like the iPhone's own Settings. */
export function Group(p: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <View style={{ gap: S.s }}>
      {p.title ? (
        <T v="small" muted accessibilityRole="header" style={st.groupText}>
          {p.title}
        </T>
      ) : null}
      <View style={st.group}>{p.children}</View>
      {p.footer ? (
        <T v="small" muted style={st.groupText}>
          {p.footer}
        </T>
      ) : null}
    </View>
  );
}

export function Row(p: {
  label: string;
  value?: string;
  icon?: string;
  onPress?: () => void;
  selected?: boolean;
  danger?: boolean;
  last?: boolean;
  chevron?: boolean;
  testID?: string;
}) {
  const body = (
    <View style={[st.row, !p.last && st.rowLine]}>
      {p.icon ? <Icon name={p.icon} /> : null}
      <T style={[{ flex: 1 }, p.danger && { color: C.red }]}>{p.label}</T>
      {p.value ? (
        <T muted style={{ flexShrink: 1, textAlign: 'right' }}>
          {p.value}
        </T>
      ) : null}
      {p.selected ? <Icon name="checkmark" size={18} /> : null}
      {p.chevron ? <Icon name="chevron.right" size={14} color={C.muted} /> : null}
    </View>
  );
  if (!p.onPress)
    return (
      <View accessible accessibilityLabel={[p.label, p.value].filter(Boolean).join(', ')}>
        {body}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[p.label, p.value].filter(Boolean).join(', ')}
      accessibilityState={p.selected === undefined ? {} : { selected: p.selected }}
      onPress={p.onPress}
      testID={p.testID}
      style={({ pressed }) => pressed && { backgroundColor: C.fill }}
    >
      {body}
    </Pressable>
  );
}

export function SwitchRow(p: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
  testID?: string;
}) {
  return (
    <View style={[st.row, !p.last && st.rowLine]}>
      <T style={{ flex: 1 }}>{p.label}</T>
      <Switch
        accessibilityLabel={p.label}
        value={p.value}
        onValueChange={p.onChange}
        trackColor={{ true: C.brand as unknown as string }}
        testID={p.testID}
      />
    </View>
  );
}

export function Field({ label, last, ...p }: TextInputProps & { label: string; last?: boolean }) {
  return (
    <View style={[st.field, !last && st.rowLine]}>
      <T v="small" muted>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.muted as unknown as string}
        {...p}
        style={[type.body, { color: C.text, paddingVertical: 4 }]}
      />
    </View>
  );
}

export function Notice({ text, icon = 'info.circle' }: { text: string; icon?: string }) {
  return (
    <View style={st.notice} accessible accessibilityLiveRegion="polite">
      <Icon name={icon} size={20} />
      <T v="small" style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

/** Grey shapes while the first data loads: never a blank screen, never a full-page spinner. */
export function Skeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <View accessible accessibilityLabel={label} style={{ padding: S.l, gap: S.m }}>
      <View style={[st.bone, { height: 140 }]} />
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[st.bone, { height: 56 }]} />
      ))}
    </View>
  );
}

const type = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  heading: { fontSize: 20, fontWeight: '700', lineHeight: 25 },
  body: { fontSize: 17, lineHeight: 22 },
  strong: { fontSize: 17, fontWeight: '600', lineHeight: 22 },
  small: { fontSize: 14, lineHeight: 19 },
});

const st = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: S.l,
    paddingVertical: S.m,
    flexDirection: 'row',
    gap: S.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { backgroundColor: C.card, borderRadius: 18, padding: S.l, gap: S.s },
  group: { backgroundColor: C.card, borderRadius: 14, overflow: 'hidden' },
  groupText: { paddingHorizontal: S.l },
  row: {
    minHeight: 48,
    marginLeft: S.l,
    paddingRight: S.l,
    paddingVertical: S.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.m,
  },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  field: { marginLeft: S.l, paddingRight: S.l, paddingVertical: S.s },
  notice: {
    flexDirection: 'row',
    gap: S.m,
    alignItems: 'center',
    backgroundColor: C.warm,
    borderRadius: 14,
    padding: S.m,
  },
  bone: { borderRadius: 16, backgroundColor: C.fill },
});
