import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, TouchableRipple } from 'react-native-paper';

/**
 카드의 외형만 담당 (내부 내용은 children으로 전달)
 */
export default function ShellCard({
  children,
  accentColor = '#FF6600', // 리본 색상
  bgColor = '#FFFFFF', // 배경색
  borderColor = '#FFD6C4', // 테두리색
  compact = false,
  style,
  onPress,
  onLongPress,
}) {
  const Content = (
    <Card
      mode="outlined"
      theme={{ colors: { surface: bgColor } }}
      style={[
        styles.card,
        { backgroundColor: bgColor, borderColor },
        compact && styles.compact,
        style,
      ]}
    >
      {/* 좌측 리본 */}
      <View style={[styles.ribbon, { backgroundColor: accentColor }]} />

      {/* 내부 콘텐츠 */}
      <View style={[styles.body, compact && styles.bodyCompact]}>{children}</View>
    </Card>
  );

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
});
