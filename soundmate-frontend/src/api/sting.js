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
 * 개별 API를 병렬로 호출하여 서버 처리 시간 단축
 * @param {Array<Object>} stings
 *  - victimRoomId, stingerRoomId, avgDb, maxDb, noiseType
 */
export const createMultipleStings = async (stings) => {
  if (!stings || stings.length === 0) {
    return [];
  }

  // 배치 크기: 한 번에 처리할 찌르기 개수 (서버 부하 고려)
  const BATCH_SIZE = 5;
  
  // 개수가 적으면 한 번에 처리
  if (stings.length <= BATCH_SIZE) {
    const promises = stings.map(sting => createWarningSting(sting));
    const results = await Promise.allSettled(promises);
    
    const failures = results.filter(r => r.status === 'rejected');
    if (failures.length > 0) {
      const errorMessages = failures
        .map(r => r.reason?.message || r.reason?.response?.data?.message || '알 수 없는 오류')
        .join(', ');
      throw new Error(`${failures.length}개 찌르기 전송 실패: ${errorMessages}`);
    }
    
    return results.map(r => r.value);
  }

  // 개수가 많으면 배치로 나눠서 병렬 처리
  const batches = [];
  for (let i = 0; i < stings.length; i += BATCH_SIZE) {
    batches.push(stings.slice(i, i + BATCH_SIZE));
  }

  // 모든 배치를 병렬로 처리하여 전체 처리 시간 단축
  const batchPromises = batches.map(batch => {
    const promises = batch.map(sting => createWarningSting(sting));
    return Promise.allSettled(promises);
  });

  const batchResults = await Promise.all(batchPromises);

  const allResults = [];
  const allFailures = [];

  // 결과 수집
  batchResults.forEach((results) => {
    results.forEach((result) => {
      if (result.status === 'fulfilled') {
        allResults.push(result.value);
      } else {
        allFailures.push({
          error: result.reason?.message || result.reason?.response?.data?.message || '알 수 없는 오류',
        });
      }
    });
  });

  if (allFailures.length > 0) {
    const errorMessages = allFailures.map(f => f.error).join(', ');
    throw new Error(`${allFailures.length}개 찌르기 전송 실패: ${errorMessages}`);
  }

  return allResults;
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