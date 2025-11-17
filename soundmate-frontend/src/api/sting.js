// src/api/sting.js
/**
 * 찌르기 관련 API
 * 찌르기 생성 및 소음 근원지 순위 조회 기능
 */
import { getRequest, postRequest } from './requests';

/**
 * 경고 스팅(단건) 생성
 * @param {Object} data
 * @param {number} data.victimRoomId
 * @param {number} data.stingerRoomId
 * @param {number} data.avgDb
 * @param {number} data.maxDb
 * @param {string} data.noiseType
 */
export const createWarningSting = async (data) => {
  return await postRequest('/api/noise/warning', data);
};

/**
 * 여러 소음 근원지 한 번에 찌르기
 * @param {Array<Object>} stings
 *  - victimRoomId, stingerRoomId, avgDb, maxDb, noiseType
 */
export const createMultipleStings = async (stings) => {
  return await postRequest('/api/noise/sting', stings);
};

/**
 * 소음 근원지 순위 조회
 * @param {Object} params
 * @param {number} params.myRoomId - 내 방 ID
 * @param {string} params.from - 시작 시간 (HH:mm)
 * @param {string} params.to - 종료 시간 (HH:mm)
 * @param {number} [params.topN=10] - 상위 N개
 * @returns {Promise<Array<{
 *   rank:number, roomId:number, avgDb:number, maxDb:number,
 *   chips:Array<{label:string, percent:number}>, note?:string, score?:number
 * }>>}
 */
export const getNoiseRanking = async (params) => {
  return await getRequest('/api/noise/rank', { params });
};