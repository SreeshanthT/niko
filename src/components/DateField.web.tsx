import { isDay } from '@/lib/dates';
import type { Day } from '@/lib/types';

/** Browser preview only. */
export function DateField({ value, onChange, max }: { value: Day; onChange: (d: Day) => void; max?: Day }) {
  return <input type="date" aria-label="Date" value={value} max={max} onChange={(e) => isDay(e.target.value) && onChange(e.target.value)} style={{ font: 'inherit', fontSize: 16, padding: 12, borderRadius: 10, border: '1px solid #999', alignSelf: 'flex-start' }} />;
}
