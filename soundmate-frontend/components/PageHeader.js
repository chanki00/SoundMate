// components/PageHeader.js  (붙여넣기 안전본)
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Themed';

export default function PageHeader({
  title = '',
  subtitle,
  showBack = true,
  onBack, // 옵션: 특정 동작이 필요하면 전달
  rightSlot = null, // 옵션: <NavBar .../> 같은 우측 영역
  containerStyle, // 옵션: 페이지별로 미세 조정하고 싶을 때
}) {
  const handleBack = () => {
    if (onBack) onBack();
    else router.back();
  };

  const { width } = useWindowDimensions();
  const isSmallScreen = width < 420;
  const isExtraSmallScreen = width < 360;

  return (
    <View
      style={[
        styles.headerContainer,
        isSmallScreen && styles.headerContainerCompact,
        isExtraSmallScreen && styles.headerContainerExtraCompact,
        containerStyle,
      ]}
    >
      <View
        style={[
          styles.headerTop,
          isSmallScreen && styles.headerTopCompact,
          isExtraSmallScreen && styles.headerTopExtraCompact,
        ]}
      >
        {showBack ? (
          <Pressable
            style={[
              styles.backButton,
              isSmallScreen && styles.backButtonCompact,
              isExtraSmallScreen && styles.backButtonExtraCompact,
            ]}
            onPress={handleBack}
            hitSlop={8}
            accessibilityLabel="뒤로 가기"
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={isExtraSmallScreen ? 28 : isSmallScreen ? 32 : 40}
              color="#F77735"
            />
          </Pressable>
        ) : (
          <View style={{ width: 28, height: 28 }} />
        )}

        <View style={styles.headerContent}>
          {!!title && (
            <Text
              style={[
                styles.title,
                isSmallScreen && styles.titleCompact,
                isExtraSmallScreen && styles.titleExtraCompact,
              ]}
            >
              {title}
            </Text>
          )}
          {!!subtitle && (
            <Text
              style={[
                styles.subtitle,
                isSmallScreen && styles.subtitleCompact,
                isExtraSmallScreen && styles.subtitleExtraCompact,
              ]}
            >
              {subtitle}
            </Text>
          )}
        </View>

        <View style={styles.headerRight}>{rightSlot}</View>
      </View>
    </View>
  );
}

// ⚙️ 규격(레지스터 페이지와 완전 동일)
const styles = StyleSheet.create({
  headerContainer: {
    paddingHorizontal: 32,
    paddingTop: 20,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#BFBFBF',
    backgroundColor: '#FFF',
  },
  headerTop: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerTopCompact: {
    marginTop: 12,
    gap: 8,
    alignItems: 'center',
  },
  headerTopExtraCompact: {
    marginTop: 10,
    gap: 6,
  },
  backButton: {
    marginTop: 4,
  },
  backButtonCompact: {
    marginTop: 0,
  },
  backButtonExtraCompact: {
    marginTop: -2,
  },
  headerContent: {
    flex: 1,
    gap: 8,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 35,
    fontWeight: '700',
    color: '#242424',
  },
  headerContainerCompact: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerContainerExtraCompact: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 8,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 28,
  },
  titleExtraCompact: {
    fontSize: 21,
    lineHeight: 24,
  },
  subtitle: {
    fontSize: 18,
    color: '#6B6B6B',
  },
  subtitleCompact: {
    fontSize: 14,
    lineHeight: 18,
  },
  subtitleExtraCompact: {
    fontSize: 13,
    lineHeight: 16,
  },
});
