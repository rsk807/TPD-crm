const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api`;
  }
  return '/api';
};

const BASE_URL = getBaseUrl();
const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/request-password-reset', '/auth/invitation/', '/auth/accept-invitation'];

async function request(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
  params?: Record<string, unknown>
) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  let url = `${BASE_URL}${path}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const headers: Record<string, string> = {};
  if (token && token !== 'null' && token !== 'undefined') {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (data !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers,
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });

  if (
    response.status === 401 &&
    typeof window !== 'undefined' &&
    !PUBLIC_AUTH_PATHS.some((p) => path.startsWith(p))
  ) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  const text = await response.text();
  try {
    const parsed = text ? JSON.parse(text) : { success: response.ok };
    if (!response.ok) {
      return {
        ...parsed,
        success: false,
        status: response.status,
        message: parsed?.message || parsed?.error || response.statusText || 'Request failed',
      };
    }
    return parsed;
  } catch (e) {
    console.error('JSON Parse Error:', e, 'Text:', text);
    return {
      success: response.ok,
      status: response.status,
      message: response.ok ? 'Invalid response format' : response.statusText || 'Request failed',
    };
  }
}

export const api = {
  get: (path: string, params?: Record<string, unknown>) => request('GET', path, undefined, params),
  post: (path: string, data: unknown = {}) => request('POST', path, data),
  put: (path: string, data: unknown = {}) => request('PUT', path, data),
  patch: (path: string, data: unknown = {}) => request('PATCH', path, data),
  delete: (path: string) => request('DELETE', path),
};
