// src/api/sound.js
/**
 * 내 소음 이벤트 관련 API
 */
import { getRequest, postRequest } from './requests';
//서버 enum → 한글 라벨 매핑
const KOR_LABEL = {
  ADULT_FOOTSTEP: '어른 발소리',
  CHILD_FOOTSTEP: '아이 발소리',
  HAMMER: '망치 소리',
  FURNITURE_DRAG: '가구 이동',
  DOOR_CLOSE: '문 여닫음',
  TREADMILL_RUN: '런닝머신',
  GOLF_PUTT: '골프 퍼팅',
  TOILET_FLUSH: '물 내림',
  SHOWER: '샤워 물소리',
  WASHER_DRUM: '드럼 세탁기',
  WASHER_IMPELLER: '통돌이 세탁기',
  VACUUM: '진공청소기',
  DISHWASHER: '식기세척기',
  VIOLIN: '바이올린',
  PIANO: '피아노',
  DOG_BARK: '강아지',
  CAT_MEOW: '고양이',
};

//types → 상위 3개 칩(한글, %)로 변환
function toChips(types = []) {
  if (!Array.isArray(types) || types.length === 0) return [];
  const sorted = [...types].sort(
    (a, b) => (b.confidence ?? 0) - (a.confidence ?? 0)
  ).slice(0, 3);

  const sum = sorted.reduce((acc, t) => acc + (t.confidence ?? 0), 0);
  if (!sum) {
    const each = Math.floor(100 / sorted.length);
    return sorted.map(t => ({
      text: KOR_LABEL[t.label] ?? t.label ?? '미분류',
      percent: each,
    }));
  }
  return sorted.map(t => ({
    text: KOR_LABEL[t.label] ?? t.label ?? '미분류',
    percent: Math.min(100, Math.round((t.confidence ?? 0) * 100 / sum)),
  }));
}

/**
 * 소음 이벤트 생성
 * @param {Object} data - 소음 이벤트 데이터
 * @param {number} data.roomId - 방 ID
 * @param {string} data.startedAt - 시작 시간 (ISO 8601 형식)
 * @param {number} data.avgDb - 평균 데시벨
 * @param {number} data.maxDb - 최대 데시벨
 * @returns {Promise<Object>} 생성 결과
 */
export const createNoiseEvent = async (data) => {
  return await postRequest('/api/sound/noise-event', data);
};

/**
 * 소음 이벤트 조회
 * @param {number} roomId - 방 ID
 * @param {string} start - 시작 시간 (ISO 8601 형식)
 * @param {string} end - 종료 시간 (ISO 8601 형식)
 * @returns {Promise<Array<Object>>} 소음 이벤트 배열
 */
export const getNoiseEvents = async (roomId, start, end) => {
  const raw = await getRequest(`/api/sound/${roomId}/noise-event`, {
    params: { start, end, includeTypes: true },   // ✅ 타입 목록 요청
  });

  const normalized = Array.isArray(raw)
    ? raw.map((e) => ({
        id: e.soundDataId ?? e.id,        // 화면 키로 사용할 id 보장
        roomId: e.roomId,
        startedAt: e.startedAt,
        avgDb: e.avgDb,
        maxDb: e.maxDb,
        types: (e.types ?? [])
          .slice()
          .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))
          .map(t => ({
            label: t.label,
            confidence: Number(t.confidence ?? 0),
          })),
        // ✅ 버튼/칩 렌더링에 사용할 상위 3개 칩
        chips: toChips(e.types ?? []),
      }))
    : [];

  // 최신순(시작시각 내림차순)
  normalized.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  return normalized;
};

