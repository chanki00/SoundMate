// app/(tabs)/sting.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import ListCard from '../../components/ListCard';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import { getNoiseRanking } from '../../src/api/sting'; // <-- 경로 확인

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

// ⛳️ 실제 컨텍스트에서 가져오도록 교체하세요.
const MY_ROOM_ID = 2;

function toHHmm(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function StingScreen() {
  const [openSet, setOpenSet] = useState(new Set());
  const [rows, setRows] = useState([]);
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const computeWindow = useCallback(() => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    return { from: toHHmm(oneHourAgo), to: toHHmm(now) };
  }, []);

  const fetchRanking = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const { from, to } = computeWindow();
      setFromText(from);
      setToText(to);

      const resp = await getNoiseRanking({
        myRoomId: MY_ROOM_ID,
        from,
        to,
        topN: 10,
      });

      // API 응답 → 화면 데이터로 매핑
      const mapped = (resp || []).map((it) => ({
        id: `rank-${it.rank}-${it.roomId}`,
        rank: it.rank,
        avg: it.avgDb,
        max: it.maxDb,
        preds: (it.chips || []).map((c) => ({ label: c.label, prob: c.percent })),
        note: it.note,
        roomId: it.roomId,
      }));

      setRows(mapped);
    } catch (e) {
      setErr(e?.message || '순위 조회 중 오류가 발생했어요.');
    } finally {
      setLoading(false);
    }
  }, [computeWindow]);

  useEffect(() => {
    fetchRanking();
  }, [fetchRanking]);

  const toggleTypeBox = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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
        <Text style={styles.timeText}>&nbsp;{fromText} ~ {toText}</Text>

        <Pressable onPress={fetchRanking} style={styles.refreshBtn} hitSlop={8}>
          <MaterialCommunityIcons name="refresh" size={20} color={COLORS.sub} />
        </Pressable>
      </View>

      {/* 로딩/에러 */}
      {loading && (
        <View style={{ paddingTop: 12 }}>
          <ActivityIndicator />
        </View>
      )}
      {!!err && (
        <View style={{ paddingTop: 12 }}>
          <Text style={{ color: 'crimson' }}>{err}</Text>
        </View>
      )}

      {/* 본문 */}
      <ScrollView contentContainerStyle={styles.body}>
        {rows.map((row) => {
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
                {/* 좌측: 순위/평균/최대 + (펼치면) 예측칩 */}
                <View style={{ flex: 1 }}>
                  <View style={styles.inline}>
                    <View style={[styles.filledPill, { marginRight: 8 }]}>
                      <Text style={styles.filledPillText}>순위</Text>
                    </View>
                    <Text style={styles.mainNum}>{row.rank}</Text>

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

                  {isOpen && !!row.note && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={{ color: COLORS.sub, fontSize: 14 }}>{row.note}</Text>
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

        {!loading && rows.length === 0 && !err && (
          <View style={{ paddingTop: 20 }}>
            <Text style={{ color: COLORS.sub }}>표시할 순위가 없습니다.</Text>
          </View>
        )}
      </ScrollView>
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
  refreshBtn: {
    marginLeft: 8,
    padding: 6,
    borderRadius: 8,
  },

  body: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 16,
  },

  cardWrap: {
    width: '100%',
    maxWidth: 880,
    borderRadius: 22,
    marginVertical: 8,
  },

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
