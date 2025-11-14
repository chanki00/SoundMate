// components/NotificationSheet.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  ActivityIndicator,
  Text as RNText,
} from 'react-native';
import { Button, IconButton, Modal, Text as PaperText, Portal, Chip } from 'react-native-paper';
import { getAlarmList, markAlarmsAsRead } from '../src/api/alarm';

const COLORS = {
  primary: '#F77735',
  primaryDim: 'rgba(247,119,53,0.1)',
  text: '#1A1A1A',
  sub: '#7A7A7A',
  divider: '#ECECEC',
  bg: '#FFFFFF',
  unreadDot: '#F77735',
};

const { width: SCREEN_W } = Dimensions.get('window');

export default function NotificationSheet({
  visible,
  onClose,
  myRoomId,
  topOffset = 88,
  widthRatio = 0.5,
  minWidth = 320,
  maxWidth = 560,
  gutter = 20,
  initialTab = '전체',
  tabs = ['전체', '찌르기 알림', '내 찌르기', '내 소리'],
}) {
  const [isFlushing, setIsFlushing] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [items, setItems] = useState([]);

  // 페이지네이션: page + size + hasNext
  const [pageInfo, setPageInfo] = useState({
    page: 0,
    size: 20,
    hasNext: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sheetWidth = Math.min(Math.max(Math.round(SCREEN_W * widthRatio), minWidth), maxWidth);
  const unreadCount = useMemo(() => items.filter(i => i.unread).length, [items]);

  /**
   * 알림 리스트 조회
   * - activeTab 그대로 API로 넘김 (카테고리 분류는 alarm.js 내부에서 처리)
   * - reset: true → page 0부터 다시
   * - reset: false → 다음 페이지
   */
  const load = useCallback(
    async ({ reset } = { reset: false }) => {
      if (!myRoomId) return;
      if (loading) return;

      setLoading(true);
      setError(null);

      const nextPage = reset ? 0 : pageInfo.page + 1;

      try {
        // 🚨 여기서 tab은 '전체', '찌르기 알림' 같은 라벨 그대로 넘김
        const res = await getAlarmList(activeTab, myRoomId, {
          page: nextPage,
          size: pageInfo.size,
        });

        const newItems = res.items || [];
        const size = pageInfo.size;

        if (reset) {
          setItems(newItems);
        } else {
          // 더보기인데 실제 데이터가 없으면 그냥 종료
          if (newItems.length === 0) {
            setPageInfo(prev => ({ ...prev, hasNext: false }));
            return;
          }
          setItems(prev => [...prev, ...newItems]);
        }

        // 서버에서 hasNext 내려주면 우선 사용
        let hasNext;
        if (typeof res.hasNext === 'boolean') {
          hasNext = res.hasNext;
        } else {
          // 아니면 "이번에 size만큼 꽉 채워서 왔는지"로 판별
          hasNext = newItems.length === size;
        }

        setPageInfo({
          page: nextPage,
          size,
          hasNext,
        });
      } catch (e) {
        console.warn('[getAlarmList] error', e);
        setError('알림을 불러오는 중 문제가 발생했어요.');
      } finally {
        setLoading(false);
      }
    },
    [activeTab, myRoomId, pageInfo.page, pageInfo.size, loading]
  );

  // 열릴 때 + activeTab 변경 시마다 해당 탭 기준으로 새로 로딩
  useEffect(() => {
    if (visible) {
      load({ reset: true });
    }
  }, [visible, activeTab, load]);

  /**
   * 닫을 때 읽지 않은 알림 일괄 읽음 처리
   */
  const flushUnreadOnClose = useCallback(async () => {
    if (isFlushing || myRoomId == null) return;
    setIsFlushing(true);
    try {
      // 전체 기준으로 한 번만 크게 조회
      const { items: allItems = [] } = await getAlarmList('전체', myRoomId, {
        page: 0,
        size: 200,
      });
      const unreadIds = allItems.filter(it => it.unread).map(it => Number(it.id));
      if (unreadIds.length > 0) {
        await markAlarmsAsRead({ myRoomId, alarmIds: unreadIds });
      }
      // 현재 리스트에도 반영
      setItems(prev => prev.map(it => (it.unread ? { ...it, unread: false, read: true } : it)));
    } catch (e) {
      console.warn('[flushUnreadOnClose] failed', e);
    } finally {
      setIsFlushing(false);
    }
  }, [myRoomId, isFlushing]);

  const handleClose = useCallback(async () => {
    await flushUnreadOnClose();
    onClose?.();
  }, [flushUnreadOnClose, onClose]);

  const onEndReached = () => {
    if (!loading && pageInfo.hasNext) {
      load({ reset: false });
    }
  };

  const EmptyState = () => (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyBadge}>
        <PaperText style={styles.emptyBadgeText}>알림 비움</PaperText>
      </View>
      <PaperText style={styles.emptyTitle}>새 알림이 없어요</PaperText>
      <PaperText style={styles.emptySub}>소음이 감지되거나 ‘찌르기’가 오면 여기에 모여요.</PaperText>
    </View>
  );

  const Footer = () => {
    if (items.length === 0) return <View style={{ height: 8 }} />;

    if (loading)
      return (
        <View style={{ paddingVertical: 16 }}>
          <ActivityIndicator />
        </View>
      );

    if (pageInfo.hasNext)
      return (
        <View style={{ paddingVertical: 8 }}>
          <Button
            mode="outlined"
            onPress={() => load({ reset: false })}
            style={styles.moreBtn}
            labelStyle={{ fontWeight: '600' }}
          >
            더 보기
          </Button>
        </View>
      );

    return (
      <View style={{ paddingVertical: 8, alignItems: 'center' }}>
        <PaperText style={{ fontSize: 11, color: '#9E9E9E' }}>마지막 알림입니다</PaperText>
      </View>
    );
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleClose}
        dismissable
        overlayAccessibilityLabel="알림 패널 배경"
        style={styles.modalRoot}
        contentContainerStyle={[styles.aligner, { paddingTop: topOffset, paddingRight: gutter }]}
      >
        <View style={[styles.sheet, { width: sheetWidth }]}>
          {/* 헤더: 알림 (N) */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.headerDot} />
              <PaperText variant="titleMedium" style={styles.headerTitle}>
                알림 ({unreadCount})
              </PaperText>
            </View>
            <IconButton
              icon="close"
              size={20}
              onPress={handleClose}
              accessibilityLabel="알림 패널 닫기"
              style={styles.closeBtn}
            />
          </View>

          {/* 탭 */}
          <View style={styles.tabsWrap}>
            <View style={styles.tabsPill}>
              {tabs.map(tab => {
                const active = activeTab === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => {
                      setActiveTab(tab);                               // 탭 라벨 그대로 상태 저장
                      setItems([]);                                    // 리스트 비우고
                      setPageInfo({ page: 0, size: 20, hasNext: true }); // 페이지 정보 리셋
                      setError(null);
                    }}
                    style={({ pressed }) => [
                      styles.tabChip,
                      active ? styles.tabChipActive : styles.tabChipInactive,
                      pressed && styles.tabChipPressed,
                    ]}
                    android_ripple={{ color: '#EDEDED', borderless: false }}
                  >
                    <RNText
                      style={active ? styles.tabChipLabelActive : styles.tabChipLabel}
                      numberOfLines={1}
                      allowFontScaling
                      includeFontPadding={false}
                    >
                      {tab}
                    </RNText>

                    {tab === '전체' && unreadCount > 0 && (
                      <View
                        style={active ? styles.tabUnreadBadgeOnActive : styles.tabUnreadBadge}
                      >
                        <RNText
                          style={
                            active ? styles.tabUnreadTextOnActive : styles.tabUnreadText
                          }
                          includeFontPadding={false}
                        >
                          {unreadCount}
                        </RNText>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 에러 배너 */}
          {error && (
            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              <PaperText style={{ color: '#D32F2F', fontSize: 12 }}>{error}</PaperText>
            </View>
          )}

          {/* 리스트 */}
          <FlatList
            data={items}
            keyExtractor={item => String(item.id)}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            contentContainerStyle={{ paddingBottom: 8 }}
            renderItem={({ item }) => {
              const unread = !!item.unread;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.itemRow,
                    unread && styles.itemRowUnread,
                    pressed && styles.itemRowPressed,
                  ]}
                  android_ripple={{ color: '#EFEFEF' }}
                >
                  <View style={styles.itemLeft}>
                    <View
                      style={[
                        styles.indicator,
                        unread ? styles.indicatorActive : styles.indicatorDim,
                      ]}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <PaperText numberOfLines={2} style={styles.itemText}>
                      {item.text}
                    </PaperText>
                    <View style={styles.itemMeta}>
                      <Chip compact style={styles.metaChip} textStyle={styles.metaChipText}>
                        {item.type}
                      </Chip>
                      <PaperText style={styles.itemSub} numberOfLines={1}>
                        {item.ago}
                      </PaperText>
                    </View>
                  </View>
                </Pressable>
              );
            }}
            style={{ flex: 1 }}
            ListEmptyComponent={!loading ? <EmptyState /> : null}
            ListFooterComponent={<Footer />}
            onEndReachedThreshold={0.25}
            onEndReached={onEndReached}
            // ❌ 당겨서 새로고침(refreshing) 아예 제거 → 로딩 스피너 꼬임 방지
            extraData={activeTab}
          />
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  aligner: {
    width: '100%',
    height: '100%',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  sheet: {
    height: '85%',
    backgroundColor: COLORS.bg,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EDEDED',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },

  /** Header */
  header: {
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  headerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  headerTitle: { fontWeight: '800', letterSpacing: 0.2, color: COLORS.text },
  closeBtn: { margin: 0 },

  /** Tabs */
  tabsWrap: { paddingHorizontal: 14, paddingVertical: 12 },
  tabsPill: {
    backgroundColor: '#F7F7F7',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EDEDED',
    padding: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  tabChip: {
    flex: 1,
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  tabChipActive: { backgroundColor: COLORS.primary },
  tabChipInactive: { backgroundColor: 'transparent' },
  tabChipPressed: { transform: [{ scale: 0.997 }] },
  tabChipLabel: {
    fontSize: 13,
    lineHeight: 16,
    color: '#666',
    fontWeight: '600',
    textAlignVertical: 'center',
  },
  tabChipLabelActive: {
    fontSize: 13,
    lineHeight: 16,
    color: '#fff',
    fontWeight: '800',
    textAlignVertical: 'center',
  },
  tabUnreadBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 9,
    backgroundColor: '#ECECEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabUnreadBadgeOnActive: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 9,
    backgroundColor: '#ffffff33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabUnreadText: { color: '#444', fontSize: 11, fontWeight: '700' },
  tabUnreadTextOnActive: { color: '#fff', fontSize: 11, fontWeight: '700' },

  /** List item */
  itemRow: {
    minHeight: 74,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  itemRowUnread: { backgroundColor: '#FFFAF6' },
  itemRowPressed: { transform: [{ scale: 0.996 }] },
  itemLeft: { paddingTop: 4 },
  indicator: { width: 8, height: 8, borderRadius: 4 },
  indicatorActive: { backgroundColor: COLORS.unreadDot },
  indicatorDim: { backgroundColor: '#D8D8D8' },
  itemText: { fontSize: 14.5, color: COLORS.text, marginBottom: 6, lineHeight: 20 },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaChip: {
    backgroundColor: '#F4F4F5',
    borderRadius: 8,
    height: 30,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  metaChipText: {
    fontSize: 10,
    lineHeight: 13,
    color: '#555',
    fontWeight: '700',
    marginHorizontal: 6,
  },
  itemSub: { fontSize: 12, lineHeight: 15, color: COLORS.sub },

  separator: { height: 1, backgroundColor: COLORS.divider },

  /** Empty */
  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 36, gap: 8 },
  emptyBadge: { backgroundColor: '#F3F3F5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  emptyBadgeText: { fontSize: 12, color: '#6E6E73', fontWeight: '700' },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  emptySub: { fontSize: 13, color: COLORS.sub },

  /** Footer */
  moreBtn: { alignSelf: 'center', borderRadius: 10, borderColor: '#E5E5E7' },
});
