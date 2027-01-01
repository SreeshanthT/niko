import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Treasury } from '@/lib/calc';
import { useMoney } from '@/store';
import { chest } from '@/theme';
import { T } from './ui';

/**
 * Everything you own as the compartments of one chest. Bigger compartments hold
 * more, within limits that keep every label readable. Together they always add
 * up to what you own, so the emergency fund is never counted twice.
 */
export function Chest({ t }: { t: Treasury }) {
  const { money, compact } = useMoney();
  const share = (a: number, b: number, low: number) => (a + b > 0 ? Math.min(1 - low, Math.max(low, a / (a + b))) : 0.5);
  const upper = share(t.bank + t.cash, t.emergency + t.invested, 0.42);
  return (
    <View style={{ backgroundColor: chest.brass, padding: 2, gap: 2, borderRadius: 14 }}>
      <View style={{ backgroundColor: chest.top, borderTopLeftRadius: 12, borderTopRightRadius: 12, padding: 18, paddingBottom: 16 }}>
        <T color={chest.softText}>{t.owed > 0 ? 'Your net worth' : 'You have'}</T>
        <T v="display" color={chest.text} adjustsFontSizeToFit numberOfLines={1}>{money(t.net)}</T>
        <T v="small" color={chest.softText}>
          {t.owed > 0 ? `${money(t.owed)} owed is already taken off` : 'Across all your accounts and investments'}
        </T>
      </View>
      <View style={{ height: 204, gap: 2 }}>
        <Pair weight={upper} split={share(t.bank, t.cash, 0.36)}>
          <Cell label="In banks" value={compact(t.bank)} bg={chest.bank} to="/wealth" />
          <Cell label="Cash in hand" value={compact(t.cash)} bg={chest.cash} fg={chest.onBrass} to="/wealth" />
        </Pair>
        <Pair weight={1 - upper} split={share(t.emergency, t.invested, 0.4)}>
          <Cell label="Emergency fund" value={t.emergency ? compact(t.emergency) : 'Not started'} bg={chest.emergency} corner="left" to="/emergency" />
          <Cell label="Invested" value={t.invested ? compact(t.invested) : 'Nothing yet'} bg={chest.invested} corner="right" to="/wealth" />
        </Pair>
      </View>
      {/* The lock plate. */}
      <View style={{ pointerEvents: 'none', position: 'absolute', alignSelf: 'center', bottom: 206 - 17, width: 34, height: 34, borderRadius: 17, backgroundColor: chest.brass, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: chest.top }} />
        <View style={{ width: 4, height: 9, marginTop: -3, backgroundColor: chest.top, borderRadius: 1 }} />
      </View>
    </View>
  );
}

function Pair({ weight, split, children }: { weight: number; split: number; children: [React.ReactNode, React.ReactNode] }) {
  return (
    <View style={{ flex: weight, flexDirection: 'row', gap: 2 }}>
      <View style={{ flex: split }}>{children[0]}</View>
      <View style={{ flex: 1 - split }}>{children[1]}</View>
    </View>
  );
}

function Cell({ label, value, bg, fg = chest.text, corner, to }: {
  label: string; value: string; bg: string; fg?: string; corner?: 'left' | 'right'; to: Href;
}) {
  return (
    <Pressable onPress={() => router.navigate(to)} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`}
      style={({ pressed }) => ({
        flex: 1, backgroundColor: bg, paddingHorizontal: 16, paddingBottom: 10, justifyContent: 'flex-end', opacity: pressed ? 0.85 : 1,
        borderBottomLeftRadius: corner === 'left' ? 12 : 0, borderBottomRightRadius: corner === 'right' ? 12 : 0,
      })}>
      <T v="small" color={fg} numberOfLines={1}>{label}</T>
      <T v="head" color={fg} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
    </Pressable>
  );
}
