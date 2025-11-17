// src/api/alarm.js
/**
 * 알림 관련 API
 */
import { getRequest, patchRequest } from './requests';

// 탭 → 서버 typeKey 매핑 (서버는 한글/영문 모두 인식 가능하게 구현돼 있음)
const TYPE_KEY = {
  '전체': 'all',
  '찌르기 알림': 'received',   // 내가 받은 찌르기
  '내 찌르기': 'sent',         // 내가 보낸 찌르기
  '내 소리': 'self_warning',   // SELF_WARNING
};

// 서버 AlarmType → 프론트 탭 라벨
const TYPE_LABEL = (serverType, myRoomId, senderRoomId, receiverRoomId) => {
  // STING이면 sender/receiver 기준으로 탭 라벨을 정리
  if (serverType === 'STING') {
    if (String(senderRoomId) === String(myRoomId)) return '내 찌르기';
    if (String(receiverRoomId) === String(myRoomId)) return '찌르기 알림';
    return '알림';
  }
  if (serverType === 'SELF_WARNING') return '내 소리';
  return '알림';
};

// “몇 분 전” 표시용 간단 포맷터 (필요시 dayjs relativeTime로 대체 가능)
const timeAgo = (iso) => {
  try {
    const d = new Date(iso);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return `${Math.floor(diff)}초 전`;
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    return `${Math.floor(diff / 86400)}일 전`;
  } catch {
    return '';
  }
};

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
 * 안 읽은 알림 개수 조회 (기본 함수)
 * @param {number} myRoomId - 내 방 ID
 * @returns {Promise<Object>} 안 읽은 알림 개수
 *  - 응답 예: { myRoomId: 101, unreadCount: 3 }
 */
export const getUnreadCount = async (myRoomId) => {
  return await getRequest('/api/alarms/unread-count', {
    params: { myRoomId },
  });
};

/**
 * NavBar 등에서 쓰기 좋은 alias
 *  - NavBar에서는 getUnreadAlarmCount를 import 해서 사용
 *  - 내부적으로는 위의 getUnreadCount를 그대로 사용
 */
export const getUnreadAlarmCount = async (myRoomId) => {
  return await getUnreadCount(myRoomId);
};

/**
 * 알림 목록 조회
 * @param {string} tabLabel - 탭 라벨 (전체, 찌르기 알림, 내 찌르기, 내 소리)
 * @param {number} myRoomId - 내 방 ID
 * @param {Object} [options] - 추가 옵션
 * @param {number} [options.lastId] - 마지막 알림 ID (페이지네이션)
 * @param {number} [options.page] - 페이지 번호 (기본값: 0)
 * @param {number} [options.size] - 페이지 크기 (기본값: 20)
 * @returns {Promise<Object>} 알림 목록 (페이지네이션 포함)
 *
 *  ✅ 서버 응답 형태 둘 다 대응:
 *   1) { items: [...], hasNext: boolean, page, size }
 *   2) Spring Slice: { content: [...], last, number, size }
 *
 *  ✅ 404 / 204 인 경우 → 에러 던지지 않고 빈 리스트로 처리
 */
export const getAlarmList = async (tabLabel, myRoomId, options = {}) => {
  const { lastId, page = 0, size = 20 } = options;
  const typeKey = TYPE_KEY[tabLabel] ?? 'all';
  const params = { myRoomId, page, size };
  if (lastId != null) params.lastId = lastId;

  const url = `/api/alarms/list/${encodeURIComponent(typeKey)}`;

  try {
    const res = await getRequest(url, { params });

    // 서버 응답 형태를 방어적으로 처리
    let rawList = [];
    let pageNum = page;
    let pageSize = size;
    let hasNextFromServer;

    if (Array.isArray(res?.items)) {
      // 형태 1) { items, hasNext, page, size }
      rawList = res.items;
      pageNum = res.page ?? res.number ?? page;
      pageSize = res.size ?? size;
      if (typeof res.hasNext === 'boolean') hasNextFromServer = res.hasNext;
    } else if (Array.isArray(res?.content)) {
      // 형태 2) Spring Slice { content, last, number, size }
      rawList = res.content;
      pageNum = res.number ?? page;
      pageSize = res.size ?? size;
      if (typeof res.last === 'boolean') hasNextFromServer = res.last === false;
    } else if (Array.isArray(res)) {
      // 혹시 그냥 배열만 오는 경우
      rawList = res;
    }

    const items = rawList.map((a) => {
      const isReceived = String(a.receiverRoomId) === String(myRoomId);
      const isSentByMe = String(a.senderRoomId) === String(myRoomId);

      // ✅ “안읽음”은 내가 받은 알림 + 읽힘표시가 아직 false 인 것만
      const unreadByPolicy =
        isReceived &&
        !a.read &&
        (a.type === 'SELF_WARNING' ||
          (a.type === 'STING' && !isSentByMe)); // 찌르기 당함

      const text =
        a.body ??
        (a.type === 'SELF_WARNING'
          ? '내 소음 경고가 감지되었습니다.'
          : a.type === 'STING'
          ? isSentByMe
            ? '찌르기에 성공했습니다.' // 내가 보낸 찌르기
            : isReceived
            ? '이웃이 나를 찔렀습니다.' // 내가 받은 찌르기
            : '알림'
          : '알림');

      return {
        id: String(a.alarmId),
        // 프론트 탭 라벨로 다시 치환
        type: TYPE_LABEL(a.type, myRoomId, a.senderRoomId, a.receiverRoomId),
        text,
        ago: timeAgo(a.createdAt ?? a.sentAt),
        read: !!a.read,
        unread: unreadByPolicy,
        raw: a,
      };
    });

    const unreadCount = items.reduce((acc, it) => acc + (it.unread ? 1 : 0), 0);

    const effectivePageSize = pageSize || size;
    const computedHasNext =
      typeof hasNextFromServer === 'boolean'
        ? hasNextFromServer
        : rawList.length > 0 && rawList.length === effectivePageSize;

    const newLastId = items.length
      ? Number(items[items.length - 1].raw.alarmId)
      : lastId ?? null;

    return {
      items,
      page: pageNum,
      size: effectivePageSize,
      hasNext: computedHasNext,
      lastId: newLastId,
      unreadCount,
    };
  } catch (error) {
    const status = error?.response?.status;

    // ✅ 알림이 아예 없어서 404/204를 주는 경우 → 그냥 빈 리스트로 처리
    if (status === 404 || status === 204) {
      console.warn('[getAlarmList] no alarms, treating as empty list', {
        url,
        status,
      });
      return {
        items: [],
        page,
        size,
        hasNext: false,
        lastId: lastId ?? null,
        unreadCount: 0,
      };
    }

    // 그 외 진짜 서버 에러는 그대로 위로 던짐
    console.warn('[getAlarmList] API error', {
      url,
      status,
      data: error?.response?.data,
    });
    throw error;
  }
};
