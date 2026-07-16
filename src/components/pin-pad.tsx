import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

type PinPadProps = {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (pin: string) => void;
  error?: boolean;
};

export function PinPad({ value, onChange, onComplete, error }: PinPadProps) {
  const theme = useTheme();

  function handleDigit(digit: string) {
    if (value.length >= 4) return;
    const next = value + digit;
    onChange(next);
    if (next.length === 4) onComplete?.(next);
  }

  function handleDelete() {
    if (value.length === 0) return;
    onChange(value.slice(0, -1));
  }

  return (
    <View style={styles.container}>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.dot,
              value[i]
                ? { backgroundColor: error ? '#D93025' : theme.text }
                : { borderWidth: 2, borderColor: error ? '#F3A9A2' : theme.backgroundElement },
            ]}
          />
        ))}
      </View>

      <View style={styles.grid}>
        {DIGITS.map((digit) => (
          <Pressable
            key={digit}
            onPress={() => handleDigit(digit)}
            style={({ pressed }) => [
              styles.key,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.keyPressed,
            ]}>
            <ThemedText style={styles.keyLabel}>{digit}</ThemedText>
          </Pressable>
        ))}
        <Pressable
          onPress={handleDelete}
          style={({ pressed }) => [
            styles.key,
            { backgroundColor: theme.backgroundElement },
            pressed && styles.keyPressed,
          ]}>
          <SymbolView
            name={{ ios: 'delete.left', android: 'backspace', web: 'backspace' }}
            tintColor={theme.textSecondary}
            size={20}
          />
        </Pressable>
        <Pressable
          onPress={() => handleDigit('0')}
          style={({ pressed }) => [
            styles.key,
            { backgroundColor: theme.backgroundElement },
            pressed && styles.keyPressed,
          ]}>
          <ThemedText style={styles.keyLabel}>0</ThemedText>
        </Pressable>
        <View style={styles.key} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.five,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 3 * 64 + 2 * Spacing.two,
    gap: Spacing.two,
  },
  key: {
    width: 64,
    height: 56,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    opacity: 0.6,
  },
  keyLabel: {
    fontSize: 20,
    fontWeight: '600',
  },
});
