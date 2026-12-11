import axios from 'axios';

/** Thrown by every API call so screens handle one error shape. */
export class ApiError extends Error {
  constructor({ status, message, errors, retryable, requestId, code }) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors || {};
    this.retryable = retryable;
    this.requestId = requestId;
  }
}

const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

function makeClient(baseURL, unreachable, timeout = 15000) {
  const c = axios.create({ baseURL, timeout, headers: { 'Content-Type': 'application/json' } });
  c.interceptors.request.use((config) => {
    config.headers['X-Request-Id'] = uuid();
    return config;
  });
  c.interceptors.response.use(
    (res) => res,
    (error) => {
      const res = error.response;
      const requestId = error.config?.headers?.['X-Request-Id'];
      // When the service behind the Vite proxy is down, the proxy answers 5xx with an empty body.
      if (!res || (res.status >= 500 && !res.data?.message && !res.data?.code)) {
        return Promise.reject(new ApiError({ status: 0, message: unreachable, retryable: true, requestId }));
      }
      const data = res.data || {};
      return Promise.reject(
        new ApiError({
          status: res.status,
          code: data.code,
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
  return c;
}

export const client = makeClient(
  import.meta.env.VITE_API_URL || '/api',
  "Can't reach the Utsho server. Check that the backend is running."
);

/** The CUP tissue-of-origin model service (FastAPI). */
export const cupClient = makeClient(
  import.meta.env.VITE_CUP_API_URL || '/cup',
  "Can't reach the origin model service. Check that it is running on port 8000.",
  30000
);

/** Endpoint helpers return plain data, never axios responses. */
export const get = (url, config) => client.get(url, config).then((r) => r.data);
export const post = (url, body, config) => client.post(url, body, config).then((r) => r.data);
export const put = (url, body, config) => client.put(url, body, config).then((r) => r.data);
export const del = (url, config) => client.delete(url, config).then((r) => r.data);

export const cupGet = (url, config) => cupClient.get(url, config).then((r) => r.data);
export const cupPost = (url, body, config) => cupClient.post(url, body, config).then((r) => r.data);
