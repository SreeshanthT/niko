import * as Auth from 'expo-local-authentication';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { setting } from '@/lib/calc';
import { useStore } from '@/store';
import { chest } from '@/theme';
import { Button, T } from './ui';

/** Time away before NiKo asks again, so switching to a bank app and back is painless. */
const GRACE_MS = 30_000;
export const canLock = async () => Platform.OS !== 'web' && (await Auth.getEnrolledLevelAsync()) !== Auth.SecurityLevel.NONE;
export const unlock = async (reason: string) => (await Auth.authenticateAsync({ promptMessage: reason })).success;

/** On iOS, forms open as sheets above the app's own views, so the cover needs its own window. */
const Cover = Platform.OS === 'ios' ? FullWindowOverlay : Fragment;

export function Lock({ children }: { children: ReactNode }) {
  const enabled = useStore((s) => setting(s.data, 'lock') === '1');
  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);

  const ask = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      // If the phone's own lock was removed there is nothing to check against.
      if (!(await canLock()) || (await unlock('Unlock NiKo'))) setLocked(false);
    } finally { asking.current = false; }
  }, []);

  useEffect(() => {
    if (!locked) return;
    Keyboard.dismiss(); // typing must not reach a form under the cover
    ask();
  }, [locked, ask]);
  useEffect(() => {
    // Android takes the app switcher picture before the cover can be drawn.
    if (Platform.OS !== 'android') return;
    (enabled ? preventScreenCaptureAsync('lock') : allowScreenCaptureAsync('lock')).catch(() => undefined);
  }, [enabled]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setCovered(enabled && state !== 'active'); // hides balances in the app switcher
      if (state === 'background') leftAt.current ??= Date.now();
      if (state === 'active') {
        const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
        if (enabled && (away > GRACE_MS || away < 0)) setLocked(true); // negative: the clock was turned back
        leftAt.current = null;
      }
    });
    return () => sub.remove();
  }, [enabled]);

  const hidden = enabled && (locked || covered);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {hidden && (
        <Cover>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: chest.top, alignItems: 'center', justifyContent: 'center', gap: 20, zIndex: 10 }]}>
          <T v="display" color={chest.text}>NiKo</T>
          {locked && <Button label="Unlock" onPress={ask} style={{ backgroundColor: chest.bank }} />}
        </View>
        </Cover>
      )}
    </View>
  );
}
