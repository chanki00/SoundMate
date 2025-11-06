// components/NotificationSheet.js
import React, { useMemo, useState } from 'react';
import { StyleSheet, View, Pressable, FlatList } from 'react-native';
import { Portal, Modal, Text as PaperText, IconButton, Button } from 'react-native-paper';

const COLORS = {
  primary: '#F77735',
};

export default function NotificationSheet({
  visible,
  onClose,
  notifications = [],
  topOffset = 88,     // 상단 NavBar 높이만큼 내려서 붙이기
  width = 380,        // 패널 너비 (태블릿 320~420 추천)
  initialTab = '전체',
  tabs = ['전체', '찌르기 알림', '내 찌르기', '내 소리'],
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  const filtered = useMemo(() => {
    if (activeTab === '전체') return notifications;
    if (activeTab === '찌르기 알림') return notifications.filter(n => n.type === '찌르기');
    if (activeTab === '내 찌르기') return notifications.filter(n => n.type === '내 찌르기');
    if (activeTab === '내 소리') return notifications.filter(n => n.type === '내 소리');
    return notifications;
  }, [activeTab, notifications]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onClose}
        dismissable
        overlayAccessibilityLabel="알림 패널 배경"
        style={styles.modalRoot}
        contentContainerStyle={[styles.aligner, { paddingTop: topOffset }]}
      >
        <View style={[styles.sheet, { width }]}>
          {/* 헤더 */}
          <View style={styles.header}>
            <PaperText variant="titleMedium" style={{ fontWeight: '700' }}>
              알림 ({notifications.length})
            </PaperText>
            <IconButton icon="close" size={20} onPress={onClose} accessibilityLabel="알림 패널 닫기" />
          </View>

          {/* 탭 */}
          <View style={styles.tabsRow}>
            {tabs.map(tab => {
              const active = activeTab === tab;
              return (
                <Button
                  key={tab}
                  mode={active ? 'contained' : 'text'}
                  onPress={() => setActiveTab(tab)}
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
            data={filtered}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            contentContainerStyle={{ paddingBottom: 8 }}
            renderItem={({ item }) => (
              <Pressable style={styles.itemRow} android_ripple={{ color: '#eee' }}>
                <View style={{ flex: 1 }}>
                  <PaperText style={styles.itemText}>{item.text}</PaperText>
                  <PaperText style={styles.itemSub}>{item.ago}</PaperText>
                </View>
              </Pressable>
            )}
            style={{ flex: 1 }}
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
    backgroundColor: '#FFF',
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: -2, height: 4 },
    elevation: 8,
    borderLeftWidth: 1,
    borderColor: '#eee',
    overflow: 'hidden',
  },
  header: {
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EAEAEA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
