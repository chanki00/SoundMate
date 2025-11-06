// components/PageHeader.js  (붙여넣기 안전본)
import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text } from './Themed';

export default function PageHeader({
  title = '',
  subtitle,
  showBack = true,
  onBack,                 // 옵션: 특정 동작이 필요하면 전달
  rightSlot = null,       // 옵션: <NavBar .../> 같은 우측 영역
  containerStyle,         // 옵션: 페이지별로 미세 조정하고 싶을 때
}) {
  const handleBack = () => {
    if (onBack) onBack();
    else router.back();
  };

  return (
    <View style={[styles.headerContainer, containerStyle]}>
      <View style={styles.headerTop}>
        {showBack ? (
          <Pressable style={styles.backButton} onPress={handleBack} hitSlop={8} accessibilityLabel="뒤로 가기">
            <MaterialCommunityIcons name="chevron-left" size={40} color="#F77735" />
          </Pressable>
        ) : (
          <View style={{ width: 28, height: 28 }} />
        )}

        <View style={styles.headerContent}>
          {!!title && <Text style={styles.title}>{title}</Text>}
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>

        <View style={styles.headerRight}>
          {rightSlot}
        </View>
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
  backButton: {
    marginTop: 4,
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
  subtitle: {
    fontSize: 18,
    color: '#6B6B6B',
  },
});
