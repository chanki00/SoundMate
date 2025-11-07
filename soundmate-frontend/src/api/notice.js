// src/api/notice.js
/**
 * 이벤트 공지 관련 API
 */
import { getRequest, postRequest } from './requests';

/**
 * 이벤트 공지 조회
 * @param {number|null} [roomId] - 방 ID (선택사항, 쿼리 파라미터로 전달)
 * @returns {Promise<Array<Object>>} 이벤트 공지 목록
 */
export const getNotices = async (roomId = null) => {
  const config = roomId ? { params: { roomId } } : undefined;
  return await getRequest('/api/notice', config);
};

/**
 * 이벤트 공지 등록
 * @param {Object} data - 공지 등록 데이터
 * @param {number|null} data.roomId - 방 ID (null 가능)
 * @param {string} data.content - 공지 내용
 * @param {string} data.startDate - 시작 날짜 (YYYY-MM-DD)
 * @param {string} data.endDate - 종료 날짜 (YYYY-MM-DD)
 * @param {string|Object|null} data.startTime - 시작 시간 (HH:MM 문자열 또는 시간 객체)
 * @param {string|Object|null} data.endTime - 종료 시간 (HH:MM 문자열 또는 시간 객체)
 * @param {string} data.noiseLevel - 소음 레벨 (NORMAL, QUIET, LOUD 등)
 * @returns {Promise<Object>} 생성된 이벤트 공지
 */
export const createNotice = async data => {
  const formatTimeString = time => {
    if (!time) return null;

    if (typeof time === 'string') {
      return time;
    }

    if (typeof time === 'object') {
      const hour = time.hour ?? time.hours ?? time.HH;
      const minute = time.minute ?? time.minutes ?? time.MM;

      if (typeof hour === 'number' && typeof minute === 'number') {
        const paddedHour = String(hour).padStart(2, '0');
        const paddedMinute = String(minute).padStart(2, '0');
        return `${paddedHour}:${paddedMinute}`;
      }
    }

    return String(time);
  };

  const payload = {
    ...data,
    startTime: formatTimeString(data.startTime),
    endTime: formatTimeString(data.endTime),
  };

  console.log('이벤트 등록 요청 payload:', payload);

  return await postRequest('/api/notice', payload);
};
