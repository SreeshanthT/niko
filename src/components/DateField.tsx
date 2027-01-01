import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { dayLabel, fromDay, toDay } from '@/lib/dates';
import type { Day } from '@/lib/types';
import { useColors, useIsDark } from '@/theme';
import { Button } from './ui';

export function DateField({ value, onChange, max }: { value: Day; onChange: (d: Day) => void; max?: Day }) {
  const c = useColors();
  const dark = useIsDark();
  const maximumDate = max ? fromDay(max) : undefined;
  if (Platform.OS === 'android') {
    return (
      <Button kind="plain" icon="calendar-blank-outline" label={dayLabel(value)} style={{ alignSelf: 'flex-start' }}
        onPress={() => DateTimePickerAndroid.open({ value: fromDay(value), maximumDate, onValueChange: (_e, d) => onChange(toDay(d)) })} />
    );
  }
  return (
    <DateTimePicker value={fromDay(value)} maximumDate={maximumDate} mode="date" display="compact" accentColor={c.action}
      themeVariant={dark ? 'dark' : 'light'} onValueChange={(_e, d) => onChange(toDay(d))} style={{ alignSelf: 'flex-start' }} />
  );
}
