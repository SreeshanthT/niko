import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, T } from '@/components/ui';
import { useColors } from '@/theme';

const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: 'Home', icon: 'treasure-chest-outline' },
  activity: { label: 'Activity', icon: 'format-list-bulleted' },
  plan: { label: 'Plan', icon: 'clipboard-check-outline' },
  wealth: { label: 'Wealth', icon: 'bank-outline' },
};

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const tab = (i: number) => {
    const route = state.routes[i];
    const on = state.index === i;
    return (
      <Pressable key={route.key} style={st.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !e.defaultPrevented) navigateToTab(route.key);
        }}>
        <Icon name={TABS[route.name].icon} color={on ? c.action : c.soft} />
        <T v="small" color={on ? c.action : c.soft} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18 }}>{TABS[route.name].label}</T>
      </Pressable>
    );
  };
  return (
    <View style={[st.bar, { backgroundColor: c.surface, borderColor: c.line, paddingBottom: Math.max(insets.bottom, 8) }]}>
      {tab(0)}{tab(1)}
      <Pressable onPress={() => router.push('/entry')} accessibilityRole="button" accessibilityLabel="Add an entry"
        style={({ pressed }) => [st.add, { backgroundColor: c.action, opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="plus" size={28} color={c.onAction} />
      </Pressable>
      {tab(2)}{tab(3)}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      {Object.keys(TABS).map((name) => <Tabs.Screen key={name} name={name} options={{ title: TABS[name].label }} />)}
    </Tabs>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', minHeight: 46, justifyContent: 'center' },
  add: { width: 56, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 },
});
