// src/api/requests.js
/**
 * API 요청 함수들
 * GET, POST, PATCH, DELETE 등의 HTTP 메서드를 위한 래퍼 함수
 */
import axiosInstance from './axiosInstance';

/**
 * GET 요청을 보내는 함수
 * @param {string} url - 요청할 API 경로 (예: /notice)
 * @param {object} config - Axios 설정 객체 (선택)
 * @returns {Promise} 응답 데이터
 */
export const getRequest = async (url, config) => {
  try {
    const response = await axiosInstance.get(url, config);
    return response.data;
  } catch (error) {
    const status = error?.response?.status;
    console.warn('API Error:', {
      baseURL: axiosInstance.defaults.baseURL,
      url,
      fullURL: `${axiosInstance.defaults.baseURL || ''}${url}`,
      method: 'get',
      status,
      data: error?.response?.data,
    });
    // 여기서는 Alert 같은 UI는 띄우지 않고, 상위에서 처리하도록 그대로 throw
    throw error;
  }
};

/**
 * POST 요청을 보내는 함수
 * @param {string} url - 요청할 API 경로 (예: /notice)
 * @param {object} data - 요청 본문 데이터 (선택)
 * @param {object} config - Axios 설정 객체 (선택)
 * @returns {Promise} 응답 데이터
 */
export const postRequest = async (url, data, config) => {
  const response = await axiosInstance.post(url, data, config);
  return response.data;
};

/**
 * PATCH 요청을 보내는 함수
 * @param {string} url - 요청할 API 경로
 * @param {object} data - 요청 본문 데이터 (선택)
 * @param {object} config - Axios 설정 객체 (선택)
 * @returns {Promise} 응답 데이터
 */
export const patchRequest = async (url, data, config) => {
  const response = await axiosInstance.patch(url, data, config);
  return response.data;
};

/**
 * PUT 요청을 보내는 함수
 * @param {string} url - 요청할 API 경로
 * @param {object} data - 요청 본문 데이터 (선택)
 * @param {object} config - Axios 설정 객체 (선택)
 * @returns {Promise} 응답 데이터
 */
export const putRequest = async (url, data, config) => {
  const response = await axiosInstance.put(url, data, config);
  return response.data;
};

/**
 * DELETE 요청을 보내는 함수
 * @param {string} url - 요청할 API 경로
 * @param {object} config - Axios 설정 객체 (선택)
 * @returns {Promise} 응답 데이터
 */
export const deleteRequest = async (url, config) => {
  const response = await axiosInstance.delete(url, config);
  return response.data;
};
