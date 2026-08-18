const TOKEN_KEY = 'vision.token';
const SCOPE_KEY = 'vision.scope';

// Only the signed token is kept. No PIN, no descriptor, no frame ever touches storage.
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  scope: () => sessionStorage.getItem(SCOPE_KEY),
  set(token, scope) {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(SCOPE_KEY, scope || 'session');
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(SCOPE_KEY);
  },
};

export class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const token = tokenStore.get();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      // the token travels in a header, never in the URL
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || data.message || 'Request failed', data);
  return data;
}

export const api = {
  health: () => request('/health', { auth: false }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me'),
  logoutAll: () => request('/auth/logout-all', { method: 'POST' }),

  enrollFace: (descriptors) => request('/face/enroll', { method: 'POST', body: { descriptors } }),
  deleteFace: () => request('/face/enroll', { method: 'DELETE' }),
  verifyFace: (descriptor) => request('/face/verify', { method: 'POST', body: { descriptor } }),
  identifyFace: (descriptor) => request('/face/identify', { method: 'POST', body: { descriptor }, auth: false }),

  saveDetections: (detections) => request('/detections', { method: 'POST', body: { detections } }),
  listDetections: () => request('/detections'),
  clearDetections: () => request('/detections', { method: 'DELETE' }),
};
