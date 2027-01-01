import { useColorScheme } from 'react-native';

/**
 * NiKo looks like a nettur petti, the lacquered Kerala chest used for
 * valuables: dark red lacquer, brass fittings, limewashed wall behind it.
 */
const light = {
  ground: '#F0F2EF', surface: '#FFFFFF', line: '#D9DCD6', ink: '#25141A', soft: '#69595F',
  action: '#6B1E2A', onAction: '#FFFFFF',
  leaf: '#1F6B4F', alert: '#BF3419', brass: '#C08A22', track: '#E3E5E0',
};
const dark: typeof light = {
  ground: '#170D10', surface: '#24171B', line: '#3B2A2F', ink: '#F5EDEC', soft: '#B7A5AA',
  action: '#E2B45C', onAction: '#2A1608',
  leaf: '#7CC9A8', alert: '#FF8C70', brass: '#E2B45C', track: '#3B2A2F',
};
/** The chest keeps its own colours in both themes. */
export const chest = {
  brass: '#D3A03C', top: '#4B121C', bank: '#7A2633', cash: '#E0B250', emergency: '#1D5743', invested: '#5E1A25',
  text: '#FFF6EA', softText: '#E8CDBF', onBrass: '#33180A',
};
export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);
export const useIsDark = () => useColorScheme() === 'dark';

export const font = {
  regular: 'AnekMalayalam_400Regular', medium: 'AnekMalayalam_500Medium',
  semibold: 'AnekMalayalam_600SemiBold', bold: 'AnekMalayalam_700Bold',
};
/** Page margin. Content is never wider than `maxWidth`, for tablets. */
export const page = { margin: 20, maxWidth: 640 };
