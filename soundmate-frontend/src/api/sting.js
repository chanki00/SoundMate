// src/api/sting.js
/**
 * 찌르기 관련 API
 * 찌르기 생성 및 소음 근원지 순위 조회 기능
 */
import { getRequest, postRequest } from './requests';

/**
 * 경고 스팅 생성
 * @param {Object} data - 경고 스팅 데이터
 * @param {number} data.victimRoomId - 피해자 방 ID
 * @param {number} data.stingerRoomId - 찌르는 사람 방 ID
 * @param {number} data.avgDb - 평균 데시벨
 * @param {number} data.maxDb - 최대 데시벨
 * @param {string} data.noiseType - 소음 유형
 * @returns {Promise<Object>} 생성된 경고 스팅 정보
 */
export const createWarningSting = async data => {
  return await postRequest('/api/sting/warning', data);
};

/**
 * 여러 소음 근원지 찌르기
 * @param {Array<Object>} stings - 찌르기 데이터 배열
 * @param {number} stings[].victimRoomId - 피해자 방 ID
 * @param {number} stings[].stingerRoomId - 찌르는 사람 방 ID
 * @param {number} stings[].avgDb - 평균 데시벨
 * @param {number} stings[].maxDb - 최대 데시벨
 * @param {string} stings[].noiseType - 소음 유형
 * @returns {Promise<Array<Object>>} 생성된 찌르기 정보 배열
 */
export const createMultipleStings = async stings => {
  return await postRequest('/api/sting/sting', stings);
};

/**
 * 소음 근원지 순위 조회
 * @param {Object} params - 조회 파라미터
 * @param {number} params.myRoomId - 내 방 ID
 * @param {string} params.from - 시작 시간 (HH:mm 형식)
 * @param {string} params.to - 종료 시간 (HH:mm 형식)
 * @param {number} params.topN - 상위 N개 (기본값: 10)
 * @returns {Promise<Array<Object>>} 소음 근원지 순위 배열
 */
export const getNoiseRanking = async params => {
  return await getRequest('/api/noise/rank', { params });
};
