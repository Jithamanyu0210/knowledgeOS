import axios, { AxiosError } from 'axios';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status = 500, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: { code?: string; message?: string; details?: unknown } }>) => {
    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        return Promise.reject(
          new ApiClientError('Request timed out. Please try again.', 504, 'TIMEOUT')
        );
      }
      return Promise.reject(
        new ApiClientError(
          'Unable to connect to the KnowledgeOS backend server. Please verify the backend is running.',
          0,
          'NETWORK_ERROR'
        )
      );
    }

    const status = error.response.status;
    const payload = error.response.data?.error;
    const message = payload?.message || error.message || 'An unexpected error occurred';
    const code = payload?.code || `HTTP_${status}`;

    const requestUrl = error.config?.url || '';
    if (
      status === 401 &&
      !requestUrl.includes('/auth/login') &&
      !requestUrl.includes('/auth/register') &&
      !requestUrl.includes('/auth/me')
    ) {
      window.dispatchEvent(new Event('knowledgeos:unauthorized'));
    }

    return Promise.reject(new ApiClientError(message, status, code, payload?.details));
  }
);
