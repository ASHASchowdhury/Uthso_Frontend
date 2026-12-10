import axios from 'axios';

/** Thrown by every API call so screens handle one error shape. */
export class ApiError extends Error {
  constructor({ status, message, errors, retryable, requestId }) {
    super(message);
    this.status = status;
    this.errors = errors || {};
    this.retryable = retryable;
    this.requestId = requestId;
  }
}

const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((config) => {
  config.headers['X-Request-Id'] = uuid();
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const res = error.response;
    const requestId = error.config?.headers?.['X-Request-Id'];
    if (!res) {
      return Promise.reject(
        new ApiError({
          status: 0,
          message: "Can't reach the Utsho server. Check that the backend is running.",
          retryable: true,
          requestId,
        })
      );
    }
    const data = res.data || {};
    return Promise.reject(
      new ApiError({
        status: res.status,
        message:
          (typeof data === 'string' ? data : data.message) ||
          (res.status >= 500 ? 'The server had a problem. Try again.' : 'Request failed.'),
        errors: data.errors,
        retryable: res.status >= 500,
        requestId,
      })
    );
  }
);

/** Endpoint helpers return plain data, never axios responses. */
export const get = (url, config) => client.get(url, config).then((r) => r.data);
export const post = (url, body, config) => client.post(url, body, config).then((r) => r.data);
export const put = (url, body, config) => client.put(url, body, config).then((r) => r.data);
export const del = (url, config) => client.delete(url, config).then((r) => r.data);
