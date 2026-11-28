import axios from 'axios';

export const api = axios.create({ baseURL: '/api/v1', withCredentials: true, timeout: 12000 });

export function requestError(error) {
  return error.response?.data?.message || (error.response ? 'The request failed.' : 'Could not reach the portal. Please try again.');
}
