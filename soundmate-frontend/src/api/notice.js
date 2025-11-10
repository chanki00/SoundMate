// src/api/notice.js
/**
 * 이벤트 공지 관련 API
 */
import { getRequest, postRequest } from './requests';

// 'HH:mm'으로 정규화 (Date, 'HH:mm', 'HH:mm:ss' 모두 허용)
const toHm = t => {
  if (!t) return null;
  if (t instanceof Date) {
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const s = String(t).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  return m ? `${String(m[1]).padStart(2, '0')}:${m[2]}` : null;
};

// Enum 보정
const normLevel = v => {
  const up = String(v || '').toUpperCase();
  return ['NORMAL', 'HIGH', 'VERYHIGH'].includes(up) ? up : 'NORMAL';
};

/**
 * 이벤트 공지 조회
 * @param {number|null} [roomId] - 방 ID (선택사항)
 * @returns {Promise<Array<Object>>}
 */
export const getNotices = async (roomId = null) => {
  const config = roomId ? { params: { roomId } } : undefined;
  return await getRequest('/api/notice', config);
};

/**
 * 이벤트 공지 등록
 * @param {Object} data
 * @param {number} data.roomId
 * @param {string} data.content
 * @param {string} data.startDate  // 'YYYY-MM-DD'
 * @param {string} data.endDate    // 'YYYY-MM-DD'
 * @param {string|Date} data.startTime // 'HH:mm' or Date
 * @param {string|Date} data.endTime   // 'HH:mm' or Date
 * @param {string} data.noiseLevel     // NORMAL|HIGH|VERYHIGH
 * @returns {Promise<Object>}
 */
export const createNotice = async data => {
  const payload = {
    roomId: Number(data.roomId),
    content: (data.content ?? '').trim(),
    startDate: data.startDate,
    endDate: data.endDate,
    startTime: toHm(data.startTime), // 'HH:mm' 보장
    endTime: toHm(data.endTime), // 'HH:mm' 보장
    noiseLevel: normLevel(data.noiseLevel),
  };

  // 최소 유효성
  if (!payload.roomId) throw new Error('roomId는 필수입니다.');
  if (!payload.content) throw new Error('내용을 입력하세요.');
  if (!payload.startDate || !payload.endDate) throw new Error('날짜를 선택하세요.');
  if (!payload.startTime || !payload.endTime) throw new Error('시간을 선택하세요.');

  console.log('[notice] 최종 payload:', payload);

  return await postRequest('/api/notice', payload, {
    headers: { 'Content-Type': 'application/json' },
  });
};
