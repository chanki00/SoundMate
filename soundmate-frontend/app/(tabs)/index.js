// app/index.js  (또는 src/index.js)
// 홈에서 PopUp 동작 테스트

import React, { useMemo, useState } from 'react';
import { SafeAreaView, View, StyleSheet } from 'react-native';
import { Text } from '../../components/Themed';                  // ✅ 경로 확인
import BaseButton from '../../components/BaseButton';            // ✅ 경로 확인
import PopUp from '../../components/PopUp';                      // ✅ 경로 확인

const nowLabel = () => {
  const d = new Date();
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
  const h12 = ((d.getHours() + 11) % 12) + 1;
  const ap = d.getHours() >= 12 ? 'PM' : 'AM';
  const mm = String(d.getMinutes()).padStart(2,'0');
  return `${mon}.${d.getDate()},${d.getFullYear()} ${h12}:${mm} ${ap}`;
};

export default function Index() {
  const [open, setOpen] = useState(false);
  const timeLabel = useMemo(() => nowLabel(), [open]); // 열릴 때마다 현재시간 갱신

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.wrap}>
        <Text style={styles.title}>홈 화면</Text>
        <Text style={styles.desc}>아래 버튼을 눌러 팝업을 테스트하세요.</Text>

        <BaseButton
          title="테스트 팝업 열기"
          variant="primary"
          onPress={() => setOpen(true)}
          style={{ marginTop: 20, width: '100%' }}
          accessibilityLabel="테스트 팝업 열기"
        />
      </View>

      {/* PopUp 테스트 */}
      <PopUp
        visible={open}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          // TODO: "내 소리 확인" 액션 연결 (예: navigation.navigate('MySound'))
          setOpen(false);
        }}
        timeLabel={timeLabel}
        title="찌르기 알림"
        message="특정 세대에서 조용히 해줄 것을 요청했어요 !"
        confirmText="내 소리 확인"
        cancelText="닫기"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  wrap: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  desc: {
    textAlign: 'center',
    fontSize: 14,
    opacity: 0.7,
  },
});
