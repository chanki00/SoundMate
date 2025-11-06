// src/api/sound.js
/**
 * 내 소음 이벤트 관련 API
 */
import { getRequest, postRequest } from './requests';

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
  return await getRequest(`/api/sound/${roomId}/noise-event`, {
    params: { start, end },
  });
};

