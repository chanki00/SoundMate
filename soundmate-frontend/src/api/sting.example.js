// src/api/sting.example.js
/**
 * sting.js API 사용 예시
 * 
 * 이 파일은 팀원들을 위한 참고용 예시 코드입니다.
 * 실제 프로젝트에서는 이 파일을 사용하지 않고, 각 컴포넌트에서 직접 import하여 사용하세요.
 */

import {
  createWarningSting,
  createMultipleStings,
  getNoiseRanking,
} from './sting';

// ============================================
// 1. 경고 스팅 생성 (단건)
// ============================================
export const exampleCreateWarningSting = async () => {
  try {
    const result = await createWarningSting({
      victimRoomId: 101, // 피해자 방 ID
      stingerRoomId: 202, // 찌르는 사람 방 ID
      avgDb: 50, // 평균 데시벨
      maxDb: 60, // 최대 데시벨
      noiseType: 'LOUD_MUSIC', // 소음 유형
    });

    console.log('경고 스팅 생성 성공:', result);
    // 응답 예시:
    // {
    //   managerReportId: 123,
    //   stingId: 456,
    //   managerId: 1,
    //   victimRoomId: 101,
    //   victimRoomLabel: "101호",
    //   stingerRoomId: 202,
    //   noiseType: "LOUD_MUSIC",
    //   avgDb: 50,
    //   maxDb: 60,
    //   status: "WARNING",
    //   createdAt: "2025-11-06T13:47:38.698Z"
    // }
  } catch (error) {
    console.error('경고 스팅 생성 실패:', error);
  }
};

// ============================================
// 2. 여러 소음 근원지 찌르기 (다건)
// ============================================
export const exampleCreateMultipleStings = async () => {
  try {
    const stings = [
      {
        victimRoomId: 101, // 피해자 방 ID
        stingerRoomId: 202, // 찌르는 사람 방 ID
        avgDb: 50, // 평균 데시벨
        maxDb: 60, // 최대 데시벨
        noiseType: 'LOUD_MUSIC', // 소음 유형
      },
      {
        victimRoomId: 101,
        stingerRoomId: 303,
        avgDb: 45,
        maxDb: 55,
        noiseType: 'CONSTRUCTION',
      },
      {
        victimRoomId: 101,
        stingerRoomId: 404,
        avgDb: 55,
        maxDb: 65,
        noiseType: 'INSTRUMENT',
      },
    ];

    const results = await createMultipleStings(stings);

    console.log('여러 찌르기 생성 성공:', results);
    // 응답 예시:
    // [
    //   {
    //     id: 1,
    //     victimRoomId: 101,
    //     victimRoomLabel: "101호",
    //     stingerRoomId: 202,
    //     stingerRoomLabel: "202호",
    //     avgDb: 50,
    //     maxDb: 60,
    //     noiseType: "LOUD_MUSIC",
    //     status: "ACTIVE",
    //     createdAt: "2025-11-06T13:47:38.703Z"
    //   },
    //   ...
    // ]
  } catch (error) {
    console.error('여러 찌르기 생성 실패:', error);
  }
};

// ============================================
// 3. 소음 근원지 순위 조회
// ============================================
export const exampleGetNoiseRanking = async () => {
  try {
    const ranking = await getNoiseRanking({
      myRoomId: 101, // 내 방 ID
      from: '22:00', // 시작 시간 (HH:mm 형식)
      to: '06:00', // 종료 시간 (HH:mm 형식)
      topN: 10, // 상위 N개 (기본값: 10)
    });

    console.log('소음 근원지 순위:', ranking);
    // 응답 예시:
    // [
    //   {
    //     rank: 1,
    //     roomId: 202,
    //     avgDb: 65,
    //     maxDb: 75,
    //     chips: [
    //       { label: "LOUD_MUSIC", percent: 60 },
    //       { label: "CONSTRUCTION", percent: 40 }
    //     ],
    //     note: "심야 시간대 소음이 빈번함",
    //     score: 850.5
    //   },
    //   {
    //     rank: 2,
    //     roomId: 303,
    //     avgDb: 55,
    //     maxDb: 65,
    //     chips: [
    //       { label: "INSTRUMENT", percent: 80 },
    //       { label: "ADULT_FOOTSTEP", percent: 20 }
    //     ],
    //     note: "악기 연습 시간대 소음",
    //     score: 720.3
    //   },
    //   ...
    // ]

    // 순위별로 처리
    ranking.forEach((item) => {
      console.log(`${item.rank}위: ${item.roomId}호 - 평균 ${item.avgDb}dB`);
    });
  } catch (error) {
    console.error('소음 근원지 순위 조회 실패:', error);
  }
};

// ============================================
// 4. 실제 컴포넌트에서 사용하는 예시
// ============================================

/**
 * 찌르기 페이지 컴포넌트 예시
 */
export const StingPageExample = () => {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(false);

  // 컴포넌트 마운트 시 소음 순위 조회
  useEffect(() => {
    loadNoiseRanking();
  }, []);

  const loadNoiseRanking = async () => {
    try {
      setLoading(true);
      const myRoomId = 101; // 실제로는 storage나 props에서 가져옴
      const result = await getNoiseRanking({
        myRoomId,
        from: '22:00',
        to: '06:00',
        topN: 10,
      });
      setRanking(result);
    } catch (error) {
      console.error('소음 순위 조회 실패:', error);
      Alert.alert('오류', '소음 순위를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSting = async (targetRoomId, noiseData) => {
    try {
      const myRoomId = 101; // 실제로는 storage나 props에서 가져옴
      await createWarningSting({
        victimRoomId: myRoomId,
        stingerRoomId: targetRoomId,
        avgDb: noiseData.avgDb,
        maxDb: noiseData.maxDb,
        noiseType: noiseData.noiseType,
      });
      Alert.alert('성공', '찌르기가 전송되었습니다.');
    } catch (error) {
      console.error('찌르기 전송 실패:', error);
      Alert.alert('오류', '찌르기 전송에 실패했습니다.');
    }
  };

  const handleMultipleSting = async (targetRooms) => {
    try {
      const myRoomId = 101; // 실제로는 storage나 props에서 가져옴
      const stings = targetRooms.map((room) => ({
        victimRoomId: myRoomId,
        stingerRoomId: room.roomId,
        avgDb: room.avgDb,
        maxDb: room.maxDb,
        noiseType: room.noiseType,
      }));

      const results = await createMultipleStings(stings);
      Alert.alert('성공', `${results.length}개의 찌르기가 전송되었습니다.`);
    } catch (error) {
      console.error('여러 찌르기 전송 실패:', error);
      Alert.alert('오류', '찌르기 전송에 실패했습니다.');
    }
  };

  return (
    // UI 컴포넌트...
  );
};

// ============================================
// 5. 에러 처리 예시
// ============================================
export const exampleWithErrorHandling = async () => {
  try {
    const ranking = await getNoiseRanking({
      myRoomId: 101,
      from: '22:00',
      to: '06:00',
      topN: 10,
    });
    return ranking;
  } catch (error) {
    // 네트워크 에러
    if (error.code === 'NETWORK_ERROR' || !error.response) {
      console.error('네트워크 에러:', error.message);
      throw new Error('네트워크 연결을 확인해주세요.');
    }

    // 서버 에러
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 400) {
        console.error('잘못된 요청:', data);
        throw new Error(data?.message || '잘못된 요청입니다.');
      } else if (status === 404) {
        console.error('리소스를 찾을 수 없음:', data);
        throw new Error('데이터를 찾을 수 없습니다.');
      } else if (status === 500) {
        console.error('서버 에러:', data);
        throw new Error('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    }

    throw error;
  }
};

// ============================================
// 6. roomId 가져오기 예시
// ============================================
import { getItem } from '../utils/storage';

export const exampleWithRoomId = async () => {
  try {
    // storage에서 roomId 가져오기
    const unitInfoString = await getItem('unitInfo');
    if (!unitInfoString) {
      throw new Error('세대 정보가 없습니다.');
    }

    const unitInfo = JSON.parse(unitInfoString);
    const myRoomId = unitInfo.roomId || unitInfo.unit || 101; // 기본값 101

    // 소음 순위 조회
    const ranking = await getNoiseRanking({
      myRoomId,
      from: '22:00',
      to: '06:00',
      topN: 10,
    });

    return ranking;
  } catch (error) {
    console.error('에러:', error);
    throw error;
  }
};

