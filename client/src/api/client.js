const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'reliefgrid_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  const query = new URLSearchParams();
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    }
  }

  const queryString = query.toString();
  const url = `${API_BASE}${path}${queryString ? `?${queryString}` : ''}`;

  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    const message = payload?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.details || null);
  }

  return payload;
}

export const healthApi = {
  check: () => request('/health'),
};

export const authApi = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),
};

export const incidentsApi = {
  list: (params) => request('/incidents', { params }),
  stats: () => request('/incidents/stats'),
  getById: (id) => request(`/incidents/${id}`),
  create: (data) => request('/incidents', { method: 'POST', body: data }),
  updateStatus: (id, data) => request(`/incidents/${id}/status`, { method: 'PATCH', body: data }),
  dispatch: (id, data) => request(`/incidents/${id}/dispatch`, { method: 'POST', body: data }),
  releaseAllocation: (id, allocationId) =>
    request(`/incidents/${id}/allocations/${allocationId}/release`, { method: 'POST' }),
};

export const resourcesApi = {
  list: (params) => request('/resources', { params }),
  create: (data) => request('/resources', { method: 'POST', body: data }),
  update: (id, data) => request(`/resources/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/resources/${id}`, { method: 'DELETE' }),
};
