// @ts-check
import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple, useTheme /*, Icon */ } from 'react-native-paper';

/**
 * @typedef {{ label: string; value: string; icon?: string }} ToggleOption
 */

/**
 * Material3 톤의 pill형 세그먼트 토글
 * - options: [{label, value, icon?}]  // icon은 paper 아이콘 이름(선택)
 * - value: 현재 선택 값
 * - onValueChange: 선택 변경 핸들러
 */
export default function TogglePillGroup({
  options = [],
  value,
  onValueChange,
  size = 'md', // 'sm' | 'md' | 'lg'
  fullWidth = true, // true면 균등 너비
  disabled = false,
  style,
  activeColor = '#FFFFFF',
  activeTextColor = '#F77735',
  inactiveColor = '#FFFFFF',
  inactiveBackgroundColor = 'transparent',
  containerColor = '#EBEAE9',
  elevationWhenActive = 1, // 선택시 살짝 높이감
  customPaddingVertical, // 커스텀 세로 패딩 (선택사항)
  customFontSize, // 커스텀 폰트 크기 (선택사항)
}) {
  const theme = useTheme();

  const tokens = React.useMemo(() => {
    switch (size) {
      case 'sm':
        return { padV: 8, padH: 12, font: 13, gap: 6, radius: 999 };
      case 'lg':
        return { padV: 12, padH: 18, font: 16, gap: 8, radius: 999 };
      default:
        return { padV: 10, padH: 16, font: 14, gap: 8, radius: 999 };
    }
  }, [size]);
  
  const finalPadV = customPaddingVertical !== undefined ? customPaddingVertical : tokens.padV;

  const ACTIVE_BG = activeColor ?? theme.colors.primary;
  const ACTIVE_FG = activeTextColor;
  const INACTIVE_BG = inactiveBackgroundColor;
  const INACTIVE_FG = inactiveColor ?? theme.colors.onSurfaceVariant;
  const CONTAINER_BG = containerColor ?? withAlpha(theme.colors.surfaceVariant, 0.35);

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: CONTAINER_BG, borderRadius: tokens.radius, padding: 4 },
        style,
      ]}
      accessibilityRole="tablist"
    >
      {options.map(opt => {
        const isActive = value === opt.value;
        return (
          <TouchableRipple
            key={opt.value}
            disabled={disabled}
            onPress={() => onValueChange(opt.value)}
            rippleColor="rgba(0,0,0,0.08)"
              style={[
              styles.button,
              {
                borderRadius: tokens.radius,
                backgroundColor: isActive ? ACTIVE_BG : INACTIVE_BG,
                flex: fullWidth ? 1 : undefined,
                paddingVertical: finalPadV,
                paddingHorizontal: tokens.padH,
                elevation: isActive ? elevationWhenActive : 0,
              },
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive, disabled }}
          >
            <View style={[styles.row, { gap: tokens.gap }]}>
              {/* 아이콘 쓰고 싶으면 주석 해제 + options에 icon 넣기
              {opt.icon ? (
                <Icon source={opt.icon} size={tokens.font + 2} color={isActive ? ACTIVE_FG : INACTIVE_FG} />
              ) : null} */}
              <Text
                style={[
                  styles.label,
                  {
                    color: isActive ? ACTIVE_FG : INACTIVE_FG,
                    fontSize: customFontSize !== undefined ? customFontSize : tokens.font,
                    fontWeight: isActive ? '600' : '500',
                  },
                ]}
              >
                {opt.label}
              </Text>
            </View>
          </TouchableRipple>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'stretch',
    // 완전 둥근 pill을 위해 overflow는 부모가 아니라 버튼에 맡깁니다.
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    letterSpacing: 0.2,
  },
});

/** 컬러에 투명도 적용 */
function withAlpha(color, alpha = 0.3) {
  if (!color) return `rgba(0,0,0,${alpha})`;
  if (color.startsWith('rgba')) return color;
  if (color.startsWith('rgb(')) return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
  let c = color.replace('#', '');
  if (c.length === 3)
    c = c
      .split('')
      .map(x => x + x)
      .join('');
  const n = parseInt(c, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
