// src/api/alarm.js
/**
 * 알림 관련 API
 */
import { getRequest, patchRequest } from './requests';

/**
 * 알림 단건 읽음 처리
 * @param {number} alarmId - 알림 ID
 * @param {number} myRoomId - 내 방 ID
 * @returns {Promise<Object>} 처리 결과
 */
export const markAlarmAsRead = async (alarmId, myRoomId) => {
  return await patchRequest(`/api/alarms/${alarmId}/read`, null, {
    params: { myRoomId },
  });
};

/**
 * 알림 벌크 읽음 처리
 * @param {Object} data - 읽음 처리 데이터
 * @param {number} data.myRoomId - 내 방 ID
 * @param {Array<number>} data.alarmIds - 알림 ID 배열
 * @returns {Promise<Object>} 처리 결과
 */
export const markAlarmsAsRead = async (data) => {
  return await patchRequest('/api/alarms/read', data);
};

/**
 * 안 읽은 알림 개수 조회
 * @param {number} myRoomId - 내 방 ID
 * @returns {Promise<Object>} 안 읽은 알림 개수
 */
export const getUnreadCount = async (myRoomId) => {
  return await getRequest('/api/alarms/unread-count', {
    params: { myRoomId },
  });
};

/**
 * 알림 목록 조회
 * @param {string} type - 알림 타입 (전체, 찌르기, 찌르기당함, 자가경고)
 * @param {number} myRoomId - 내 방 ID
 * @param {Object} [options] - 추가 옵션
 * @param {number} [options.lastId] - 마지막 알림 ID (페이지네이션)
 * @param {number} [options.page] - 페이지 번호 (기본값: 0)
 * @param {number} [options.size] - 페이지 크기 (기본값: 20)
 * @returns {Promise<Object>} 알림 목록 (페이지네이션 포함)
 */
export const getAlarmList = async (type, myRoomId, options = {}) => {
  const { lastId, page = 0, size = 20 } = options;
  const params = {
    myRoomId,
    page,
    size,
  };
  if (lastId !== undefined) {
    params.lastId = lastId;
  }
  return await getRequest(`/api/alarms/list/${type}`, { params });
};

