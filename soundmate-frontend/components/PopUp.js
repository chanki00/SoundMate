// components/PopUp.js
import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  Animated,
  Easing,
} from 'react-native';
import { Text } from './Themed'; // ✅ 경로 맞춰줘
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BaseButton from './BaseButton';

const COLORS = {
  bgDim: 'rgba(0,0,0,0.35)',
  card: '#FFFFFF',
  text: '#242424',
  subText: '#6E6E6E',
  primary: '#F77735',
  border: '#EAEAEA',
  ghostBg: '#F6F6F6',
};

export default function PopUp({
  visible = false,
  onClose = () => {},
  onConfirm = () => {},
  timeLabel = 'Oct.29.2025 1:16 PM',
  title = '찌르기 알림',
  message = '특정 세대에서 조용히 해줄 것을 요청했어요 !',
  confirmText = '내 소리 확인',
  cancelText = '닫기',
  disableBackdropClose = false,
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
          easing: Easing.out(Easing.quad),
        }),
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          damping: 12,
          stiffness: 160,
          mass: 0.6,
        }),
      ]).start();
    } else {
      fade.setValue(0);
      scale.setValue(0.96);
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.wrapper}>
        {/* Backdrop */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={disableBackdropClose ? undefined : onClose}
        >
          <Animated.View style={[styles.dim, { opacity: fade }]} />
        </Pressable>

        {/* Card */}
        <Animated.View style={[styles.card, { transform: [{ scale }], opacity: fade }]}>
          {/* Close (X) */}
          <Pressable
            onPress={onClose}
            accessibilityLabel="닫기"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.closeBtn}
            >
            {/* 아이콘은 터치 비활성화 → 부모 Pressable이 항상 터치 받음 */}
            <MaterialCommunityIcons
                name="close"
                size={22}
                color={COLORS.subText}
                pointerEvents="none"
            />
            </Pressable>

          {/* Time label */}
          {timeLabel ? <Text style={styles.time}>{timeLabel}</Text> : null}

          {/* Icon */}
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="alert" size={28} color="#FFFFFF" />
          </View>

          {/* Title & message */}
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          {/* ✅ 버튼 텍스트 정상 출력 */}
          <View style={styles.actions}>
            {cancelText ? (
              <BaseButton
                variant="secondary"
                bgTone="light"
                onPress={onClose}
                style={{ flex: 1, marginRight: 10 }}
              >
                {cancelText}
              </BaseButton>
            ) : null}

            <BaseButton
              variant="primary"
              onPress={onConfirm}
              style={cancelText ? { flex: 1, marginLeft: 10 } : { flex: 1 }}
            >
              {confirmText}
            </BaseButton>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dim: {
    flex: 1,
    backgroundColor: COLORS.bgDim,
  },
  card: {
    width: '60%',
    backgroundColor: COLORS.card,
    borderRadius: 20,
    paddingTop: 24,
    paddingBottom: 22,
    paddingHorizontal: 22,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  closeBtn: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 40,              // ✅ 터치 타깃 크게
    height: 40,             // ✅ 터치 타깃 크게
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,              // ✅ 카드 내부에서도 항상 위
  },

  time: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.subText,
    marginBottom: 10,
  },
  iconWrap: {
    alignSelf: 'center',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  title: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  message: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.text,
    marginBottom: 18,
  },
  actions: {
    flexDirection: 'row',
    marginTop: 4,
  },
});
