const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getMe: () => request('/auth/me'),
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  getSettings: () => request('/settings'),
  getNetworkInfo: () => request('/network-info'),
  updateSettings: (payload) =>
    request('/settings', { method: 'PATCH', body: JSON.stringify(payload) }),

  getMenu: () => request('/menu'),
  createMenuItem: (payload) =>
    request('/menu', { method: 'POST', body: JSON.stringify(payload) }),
  updateMenuItem: (id, payload) =>
    request(`/menu/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getTables: () => request('/tables'),
  getTableOrders: (tableId) => request(`/tables/${tableId}/orders`),

  lookupCustomer: (phone) => request(`/customers/${encodeURIComponent(phone)}`),

  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/orders${qs ? `?${qs}` : ''}`);
  },
  getOrder: (id) => request(`/orders/${id}`),
  placeOrder: (payload) =>
    request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  updateOrderBill: (id, payload) =>
    request(`/orders/${id}/bill`, { method: 'PATCH', body: JSON.stringify(payload) }),
  sendBillToCustomer: (id, payload = {}) =>
    request(`/orders/${id}/send-bill`, { method: 'POST', body: JSON.stringify(payload) }),
  submitOrderFeedback: (id, payload) =>
    request(`/orders/${id}/feedback`, { method: 'POST', body: JSON.stringify(payload) }),

  getInventory: () => request('/inventory'),
  restockIngredient: (id, amount) =>
    request(`/inventory/${id}/restock`, { method: 'POST', body: JSON.stringify({ amount }) }),
  updateIngredient: (id, payload) =>
    request(`/inventory/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getRecommendations: (itemIds = []) => {
    const qs = itemIds.length ? `?items=${itemIds.join(',')}` : '';
    return request(`/recommendations${qs}`);
  },
  parseOrderText: (text) =>
    request('/ai/parse-order', { method: 'POST', body: JSON.stringify({ text }) }),

  getDailyAnalytics: () => request('/analytics/daily'),

  getServiceRequests: () => request('/service-requests'),
  createServiceRequest: (payload) =>
    request('/service-requests', { method: 'POST', body: JSON.stringify(payload) }),
  resolveServiceRequest: (id) =>
    request(`/service-requests/${id}/resolve`, { method: 'PATCH' }),

  getReservations: () => request('/reservations'),
  createReservation: (payload) =>
    request('/reservations', { method: 'POST', body: JSON.stringify(payload) }),
  updateReservation: (id, payload) =>
    request(`/reservations/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getVibes: () => request('/vibes'),
  voteVibe: (mood) =>
    request('/vibes/vote', { method: 'POST', body: JSON.stringify({ mood }) }),
};
