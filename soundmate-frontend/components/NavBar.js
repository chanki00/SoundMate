// components/NavBar.js (전체 붙여넣기 안전본)
import React from 'react';
import { StyleSheet, View, Text as RNText } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Badge, IconButton } from 'react-native-paper';

const COLORS = {
  text: '#242424',
  icon: '#242424',
  border: '#BFBFBF',
  bg: '#FFFFFF',
  primary: '#F77735',
};

export default function NavBar({
  title = '101호',
  onPressBell,
  onPressReport,
  bellCount = 0,
  reportCount = 0,
  showBottomBorder = true,
}) {
  return (
    <View style={[styles.container, showBottomBorder && styles.bottomBorder]}>
      <View style={styles.rightWrap}>
        {/* ✅ 안전핀: Pretendard 강제 */}
        <RNText style={styles.title}>{title}</RNText>

        <NavIcon name="bell-outline" onPress={onPressBell} count={bellCount} accessibilityLabel="알림" />
        <NavIcon name="file-document-outline" onPress={onPressReport} count={reportCount} accessibilityLabel="리포트" />
      </View>
    </View>
  );
}

function NavIcon({ name, onPress, count = 0, accessibilityLabel }) {
  return (
    <View style={styles.iconWrap}>
      <IconButton
        icon={({ size }) => (
          <MaterialCommunityIcons name={name} size={size ?? 22} color={COLORS.icon} />
        )}
        size={26}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        // iconColor={COLORS.icon} // ← 이 줄만으로도 OK (v5)
      />
      {count > 0 && (
        <Badge style={styles.badge} size={16}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    height: 56,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    fontFamily: 'Pretendard',    // ✅ 여기서 강제
    fontWeight: '600',
    color: COLORS.text,          // ✅ #242424
    marginRight: 4,
  },
  iconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: COLORS.primary,
  },
});
