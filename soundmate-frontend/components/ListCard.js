import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Card, TouchableRipple } from 'react-native-paper';

/**
 * 카드의 외형만 담당 (내부 내용은 children으로 전달)
 * LayoutAnimation 시 borderWidth 변경 문제 방지 → borderWidth 1 고정
 */
export default function ListCard({
  children,
  accentColor = '#FF6600', // 리본 색상
  bgColor = '#FFFFFF', // 배경색
  borderColor = '#FFD6C4', // 테두리 색상
  compact = false,
  style,
  onPress,
  onLongPress,
  reduceMobilePadding = false, // 모바일에서 패딩 줄이기
}) {
  const { width } = useWindowDimensions();
  const isMobile = width < 420;
  const shouldReducePadding = reduceMobilePadding && isMobile;

  const Content = (
    <Card
      mode="outlined"
      theme={{ colors: { surface: bgColor } }}
      style={[
        styles.card,
        {
          backgroundColor: bgColor,
          borderColor, // ✅ 색상만 바꾸기
        },
        compact && styles.compact,
        style,
      ]}
      collapsable={false} // ✅ Android에서 사라짐 방지
    >
      {/* 좌측 리본 */}
      <View style={[styles.ribbon, { backgroundColor: accentColor }]} />

      {/* 내부 콘텐츠 */}
      <View style={[
        styles.body,
        compact && styles.bodyCompact,
        shouldReducePadding && styles.bodyMobileReduced,
      ]}>{children}</View>
    </Card>
  );

  // 터치 가능한 카드
  if (onPress || onLongPress) {
    return (
      <TouchableRipple onPress={onPress} onLongPress={onLongPress} borderless>
        <View>{Content}</View>
      </TouchableRipple>
    );
  }

  return Content;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    overflow: 'hidden',
    marginVertical: 8,
    elevation: 0,
    borderWidth: 1, // ✅ 고정 (LayoutAnimation 충돌 방지)
  },
  compact: {
    marginVertical: 6,
  },
  ribbon: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 8,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  body: {
    paddingHorizontal: 32,
    paddingVertical: 14,
  },
  bodyCompact: {
    paddingVertical: 10,
  },
  bodyMobileReduced: {
    paddingHorizontal: 16,
  },
});
