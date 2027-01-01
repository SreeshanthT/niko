import {
  AnekMalayalam_400Regular, AnekMalayalam_500Medium, AnekMalayalam_600SemiBold, AnekMalayalam_700Bold, useFonts,
} from '@expo-google-fonts/anek-malayalam';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Lock } from '@/components/Lock';
import { Button, T } from '@/components/ui';
import { confirm } from '@/lib/dialogs';
import { useStore } from '@/store';
import { useColors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function Root() {
  const c = useColors();
  const [fontsLoaded, fontError] = useFonts({ AnekMalayalam_400Regular, AnekMalayalam_500Medium, AnekMalayalam_600SemiBold, AnekMalayalam_700Bold });
  const { status, error, keyLost, start, startOver } = useStore();
  const ready = (fontsLoaded || !!fontError) && status !== 'loading';
  useEffect(() => { start(); }, [start]);
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;

  if (status === 'failed') {
    return (
      <View style={{ flex: 1, backgroundColor: c.ground, justifyContent: 'center', padding: 28, gap: 12 }}>
        <T v="title">NiKo could not open your data</T>
        <T color={c.soft}>{error}</T>
        {keyLost ? <Button label="Erase and start again" onPress={async () => { if (await confirm('Erase the unreadable data?', 'This cannot be undone. Restore your last backup afterwards, from Settings.', 'Erase')) await startOver(); }} />
          : <Button label="Try again" onPress={start} />}
      </View>
    );
  }
  const modal = { presentation: 'modal' } as const;
  return (
    <Lock>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="entry" options={modal} />
        <Stack.Screen name="account-form" options={modal} />
        <Stack.Screen name="investment-form" options={modal} />
        <Stack.Screen name="category-form" options={modal} />
        <Stack.Screen name="budget" options={modal} />
        <Stack.Screen name="emergency" options={modal} />
        <Stack.Screen name="plan-form" options={modal} />
        <Stack.Screen name="item-form" options={modal} />
        <Stack.Screen name="backup" options={modal} />
      </Stack>
    </Lock>
  );
}
