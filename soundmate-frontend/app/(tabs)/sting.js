// app/(tabs)/sting.js
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ListCard from '../../components/ListCard';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const COLORS = {
  text: '#1A1A1A',
  sub: '#8B8B8B',
  primary: '#F77735',
  border: '#EAEAEA',
  chipOutline: '#E48E57',
  btnBg: '#F2F2F2',
  bg: '#FFFDFB',
};

const DATA = [
  {
    id: 'row-1',
    time: '16:38',
    avg: 63,
    max: 88,
    preds: [
      { label: '가구 이동', prob: 95 },
      { label: '골프 퍼팅', prob: 3 },
      { label: '드럼 세탁기', prob: 2 },
    ],
  },
  {
    id: 'row-2',
    time: '16:12',
    avg: 67,
    max: 92,
    preds: [
      { label: '맨발 보행', prob: 72 },
      { label: '의자 끌림', prob: 18 },
      { label: '문 닫힘', prob: 10 },
    ],
  },
];

export default function StingScreen() {
  // ✅ 여러 개 동시에 펼칠 수 있도록 Set으로 관리
  const [openSet, setOpenSet] = useState(new Set());

  const toggleTypeBox = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);  // 누르면 닫힘
      else next.add(id);                  // 누르면 열림 (다른 열린 카드들 유지)
      return next;
    });
  };

  return (
    <View style={styles.screen}>
      <PageHeader
        title="찌르기"
        subtitle="이웃에게 소음 관련 알림을 보내보세요."
        rightSlot={
          <NavBar
            title="101호"
            showBottomBorder={false}
            textColor="#242424"
            iconColor="#242424"
            bgColor="transparent"
          />
        }
      />

      {/* 기준 시각 */}
      <View style={styles.centerTime}>
        <MaterialCommunityIcons
          name="clock-time-four-outline"
          size={26}
          color={COLORS.sub}
          style={{ marginRight: 8 }}
        />
        <Text style={styles.timeLabel}>기준 시각</Text>
        <Text style={styles.timeText}>&nbsp;15:00 ~ 16:00</Text>
      </View>

      {/* 본문 */}
      <View style={styles.body}>
        {DATA.map((row) => {
          const isOpen = openSet.has(row.id);
          return (
            <ListCard
              key={row.id}
              accentColor={COLORS.primary}
              bgColor="#FFFFFF"
              borderColor={COLORS.border}
              style={styles.cardWrap}
            >
              <View style={styles.cardTop}>
                {/* 좌측: 시간/평균/최대 + (조건부) 예측칩 */}
                <View style={{ flex: 1 }}>
                  <View style={styles.inline}>
                    <View style={[styles.filledPill, { marginRight: 8 }]}>
                      <Text style={styles.filledPillText}>시간</Text>
                    </View>
                    <Text style={styles.mainNum}>{row.time}</Text>

                    <View style={[styles.filledPill, { marginLeft: 18, marginRight: 8 }]}>
                      <Text style={styles.filledPillText}>평균</Text>
                    </View>
                    <Text style={styles.mainNum}>{row.avg}</Text>
                    <Text style={styles.mainUnit}>dB</Text>

                    <View style={[styles.filledPill, { marginLeft: 18, marginRight: 8 }]}>
                      <Text style={styles.filledPillText}>최대</Text>
                    </View>
                    <Text style={styles.mainNum}>{row.max}</Text>
                    <Text style={styles.mainUnit}>dB</Text>
                  </View>

                  {isOpen && (
                    <View style={[styles.inline, { marginTop: 10, flexWrap: 'wrap' }]}>
                      {row.preds.map((p, i) => (
                        <View key={i} style={[styles.outlinedChip, i > 0 && { marginLeft: 8 }]}>
                          <Text style={styles.outlinedChipText}>
                            {p.label} {p.prob}%
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {/* 우측: 소음 종류 확인 (항상 상단 고정) */}
                <Pressable
                  style={styles.typeBtn}
                  onPress={() => toggleTypeBox(row.id)}
                  hitSlop={8}
                >
                  <Text style={styles.typeBtnText}>소음 종류 확인</Text>
                  <MaterialCommunityIcons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={22}
                    color={COLORS.sub}
                  />
                </Pressable>
              </View>
            </ListCard>
          );
        })}
      </View>
    </View>
  );
}

/* ============ styles ============ */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },

  centerTime: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    marginBottom: 8,
  },
  timeLabel: {
    color: COLORS.sub,
    fontSize: 18,
    fontWeight: '600',
    marginRight: 4,
  },
  timeText: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
  },

  body: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
  },

  cardWrap: {
    width: '100%',
    maxWidth: 880,
    borderRadius: 22,
    marginVertical: 8,
  },

  // 버튼 위치 고정(상단 정렬)
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  inline: { flexDirection: 'row', alignItems: 'center' },

  filledPill: {
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filledPillText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },

  mainNum: { fontSize: 26, fontWeight: '700', color: COLORS.text },
  mainUnit: { fontSize: 18, color: COLORS.text, marginLeft: 2 },

  outlinedChip: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.chipOutline,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  outlinedChipText: { fontSize: 14, color: COLORS.chipOutline, fontWeight: '600' },

  typeBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.btnBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnText: { fontSize: 14, color: COLORS.text, marginRight: 6 },
});
