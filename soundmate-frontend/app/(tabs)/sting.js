// app/(tabs)/sting.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { createMultipleStings, getNoiseRanking } from '../../src/api/sting'; // ✅ 추가 import
import useUnitStore from '../../src/store/unitStore';
import { getRoomDisplayLabel } from '../../src/utils/room';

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
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const navTitle = getRoomDisplayLabel(unitInfo);
  const isRoomRegistered = Boolean(roomId);

  // ✅ 항상 보이는 선택 상태
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sending, setSending] = useState(false);

  const computeWindow = useCallback(() => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    return { from: toHHmm(oneHourAgo), to: toHHmm(now) };
  }, []);

  const fetchRanking = useCallback(async () => {
    if (!roomId) {
      setRows([]);
      setErr('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const { from, to } = computeWindow();
      setFromText(from);
      setToText(to);

      const resp = await getNoiseRanking({
        myRoomId: roomId,
        from,
        to,
        topN: 10,
      });

      const mapped = (resp || []).map((it) => ({
        id: `rank-${it.rank}-${it.roomId}`,
        rank: it.rank,
        avg: it.avgDb,
        max: it.maxDb,
        preds: (it.chips || []).map((c) => ({ label: c.label, prob: c.percent })),
        note: it.note,
        roomId: it.roomId,
        score: it.score,
      }));

      setRows(mapped);
      setSelectedIds(new Set()); // 새로고침 시 선택 초기화
    } catch (e) {
      setErr(e?.message || '순위 조회 중 오류가 발생했어요.');
    } finally {
      setLoading(false);
    }
  }, [computeWindow, roomId]);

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

  const toggleSelect = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));
  const selectedCount = selectedIds.size;
  const selectedRows = useMemo(
    () => rows.filter((r) => selectedIds.has(r.id)),
    [rows, selectedIds]
  );

  const toggleSelectAll = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)));
    }
  };

  const handleSendMultiple = async () => {
    if (selectedRows.length === 0) return;
    if (!roomId) {
      Alert.alert('세대 정보 없음', '세대 정보를 먼저 등록해주세요.');
      return;
    }

    const payload = selectedRows.map((r) => ({
      victimRoomId: roomId,
      stingerRoomId: r.roomId,
      avgDb: r.avg ?? 0,
      maxDb: r.max ?? 0,
      noiseType: r.preds?.[0]?.label ?? 'UNKNOWN',
    }));

    try {
      setSending(true);
      await createMultipleStings(payload);
      Alert.alert('완료', `${selectedRows.length}개 방에 찌르기를 보냈습니다.`);
      setSelectedIds(new Set());
    } catch (e) {
      Alert.alert('오류', e?.message || '찌르기 전송 중 문제가 발생했어요.');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.screen}>
      <PageHeader
        title="찌르기"
        subtitle="이웃에게 소음 관련 알림을 보내보세요."
        rightSlot={
          <NavBar
            title={navTitle}
            showBottomBorder={false}
            textColor="#242424"
            iconColor="#242424"
            bgColor="transparent"
            myRoomId={roomId ?? undefined}
          />
        }
      />

      {/* 상단 바: 기준시각 + 새로고침 + 전체 선택 */}
      <View style={styles.centerTime}>
        <MaterialCommunityIcons
          name="clock-time-four-outline"
          size={26}
          color={COLORS.sub}
          style={{ marginRight: 8 }}
        />
        <Text style={styles.timeLabel}>기준 시각</Text>
        <Text style={styles.timeText}>&nbsp;{fromText} ~ {toText}</Text>

        <Pressable onPress={fetchRanking} style={styles.headerBtn} hitSlop={8}>
          <MaterialCommunityIcons name="refresh" size={20} color={COLORS.sub} />
        </Pressable>

        {/* 전체 선택/해제 */}
        <Pressable onPress={toggleSelectAll} style={styles.headerBtn} hitSlop={8}>
          <MaterialCommunityIcons
            name={allSelected ? 'checkbox-multiple-marked' : 'checkbox-multiple-blank-outline'}
            size={20}
            color={allSelected ? COLORS.primary : COLORS.sub}
          />
          <Text style={[styles.headerBtnText, allSelected && { color: COLORS.primary }]}>
            {allSelected ? '전체 해제' : '전체 선택'}
          </Text>
        </Pressable>
      </View>

      {(!isRoomRegistered || loading) && (
        <View style={{ paddingTop: 12 }}>
          {!isRoomRegistered ? (
            <Text style={{ color: COLORS.sub, textAlign: 'center' }}>
              세대 정보가 없습니다. 먼저 세대를 등록해주세요.
            </Text>
          ) : (
            <ActivityIndicator />
          )}
        </View>
      )}
      {!!err && (
        <View style={{ paddingTop: 12 }}>
          <Text style={{ color: 'crimson' }}>{err}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.body}>
        {rows.map((row) => {
          const isOpen = openSet.has(row.id);
          const isSelected = selectedIds.has(row.id);

          return (
            <ListCard
              key={row.id}
              accentColor={COLORS.primary}
              bgColor="#FFFFFF"
              borderColor={isSelected ? COLORS.primary : COLORS.border}
              style={[styles.cardWrap, isSelected && { borderWidth: 2 }]}
            >
              <View style={styles.cardTop}>
                {/* 좌측: 체크박스 + 순위/평균/최대 */}
                <View style={{ flex: 1 }}>
                  <View style={styles.inline}>
                    {/* ✅ 체크박스는 항상 표시 */}
                    <Pressable onPress={() => toggleSelect(row.id)} hitSlop={8} style={{ marginRight: 8 }}>
                      <MaterialCommunityIcons
                        name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                        size={22}
                        color={isSelected ? COLORS.primary : COLORS.sub}
                      />
                    </Pressable>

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

                  {/* 펼치면 칩/노트 */}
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

                {/* 우측: 소음 종류 확인 (카드 접기/펼치기) */}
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

      {!loading && rows.length === 0 && !err && isRoomRegistered && (
          <View style={{ paddingTop: 20 }}>
            <Text style={{ color: COLORS.sub }}>표시할 순위가 없습니다.</Text>
          </View>
        )}
      </ScrollView>

      {/* ✅ 하단 액션바: 1개 이상 선택 시 */}
      {selectedCount > 0 && (
        <View style={styles.bottomBar}>
          <Text style={styles.bottomBarText}>{selectedCount}개 선택됨</Text>

          <Pressable
            style={[styles.sendBtn, sending && { opacity: 0.6 }]}
            onPress={handleSendMultiple}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator />
            ) : (
              <>
                <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
                <Text style={styles.sendBtnText}>한 번에 찌르기</Text>
              </>
            )}
          </Pressable>
        </View>
      )}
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
  headerBtn: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerBtnText: { color: COLORS.sub, fontSize: 14, marginLeft: 4 },

  body: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 80, // 하단 바 공간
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

  // ✅ 하단 액션바
  bottomBar: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomBarText: { fontSize: 16, color: COLORS.text, fontWeight: '700' },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
