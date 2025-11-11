// components/NotificationSheet.js
import React, { useCallback, useEffect, useState } from 'react';
import { Dimensions, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button, IconButton, Modal, Text as PaperText, Portal } from 'react-native-paper';
import { getAlarmList, markAlarmsAsRead } from '../src/api/alarm';
// 필요하면 dayjs를 써도 됨

const COLORS = {
  primary: '#F77735',
  divider: '#EAEAEA',
};

const { width: SCREEN_W } = Dimensions.get('window');

export default function NotificationSheet({
  visible,
  onClose,
  myRoomId,
  topOffset = 88,         // 상단 NavBar 높이만큼 내려서 붙이기
  /** ✅ 새 옵션들 */
  widthRatio = 0.5,       // 화면 너비의 비율(기본 50%) — 홈 화면 “절반” 느낌
  minWidth = 320,         // 너무 좁아지지 않게
  maxWidth = 560,         // 태블릿에서 과도하게 커지지 않게
  gutter = 20,            // 오른쪽 벽에서 떨어뜨리는 여백
  initialTab = '전체',
  tabs = ['전체', '찌르기 알림', '내 찌르기', '내 소리'],
}) {
  const [isFlushing, setIsFlushing] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [items, setItems] = useState([]);
  const [pageInfo, setPageInfo] = useState({ page: 0, size: 20, lastId: null, hasNext: false });
  const [loading, setLoading] = useState(false);
  
  const sheetWidth = Math.min(
    Math.max(Math.round(SCREEN_W * widthRatio), minWidth),
    maxWidth
  );


    const load = useCallback(async ({ reset } = { reset: false }) => {
    if (!myRoomId) return;
    setLoading(true);
    try {
      const { items: newItems, page, size, hasNext, lastId } =
        await getAlarmList(activeTab, myRoomId, reset
          ? { page: 0, size: 20 }
          : { page: pageInfo.page, size: pageInfo.size, lastId: pageInfo.lastId });

      if (reset) {
        setItems(newItems);
      } else {
        setItems(prev => [...prev, ...newItems]);
      }
      setPageInfo({ page, size, hasNext, lastId });
    } finally {
      setLoading(false);
    }
  }, [activeTab, myRoomId, pageInfo.page, pageInfo.size, pageInfo.lastId]);

  // 열릴 때 & 탭 변경 시 초기 로드
  useEffect(() => {
    if (visible) load({ reset: true });
  }, [visible, activeTab, load]);

  // ✅ 닫기 직전에 "전체" 기준으로 미읽음 ID 모아서 벌크 읽음 처리
  const flushUnreadOnClose = useCallback(async () => {
    if (isFlushing || myRoomId == null) return;
    setIsFlushing(true);
    try {
      // 전체 탭 1페이지 크게 가져와서(필요시 size 조절) unread만 ID 추출
      const { items: allItems } = await getAlarmList('전체', myRoomId, { page: 0, size: 200 });
      const unreadIds = allItems.filter(it => it.unread).map(it => Number(it.id));
      if (unreadIds.length > 0) {
        await markAlarmsAsRead({ myRoomId, alarmIds: unreadIds });
      }
      // 화면에도 즉시 반영(옵티미스틱)
      setItems(prev => prev.map(it => it.unread ? { ...it, unread: false, read: true } : it));
    } catch (e) {
      console.warn('[flushUnreadOnClose] failed', e);
    } finally {
      setIsFlushing(false);
    }
  }, [myRoomId, isFlushing]);

  // 모달 닫기 핸들러: 먼저 flush → 그 다음 onClose()
  const handleClose = useCallback(async () => {
    await flushUnreadOnClose();
    onClose?.();
  }, [flushUnreadOnClose, onClose]);

  const onEndReached = () => {
    if (!loading && pageInfo.hasNext) {
      load({ reset: false });
    }
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleClose}
        dismissable
        overlayAccessibilityLabel="알림 패널 배경"
        /** 오른쪽 정렬 + 오른쪽 벽에서 gutter만큼 띄우기 */
        style={styles.modalRoot}
        contentContainerStyle={[
          styles.aligner,
          { paddingTop: topOffset, paddingRight: gutter },
        ]}
      >
        <View style={[styles.sheet, { width: sheetWidth }]}>
          {/* 헤더 */}
          <View style={styles.header}>
            <PaperText variant="titleMedium" style={styles.headerTitle}>
              알림 ({items.filter(i => i.unread).length})
            </PaperText>
            <IconButton icon="close" size={20} onPress={handleClose} accessibilityLabel="알림 패널 닫기" />          </View>

          {/* 탭 */}
          <View style={styles.tabsRow}>
            {tabs.map(tab => {
              const active = activeTab === tab;
              return (
                <Button
                  key={tab}
                  mode={active ? 'contained' : 'text'}
                  // onPress={() => setActiveTab(tab)}
                  onPress={() => {
                    setActiveTab(tab);
                    // 탭 바꾸면 즉시 초기화
                    setItems([]);
                    setPageInfo({ page: 0, size: 20, lastId: null, hasNext: false });
                  }}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                  labelStyle={active ? styles.tabLabelActive : styles.tabLabel}
                  compact
                >
                  {tab}
                </Button>
              );
            })}
          </View>

          {/* 리스트 */}
          <FlatList
            // data={filtered}
            // keyExtractor={(item) => item.id}
            data={items}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            contentContainerStyle={{ paddingBottom: 8 }}
            renderItem={({ item }) => (
              <Pressable style={styles.itemRow} android_ripple={{ color: '#eee' }}>
                <View style={{ flex: 1 }}>
                  <PaperText style={styles.itemText}>
                    {item.text}
                  </PaperText>
                  <PaperText style={styles.itemSub}>
                    {item.type} · {item.ago}
                  </PaperText>
                </View>
              </Pressable>
            )}
            style={{ flex: 1 }}
            onEndReachedThreshold={0.25}
            onEndReached={onEndReached}
            refreshing={loading}
            onRefresh={() => load({ reset: true })}
          />
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    justifyContent: 'flex-start',
    alignItems: 'flex-end', // ↗ 오른쪽으로 정렬
  },
  aligner: {
    width: '100%',
    height: '100%',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  sheet: {
    height: '85%',
    backgroundColor: '#FFF',
    borderRadius: 16,               // ✅ 사각형(모서리 16) 전체
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: -2, height: 4 },
    elevation: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#eee',
    overflow: 'hidden',
  },
  header: {
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontWeight: '700' },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center', 
  },
  tabBtn: { borderRadius: 10 },
  tabBtnActive: { backgroundColor: COLORS.primary },
  tabLabel: { fontSize: 13, color: '#666' },
  tabLabelActive: { fontSize: 13, color: '#fff', fontWeight: '700' },
  itemRow: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  itemText: { fontSize: 14, color: '#2A2A2A', marginBottom: 4 },
  itemSub: { fontSize: 12, color: '#9E9E9E' },
  separator: { height: 1, backgroundColor: '#F1F1F1' },
});
