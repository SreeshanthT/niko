import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextProps, type TextInputInstance, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CURRENCIES } from '@/lib/money';
import { useMoney } from '@/store';
import { font, page, useColors } from '@/theme';

const TYPE = {
  display: { fontFamily: font.bold, fontSize: 36, lineHeight: 46, letterSpacing: -0.5 },
  title: { fontFamily: font.bold, fontSize: 24, lineHeight: 32 },
  head: { fontFamily: font.semibold, fontSize: 18, lineHeight: 26 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>;

export function T({ v = 'body', color, style, ...rest }: TextProps & { v?: keyof typeof TYPE; color?: string }) {
  const c = useColors();
  return <Text {...rest} style={[TYPE[v], { color: color ?? c.ink, fontVariant: ['tabular-nums'] }, style]} />;
}

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const c = useColors();
  const safe = (name in MaterialCommunityIcons.glyphMap ? name : 'tag-outline') as IconName;
  // Decorative: the text beside it, or the button's label, says what it means.
  return <MaterialCommunityIcons name={safe} size={size} color={color ?? c.ink} aria-hidden accessible={false} importantForAccessibility="no" />;
}

export function IconButton({ name, label, onPress, color }: { name: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [s.iconButton, pressed && s.pressed]}>
      <Icon name={name} size={24} color={color} />
    </Pressable>
  );
}

/** A scrolling page. `header` stays put; `tab` leaves room for the tab bar. */
export function Page({ header, children, tab }: { header?: ReactNode; children: ReactNode; tab?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.ground }} behavior={tab ? undefined : 'padding'}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        contentContainerStyle={[s.page, { paddingBottom: (tab ? 32 : 40) + (tab ? 0 : insets.bottom) }]}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function TabHeader({ title, children }: { title: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.tabHeader, { paddingTop: insets.top + 10 }]}>
      <T v="title" accessibilityRole="header" style={{ flex: 1, paddingVertical: 6 }}>{title}</T>
      {children}
    </View>
  );
}

/** Top bar for pushed pages and forms. */
export function Bar({ title, modal, action }: { title: string; modal?: boolean; action?: ReactNode }) {
  const insets = useSafeAreaInsets();
  // iOS sheets start below the status bar already.
  const top = modal && Platform.OS === 'ios' ? 14 : insets.top + 8;
  return (
    <View style={[s.bar, { paddingTop: top }]}>
      <IconButton name={modal ? 'close' : 'arrow-left'} label={modal ? 'Close' : 'Back'} onPress={goBack} />
      <T v="head" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, paddingVertical: 11 }}>{title}</T>
      {action}
    </View>
  );
}
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function Button({ label, onPress, kind = 'primary', icon, disabled, style, labelColor }: {
  labelColor?: string; label: string; onPress: () => unknown; kind?: 'primary' | 'plain' | 'danger'; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const color = labelColor ?? (kind === 'primary' ? c.onAction : kind === 'danger' ? c.alert : c.ink);
  const press = async () => {
    if (busy) return; // a double tap must not save twice
    setBusy(true);
    try { await onPress(); } finally { setBusy(false); }
  };
  return (
    <Pressable onPress={press} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled, busy }}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' ? { backgroundColor: c.action } : kind === 'plain' ? { borderColor: c.line, borderWidth: 1, backgroundColor: c.surface } : null,
        pressed && s.pressed, disabled && { opacity: 0.4 }, style,
      ]}>
      {icon && <Icon name={icon} size={20} color={color} />}
      <T v="strong" color={color}>{label}</T>
    </Pressable>
  );
}

export function Section({ title, action, children }: { title?: string; action?: { label: string; onPress: () => void }; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ marginTop: 30 }}>
      {title && (
        <View style={s.sectionHead}>
          <T v="head" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
          {action && (
            <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={10}>
              <T v="strong" color={c.action}>{action.label}</T>
            </Pressable>
          )}
        </View>
      )}
      {children}
    </View>
  );
}

/** A ledger line: what it is on the left, how much on the right. */
export function Row({ icon, title, detail, amount, amountDetail, amountColor, onPress, last, children }: {
  icon?: string; title: string; detail?: string; amount?: string; amountDetail?: string; amountColor?: string;
  onPress?: () => void; last?: boolean; children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [s.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }, pressed && s.pressed]}>
      {icon && <View style={{ width: 28 }}><Icon name={icon} color={c.soft} /></View>}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T v="body" numberOfLines={2}>{title}</T>
            {!!detail && <T v="small" color={c.soft} numberOfLines={2}>{detail}</T>}
          </View>
          {amount !== undefined && (
            <View style={{ alignItems: 'flex-end' }}>
              <T v="strong" color={amountColor}>{amount}</T>
              {!!amountDetail && <T v="small" color={c.soft}>{amountDetail}</T>}
            </View>
          )}
        </View>
        {children}
      </View>
    </Pressable>
  );
}

export function Meter({ part, whole, color, height = 6 }: { part: number; whole: number; color?: string; height?: number }) {
  const c = useColors();
  const ratio = whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0;
  return (
    <View style={{ height, backgroundColor: c.track, borderRadius: height / 2, overflow: 'hidden', marginTop: 8 }}>
      <View style={{ width: `${ratio * 100}%`, height, backgroundColor: color ?? (part > whole ? c.alert : c.leaf) }} />
    </View>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: { label: string; onPress: () => void } }) {
  const c = useColors();
  return (
    <View style={{ paddingVertical: 12, gap: 4, alignItems: 'flex-start' }}>
      <T v="strong">{title}</T>
      <T color={c.soft}>{text}</T>
      {action && <Button label={action.label} onPress={action.onPress} style={{ marginTop: 12 }} />}
    </View>
  );
}

export function Segmented<V extends string>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={[s.segmented, { backgroundColor: c.track }]}>
      {options.map(([v, label]) => (
        <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="tab" accessibilityState={{ selected: v === value }}
          style={[s.segment, v === value && { backgroundColor: c.surface }]}>
          <T v={v === value ? 'strong' : 'body'} color={v === value ? c.ink : c.soft} numberOfLines={1} style={{ fontSize: 15 }}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ marginTop: 22 }}>
      <T v="strong" style={{ marginBottom: 6 }}>{label}</T>
      {children}
      {!!(error || hint) && <T v="small" color={error ? c.alert : c.soft} style={{ marginTop: 6 }}>{error || hint}</T>}
    </View>
  );
}

export function Input({ style, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const c = useColors();
  return (
    <TextInput placeholderTextColor={c.soft} selectionColor={c.brass} {...rest}
      style={[TYPE.body, s.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }, style]} />
  );
}

export function MoneyInput({ value, onChange, big, label, placeholder = '0', autoFocus }: {
  value: string; onChange: (v: string) => void; big?: boolean; label: string; placeholder?: string; autoFocus?: boolean;
}) {
  const c = useColors();
  const { currency } = useMoney();
  const size = big ? TYPE.display : TYPE.body;
  return (
    <View style={[s.money, { borderColor: c.line, backgroundColor: c.surface }, big && { paddingHorizontal: 16 }]}>
      <Text style={[size, { color: c.soft }]}>{CURRENCIES[currency].symbol}</Text>
      <TextInput value={value} onChangeText={onChange} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={label}
        placeholder={placeholder} placeholderTextColor={c.soft} selectionColor={c.brass} autoFocus={autoFocus} maxLength={16}
        style={[size, { color: c.ink, flex: 1, minWidth: 0, paddingVertical: big ? 10 : 12, fontVariant: ['tabular-nums'] }]} />
    </View>
  );
}

export function Chips<V extends string>({ options, value, onChange }: {
  options: { id: V; label: string; icon?: string }[]; value: V | null; onChange: (v: V) => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={[s.chip, { borderColor: on ? c.action : c.line, backgroundColor: on ? c.action : c.surface }]}>
            {o.icon && <Icon name={o.icon} size={18} color={on ? c.onAction : c.soft} />}
            <T v="body" color={on ? c.onAction : c.ink} style={{ fontSize: 15 }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: page.margin, width: '100%', maxWidth: page.maxWidth, alignSelf: 'center' },
  tabHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: page.margin, paddingBottom: 10, width: '100%', maxWidth: page.maxWidth, alignSelf: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: page.margin, paddingBottom: 8, width: '100%', maxWidth: page.maxWidth, alignSelf: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  button: { minHeight: 48, paddingHorizontal: 18, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, minHeight: 52 },
  segmented: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segment: { flex: 1, minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50 },
  money: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, minHeight: 50 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 22, paddingHorizontal: 14, minHeight: 42 },
});
