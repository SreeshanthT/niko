import { Switch, View } from 'react-native';
import { useColors } from '@/theme';
import { T } from './ui';

export function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 }}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {!!detail && <T v="small" color={c.soft}>{detail}</T>}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: c.leaf, false: c.track }} thumbColor="#FFFFFF" />
    </View>
  );
}
