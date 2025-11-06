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
 * @param {number} data.roomId - 방 ID
 * @param {string} data.content - 공지 내용
 * @param {string} data.startDate - 시작 날짜 (YYYY-MM-DD)
 * @param {string} data.endDate - 종료 날짜 (YYYY-MM-DD)
 * @param {Object} data.startTime - 시작 시간
 * @param {number} data.startTime.hour - 시
 * @param {number} data.startTime.minute - 분
 * @param {number} data.startTime.second - 초
 * @param {number} data.startTime.nano - 나노초
 * @param {Object} data.endTime - 종료 시간
 * @param {number} data.endTime.hour - 시
 * @param {number} data.endTime.minute - 분
 * @param {number} data.endTime.second - 초
 * @param {number} data.endTime.nano - 나노초
 * @param {string} data.noiseLevel - 소음 레벨 (NORMAL, QUIET, LOUD 등)
 * @returns {Promise<Object>} 생성된 이벤트 공지
 */
export const createNotice = async (data) => {
  return await postRequest('/api/notice', data);
};

