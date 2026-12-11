import axios from 'axios';

/** Thrown by every API call so screens handle one error shape. */
export class ApiError extends Error {
  constructor({ status, message, errors, retryable, code, field }) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
    this.errors = errors || {};
    this.retryable = retryable;
  }
}

const SESSION = 'utsho.session';

/** The JWT lives with the session in sessionStorage, so it ends when the tab closes. */
export const session = {
  read() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION)) || null;
    } catch {
      return null;
    }
  },
  write(s) {
    sessionStorage.setItem(SESSION, JSON.stringify(s));
  },
  clear() {
    sessionStorage.removeItem(SESSION);
  },
};

/**
 * Talks straight to the Spring backend (CORS allows http://localhost:5173).
 * VITE_API_URL overrides it, e.g. http://localhost:8080/api.
 */
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

export const client = axios.create({ baseURL: API_URL, timeout: 35000, headers: { 'Content-Type': 'application/json' } });

client.interceptors.request.use((config) => {
  const token = session.read()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Backend field errors arrive as [{field, message}]; screens want {field: message}. */
const fieldMap = (list) =>
  Array.isArray(list) ? Object.fromEntries(list.map((e) => [e.field?.replace(/^inputs\./, ''), e.message])) : list;

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const res = error.response;
    if (!res) {
      return Promise.reject(
        new ApiError({ status: 0, message: `Can't reach the Utsho server at ${API_URL}. Check that the backend is running.`, retryable: true })
      );
    }
    const data = res.data || {};
    if (res.status === 401 && !error.config.url?.includes('/auth/login')) {
      session.clear();
      window.dispatchEvent(new Event('utsho:signed-out'));
    }
    return Promise.reject(
      new ApiError({
        status: res.status,
        code: data.code,
        field: data.field,
        message:
          (typeof data === 'string' ? data : data.message) ||
          (res.status >= 500 ? 'The server had a problem. Try again.' : 'Request failed.'),
        errors: fieldMap(data.errors),
        retryable: res.status >= 500,
      })
    );
  }
);

/** Endpoint helpers return plain data, never axios responses. */
export const get = (url, config) => client.get(url, config).then((r) => r.data);
export const post = (url, body, config) => client.post(url, body, config).then((r) => r.data);
export const put = (url, body, config) => client.put(url, body, config).then((r) => r.data);
export const patch = (url, body, config) => client.patch(url, body, config).then((r) => r.data);
