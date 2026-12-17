const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Request failed. Please try again.');
    err.status = response.status;
    err.fieldErrors = data.fieldErrors || {};
    throw err;
  }
  return data;
}

function bearerHeader(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function fetchVehicles(type = 'all') {
  const query = type && type !== 'all' ? `?type=${encodeURIComponent(type)}` : '';
  return request(`/api/vehicles${query}`);
}

export function sendMobileOtp(mobile) {
  return request('/api/otp/send', {
    method: 'POST',
    body: JSON.stringify({ mobile }),
  });
}

export function verifyMobileOtp(mobile, otp) {
  return request('/api/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ mobile, otp }),
  });
}

export function estimateBookingFare(payload) {
  return request('/api/bookings/estimate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createBooking(payload, customerToken = '') {
  return request('/api/bookings', {
    method: 'POST',
    headers: bearerHeader(customerToken),
    body: JSON.stringify(payload),
  });
}

export function fetchNotificationStatus(bookingCode) {
  return request(`/api/bookings/${encodeURIComponent(bookingCode)}/notification-status`);
}

export function fetchBookingInvoice(bookingCode) {
  return request(`/api/bookings/${encodeURIComponent(bookingCode)}/invoice`);
}

export function trackBooking(bookingCode, mobile) {
  return request('/api/bookings/track', {
    method: 'POST',
    body: JSON.stringify({ bookingCode, mobile }),
  });
}

export function simulateBookingGps(bookingCode, mobile) {
  return request(`/api/bookings/${encodeURIComponent(bookingCode)}/gps-simulate`, {
    method: 'POST',
    body: JSON.stringify({ mobile }),
  });
}

export function cancelCustomerBooking(bookingCode, mobile) {
  return request('/api/bookings/cancel', {
    method: 'POST',
    body: JSON.stringify({ bookingCode, mobile }),
  });
}

// Customer Auth APIs
export function customerRegister(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function customerLogin(identifier, password) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export function fetchCustomerProfile(token) {
  return request('/api/auth/me', { headers: bearerHeader(token) });
}

export function fetchMyBookings(token) {
  return request('/api/auth/my-bookings', { headers: bearerHeader(token) });
}

// Payment APIs
export function createPaymentOrder(bookingCode) {
  return request('/api/payments/create-order', {
    method: 'POST',
    body: JSON.stringify({ bookingCode }),
  });
}

export function verifyPayment(payload) {
  return request('/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Admin APIs
export function adminLogin(password) {
  return request('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function fetchAdminSummary(token) {
  return request('/api/admin/summary', { headers: bearerHeader(token) });
}

export function fetchAdminBookings(token, filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.type) params.set('type', filters.type);
  if (filters.failedOnly) params.set('failedOnly', 'true');
  if (filters.search) params.set('search', filters.search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/admin/bookings${qs}`, { headers: bearerHeader(token) });
}

export function updateBookingStatus(token, bookingId, status) {
  return request(`/api/admin/bookings/${bookingId}/status`, {
    method: 'PATCH',
    headers: bearerHeader(token),
    body: JSON.stringify({ status }),
  });
}

export function updateAdminBookingGps(token, bookingId, payload) {
  return request(`/api/admin/bookings/${bookingId}/gps`, {
    method: 'PATCH',
    headers: bearerHeader(token),
    body: JSON.stringify(payload),
  });
}

export function assignBookingDriver(token, bookingId, driverId) {
  return request(`/api/admin/bookings/${bookingId}/assign-driver`, {
    method: 'PATCH',
    headers: bearerHeader(token),
    body: JSON.stringify({ driverId: driverId || null }),
  });
}

export function retryBookingNotifications(token, bookingId) {
  return request(`/api/admin/bookings/${bookingId}/retry-notifications`, {
    method: 'POST',
    headers: bearerHeader(token),
  });
}

export function fetchAdminDrivers(token) {
  return request('/api/admin/drivers', { headers: bearerHeader(token) });
}

export function createAdminDriver(token, payload) {
  return request('/api/admin/drivers', {
    method: 'POST',
    headers: bearerHeader(token),
    body: JSON.stringify(payload),
  });
}

export function createAdminVehicle(token, payload) {
  return request('/api/admin/vehicles', {
    method: 'POST',
    headers: bearerHeader(token),
    body: JSON.stringify(payload),
  });
}

export function updateAdminVehicle(token, vehicleId, payload) {
  return request(`/api/admin/vehicles/${vehicleId}`, {
    method: 'PATCH',
    headers: bearerHeader(token),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminVehicle(token, vehicleId) {
  return request(`/api/admin/vehicles/${vehicleId}`, {
    method: 'DELETE',
    headers: bearerHeader(token),
  });
}
