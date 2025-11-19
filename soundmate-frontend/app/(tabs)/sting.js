// app/(tabs)/sting.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import ListCard from '../../components/ListCard';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import PopUp from '../../components/PopUp'; // ✅ 공용 모달
import { Text } from '../../components/Themed';
import { createWarningSting, getNoiseRanking } from '../../src/api/sting';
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

// 모달 타임 라벨 예: "2025년 11월 10일 오후 1:16"
function toTimeLabel(date = new Date()) {
  return date.toLocaleString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export default function StingScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 420;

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

  // ✅ 모달 상태
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupTitle, setPopupTitle] = useState('찌르기 완료');
  const [popupMsg, setPopupMsg] = useState('');
  const [popupTime, setPopupTime] = useState(toTimeLabel());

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

      const mapped = (resp || []).map(it => ({
        id: `rank-${it.rank}-${it.roomId}`,
        rank: it.rank,
        avg: it.avgDb,
        max: it.maxDb,
        preds: (it.chips || []).map(c => ({ label: c.label, prob: c.percent })),
        // note: it.note,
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

  // 홈에서 진입할 때마다 상태 초기화 및 데이터 새로고침
  useFocusEffect(
    useCallback(() => {
      // 상태 초기화
      setOpenSet(new Set());
      setSelectedIds(new Set());
      setPopupVisible(false);
      setErr('');

      // 데이터 새로고침
      fetchRanking();
    }, [fetchRanking]),
  );

  const toggleCard = id => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenSet(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelect = id => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = rows.length > 0 && rows.every(r => selectedIds.has(r.id));
  const selectedCount = selectedIds.size;
  const selectedRows = useMemo(() => rows.filter(r => selectedIds.has(r.id)), [rows, selectedIds]);

  const toggleSelectAll = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map(r => r.id)));
    }
  };

  const handleSendMultiple = async () => {
    if (selectedRows.length === 0) return;
    if (!roomId) {
      Alert.alert('세대 정보 없음', '세대 정보를 먼저 등록해주세요.');
      return;
    }

    const payload = selectedRows.map(r => ({
      victimRoomId: r.roomId,
      stingerRoomId: roomId,
      avgDb: r.avg ?? 0,
      maxDb: r.max ?? 0,
      noiseType: r.preds?.[0]?.label ?? 'UNKNOWN',
    }));

    try {
      setSending(true);

      // ✅ 병렬 처리: 각 찌르기를 개별 요청으로 동시에 전송
      const promises = payload.map(item => createWarningSting(item));
      const results = await Promise.allSettled(promises);

      // 성공/실패 개수 계산
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const failCount = results.filter(r => r.status === 'rejected').length;

      if (failCount === 0) {
        // 모두 성공
        setPopupTitle('찌르기 완료');
        setPopupMsg(`${successCount}개 방에 알림을 보냈어요.`);
        setPopupTime(toTimeLabel(new Date()));
        setPopupVisible(true);
        setSelectedIds(new Set()); // 선택 해제
      } else if (successCount > 0) {
        // 일부 성공
        setPopupTitle('찌르기 부분 완료');
        setPopupMsg(`${successCount}개 방에 알림을 보냈어요. (${failCount}개 실패)`);
        setPopupTime(toTimeLabel(new Date()));
        setPopupVisible(true);
        setSelectedIds(new Set()); // 선택 해제
      } else {
        // 모두 실패
        const firstError = results.find(r => r.status === 'rejected')?.reason;
        throw firstError || new Error('모든 찌르기 전송이 실패했습니다.');
      }
    } catch (e) {
      // ❗에러도 모달로 보여주기
      setPopupTitle('전송 실패');
      setPopupMsg(e?.message || '찌르기 전송 중 문제가 발생했어요.');
      setPopupTime(toTimeLabel(new Date()));
      setPopupVisible(true);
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
          !isMobile ? (
            <NavBar
              title={navTitle}
              showBottomBorder={false}
              textColor="#242424"
              iconColor="#242424"
              bgColor="transparent"
              myRoomId={roomId ?? undefined}
            />
          ) : null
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
        <Text style={styles.timeText}>
          &nbsp;{fromText} ~ {toText}
        </Text>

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

      {/* 안내 문구 */}
      <View style={styles.infoTextContainer}>
        <Text style={styles.infoText}>
          순위는 측정 거리와 주파수, 데시벨 등을 종합적으로 반영하여 산정되었습니다.
        </Text>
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

      <ScrollView contentContainerStyle={[styles.body, isMobile && styles.bodyMobile]}>
        {rows.map(row => {
          const isOpen = openSet.has(row.id);
          const isSelected = selectedIds.has(row.id);
          const hasChips = Array.isArray(row.preds) && row.preds.length > 0;

          return (
            <ListCard
              key={row.id}
              accentColor={COLORS.primary}
              bgColor="#FFFFFF"
              borderColor={isSelected ? COLORS.primary : COLORS.border}
              style={[styles.cardWrap, isSelected && { borderWidth: 2 }]}
              reduceMobilePadding={true}
            >
              <View style={[styles.cardTop, styles.cardTopReducedPadding]}>
                {/* 좌측: 체크박스 + 순위/평균/최대 */}
                <View style={{ flex: 1 }}>
                  <View style={styles.inline}>
                    {/* ✅ 체크박스는 항상 표시 */}
                    <Pressable
                      onPress={() => toggleSelect(row.id)}
                      hitSlop={8}
                      style={[styles.checkboxContainer, { marginRight: 8 }]}
                    >
                      <MaterialCommunityIcons
                        name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                        size={22}
                        color={isSelected ? COLORS.primary : COLORS.sub}
                      />
                    </Pressable>

                    <View
                      style={[
                        styles.filledPill,
                        { marginRight: 8 },
                        isMobile && styles.filledPillMobile,
                      ]}
                    >
                      <Text style={styles.filledPillText}>순위</Text>
                    </View>
                    <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                      {row.rank}
                    </Text>

                    <View
                      style={[
                        styles.filledPill,
                        { marginLeft: isMobile ? 12 : 28, marginRight: 8 },
                        isMobile && styles.filledPillMobile,
                      ]}
                    >
                      <Text style={styles.filledPillText}>평균</Text>
                    </View>
                    <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                      {row.avg}
                    </Text>
                    <Text style={[styles.mainUnit, isMobile && styles.mainUnitMobile]}>dB</Text>

                    <View
                      style={[
                        styles.filledPill,
                        { marginLeft: isMobile ? 12 : 28, marginRight: 8 },
                        isMobile && styles.filledPillMobile,
                      ]}
                    >
                      <Text style={styles.filledPillText}>최대</Text>
                    </View>
                    <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                      {row.max}
                    </Text>
                    <Text style={[styles.mainUnit, isMobile && styles.mainUnitMobile]}>dB</Text>
                  </View>

                  {/* 펼치면 예상 소음 종류 (없으면 안내 문구) */}
                  {isOpen &&
                    (hasChips ? (
                      <View style={[styles.inline, { marginTop: 10, flexWrap: 'wrap' }]}>
                        <View style={[styles.filledPill, { marginLeft: 16, marginRight: 12 }]}>
                          <Text style={styles.filledPillText}>예상 소음 종류</Text>
                        </View>
                        {row.preds.map((p, i) => (
                          <Text
                            key={i}
                            style={[
                              styles.noiseTypeText,
                              isMobile && styles.noiseTypeTextMobile,
                              i > 0 && { marginLeft: 12 },
                            ]}
                          >
                            {p.label} {p.prob}%
                          </Text>
                        ))}
                      </View>
                    ) : (
                      <View style={{ marginTop: 10 }}>
                        <Text style={{ color: COLORS.sub, fontSize: 14 }}>소음 정보 없음</Text>
                      </View>
                    ))}
                </View>

                {/* 우측: chevron (가장 오른쪽) */}
                {hasChips && (
                  <Pressable
                    onPress={() => toggleCard(row.id)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={isOpen ? '접기' : '펼치기'}
                  >
                    <MaterialCommunityIcons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={24}
                      color={COLORS.sub}
                    />
                  </Pressable>
                )}
              </View>
            </ListCard>
          );
        })}

        {!loading && rows.length === 0 && !err && isRoomRegistered && (
          <View style={[styles.listContainer, { flex: 1 }]}>
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="home-off"
                size={88}
                color="#BFBFBF"
                style={styles.emptyIcon}
              />
              <Text style={styles.emptyText}>표시할 순위가 없습니다.</Text>
            </View>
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
                <MaterialCommunityIcons name="send" size={24} color="#FFFFFF" />
                <Text style={styles.sendBtnText}>찌르기 요청</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* ✅ 성공/에러 공용 모달 */}
      <PopUp
        visible={popupVisible}
        onClose={() => setPopupVisible(false)}
        onConfirm={() => {
          setPopupVisible(false);
          router.push('/home'); // ← 이동 경로 원하는 곳으로 변경 가능
        }}
        timeLabel={popupTime}
        title={popupTitle}
        message={popupMsg}
        confirmText="확인"
        cancelText="닫기"
      />
    </View>
  );
}

/* ============ styles ============ */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },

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
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerBtnText: { color: COLORS.sub, fontSize: 14, marginLeft: 4 },

  infoTextContainer: {
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 2,
    alignItems: 'center',
  },
  infoText: {
    color: COLORS.sub,
    fontSize: 14,
    textAlign: 'flex-start',
  },

  body: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 120, // ✅ 하단 바 커진 만큼 공간 확보
  },
  bodyMobile: {
    paddingHorizontal: 12, // 모바일에서 좌우 여백 줄여서 카드 너비 확대
  },

  cardWrap: {
    width: '100%',
    maxWidth: 880,
    borderRadius: 22,
    marginVertical: 8,
  },

  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTopReducedPadding: {
    marginLeft: -16,
  },
  checkboxContainer: {
    marginLeft: 8,
  },

  inline: { flexDirection: 'row', alignItems: 'center' },

  filledPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  filledPillMobile: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  filledPillText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },

  mainNum: { fontSize: 26, fontWeight: '700', color: COLORS.text },
  mainNumMobile: { fontSize: 18 },
  mainUnit: { fontSize: 18, color: COLORS.text, marginLeft: 2 },
  mainUnitMobile: { fontSize: 12 },
  noiseTypeText: { fontSize: 20, fontWeight: '600', color: COLORS.text },
  noiseTypeTextMobile: { fontSize: 14 },

  typeBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnMobile: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  typeBtnText: { fontSize: 16, color: '#8B8B8B', marginRight: 6 },

  // ✅ 하단 액션바 (크기 키운 버전)
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingVertical: 18,
    minHeight: 88,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
    elevation: 6,
  },
  bottomBarText: { fontSize: 18, color: COLORS.text, fontWeight: '800' },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 14,
    minHeight: 52,
  },
  sendBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  listContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.sub,
  },
});
