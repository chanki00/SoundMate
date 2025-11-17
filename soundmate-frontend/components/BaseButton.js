import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from './Themed';

export default function BaseButton({
  children,
  variant = 'primary',
  disabled = false,
  onPress,
  style,
  textStyle,
  width,
  bgTone = 'warm', // ✅ 'warm' = 연주황 배경 / 'light' = 흰색 배경
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        width && { width },
        variant === 'primary'
          ? [
              styles.primary,
              pressed && !disabled && styles.primaryPressed,
              disabled && styles.primaryDisabled,
            ]
          : [
              bgTone === 'warm' ? styles.secondaryWarm : styles.secondaryLight,
              pressed && (bgTone === 'warm'
                ? styles.secondaryWarmPressed
                : styles.secondaryLightPressed),
            ],
        style,
      ]}
    >
      <Text
        style={[
          variant === 'primary'
            ? styles.primaryText
            : bgTone === 'warm'
            ? styles.secondaryWarmText
            : styles.secondaryLightText,
          { textAlign: 'center' },
          textStyle,
        ]}
        numberOfLines={1}
      >
        {children}
      </Text>
    </Pressable>
  );
}

const TOKENS = {
  primary: '#F77735',
  primaryPressed: '#C9652A',
  disabledBg: '#BFBFBF',

  // warm tone (연주황 배경)
  secondaryBgWarm: '#FCF5EF',
  secondaryPressedWarm: '#FCF5EF',
  brownText: '#A36A43',
  brownBorder: '#A36A43',
  brownBorderPressed: '#8E5F33',

  // light tone (흰 배경)
  secondaryBgLight: '#FCF5EF',
//   secondaryPressedLight: '#C9652A',
  grayText: '#A36A43',

  white: '#FFFFFF',
};

const styles = StyleSheet.create({
  base: {
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /** ---------- Primary ---------- **/
  primary: { backgroundColor: TOKENS.primary },
  primaryPressed: { backgroundColor: TOKENS.primaryPressed },
  primaryDisabled: { backgroundColor: TOKENS.disabledBg },
  primaryText: { color: TOKENS.white, fontSize: 16, fontWeight: '600' },

  /** ---------- Secondary (연주황 배경일 때) ---------- **/
  secondaryWarm: {
    backgroundColor: TOKENS.secondaryBgWarm,
    borderWidth: 1.5,
    borderColor: TOKENS.brownBorder,
  },
  secondaryWarmPressed: {
    backgroundColor: TOKENS.secondaryPressedWarm,
    borderColor: TOKENS.brownBorderPressed,
  },
  secondaryWarmText: {
    color: TOKENS.brownText,
    fontSize: 16,
    fontWeight: '500',
  },

  /** ---------- Secondary (흰 배경일 때) ---------- **/
  secondaryLight: {
    backgroundColor: TOKENS.secondaryBgLight,
  },
  secondaryLightPressed: {
    backgroundColor: TOKENS.secondaryPressedLight,
  },
  secondaryLightText: {
    color: TOKENS.grayText,
    fontSize: 16,
    fontWeight: '500',
  },
});
