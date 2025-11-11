// src/api/report.js
/**
 * 리포트 관련 API
 */
import { getRequest, postRequest } from './requests';

/**
 * 주간 리포트 생성
 * @param {Object} data - 리포트 생성 데이터
 * @param {number} data.roomId - 방 ID
 * @param {string} data.from - 시작 날짜 (ISO 8601 형식)
 * @param {string} data.to - 종료 날짜 (ISO 8601 형식)
 * @returns {Promise<Object>} 리포트 생성 결과
 */
export const generateWeeklyReport = async (data) => {
  return await postRequest('/api/report/weekly/generate', data);
};

/**
 * 주간 리포트 요약 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 리포트 요약
 */
export const getWeeklySummaryLine = async (roomId) => {
  return await getRequest('/api/report/weekly/summary-line', {
    params: { roomId },
  });
};

/**
 * 주간 리포트 상태 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 리포트 상태
 */
export const getWeeklyStatus = async (roomId) => {
  return await getRequest('/api/report/weekly/status', {
    params: { roomId },
  });
};

/**
 * 주간 리포트 소음 유형 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 소음 유형 통계
 */
export const getWeeklyNoiseType = async (roomId) => {
  return await getRequest('/api/report/weekly/noise-type', {
    params: { roomId },
  });
};

/**
 * 주간 리포트 데이터 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 리포트 데이터
 */
export const getWeeklyData = async (roomId) => {
  return await getRequest('/api/report/weekly/data', {
    params: { roomId },
  });
};

/**
 * 주간 리포트 비교 조회
 * @param {string} time - 비교 시간 (path parameter)
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 리포트 비교 데이터
 */
export const getWeeklyCompare = async (time, roomId) => {
  return await getRequest(`/api/report/weekly/compare/${time}`, {
    params: { roomId },
  });
};

/**
 * 요일별 최대 dB 요약 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 요약 데이터
 */
export const getWeeklyMaxDbDaily = async (roomId) => {
  return await getRequest('/api/report/weekly/maxdb', {
    params: { roomId },
  });
};

/**
 * 요일별 평균 dB 요약 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 요약 데이터
 */
export const getWeeklyAvgDbDaily = async (roomId) => {
  return await getRequest('/api/report/weekly/avgdb', {
    params: { roomId },
  });
};

/**
 * 요일별 소음 지속 시간 요약 조회
 * @param {number} roomId - 방 ID
 * @returns {Promise<Object>} 요약 데이터
 */
export const getWeeklyDurationDaily = async (roomId) => {
  return await getRequest('/api/report/weekly/duration', {
    params: { roomId },
  });
};
