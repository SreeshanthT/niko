import { View } from 'react-native';
import { addMonths, monthName } from '@/lib/dates';
import type { Month } from '@/lib/types';
import { IconButton, T } from './ui';

export function MonthPicker({ month, onChange }: { month: Month; onChange: (m: Month) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 }}>
      <IconButton name="chevron-left" label="Previous month" onPress={() => onChange(addMonths(month, -1))} />
      <T v="head">{monthName(month)}</T>
      <IconButton name="chevron-right" label="Next month" onPress={() => onChange(addMonths(month, 1))} />
    </View>
  );
}
